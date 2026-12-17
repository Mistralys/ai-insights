import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  AX_AGENT_MAX,
  AX_AGENT_VERSION_MAX,
  AX_CATEGORIES,
  AX_MAX_BATCH_IDS,
  AX_MAX_ENTRIES_PER_REPORT,
  AX_STATUSES,
  AxCategory,
  AxFeedbackEntryInputSchema,
  AxStatus,
  AxStatusUpdateInputSchema,
  type AxFeedbackEntry,
  type AxFeedbackReport,
} from '../schema/ax-feedback.js';
import { CommentPriority } from '../schema/enums.js';
import { SLUG_REGEX, nonNegativeIntInput, positiveIntInput, uuidField } from '../schema/common.js';
import {
  appendAxReport,
  deleteAxEntries,
  groupDuplicates,
  importAxReports,
  readAxFeedbackFile,
  updateAxEntryStatus,
} from '../storage/ax-feedback-store.js';
import {
  getStoreRouter,
  isStoreContextInitialized,
} from '../storage/store-context.js';
import {
  deriveRepoName,
  deriveRepoNameFromWorkspaceRoot,
  projectSlugFromPath,
  resolveLedgerRoot,
} from '../utils/ledger-root.js';
import { claimAxSink, probeAxSink, releaseAxSink, type AxSinkStatus } from '../storage/ax-sink-file.js';
import { parseAxSinkText } from '../utils/ax-sink-parser.js';
import { resolveProjectPath } from '../utils/project-resolver.js';
import { extractLedgerRoot } from '../utils/store-resolution.js';

/**
 * AX feedback tools: persist and read the `## AX Feedback` reports that agents
 * emit at the end of a session. The store is repository-level
 * (`{storePath}/.ax-feedback/{repoName}.json`) and never touches project files.
 */

// ─── Shared types and helpers ──────────────────────────────────────────────

type ToolResult = { content: Array<{ type: 'text'; text: string }>; isError?: boolean };

const PROJECT_PATH_DESC =
  'Absolute path to the plan folder. Used to derive the repository (and the project stamp). Takes precedence over cwd_path.';
const CWD_PATH_DESC =
  'Your current workspace root directory (a repository root). Used to derive the repository when neither repository_name nor project_path is given.';
const REPOSITORY_NAME_DESC =
  'Explicit repository name (lowercase folder name, e.g. "ai-insights"). Takes precedence over project_path and cwd_path.';

/** Repository resolution fields shared by all four tools. */
const resolutionFields = {
  project_path: z.string().optional().describe(PROJECT_PATH_DESC),
  cwd_path: z.string().optional().describe(CWD_PATH_DESC),
  repository_name: z.string().regex(SLUG_REGEX).optional().describe(REPOSITORY_NAME_DESC),
};

interface ResolutionArgs {
  project_path?: string;
  cwd_path?: string;
  repository_name?: string;
}

/** The resolved storage target of an AX call. */
export interface AxTarget {
  storePath: string;
  repoName: string;
}

/**
 * Resolves the repository and store of a call. The project stamp is a separate
 * concern: see {@link resolveAxProject}.
 *
 * Precedence: `repository_name` > `project_path` > `cwd_path`.
 *
 * @param testOverride - A string is used as the store path directly (test
 *   injection; short-circuits all store routing). Non-strings are ignored
 *   because the MCP SDK injects a request-extra object as the second argument.
 * @throws {Error} When no repository can be derived, or in multi-store mode no
 *   store owns the repository.
 */
export async function resolveAxTarget(
  args: ResolutionArgs,
  testOverride?: unknown,
): Promise<AxTarget> {
  let repoName: string;
  if (args.repository_name) {
    repoName = args.repository_name.toLowerCase();
  } else if (args.project_path) {
    repoName = deriveRepoName(args.project_path);
  } else if (args.cwd_path) {
    repoName = deriveRepoNameFromWorkspaceRoot(args.cwd_path);
  } else {
    throw new Error('Provide repository_name, project_path or cwd_path to identify the repository.');
  }
  if (repoName === 'unknown') {
    throw new Error(
      'The repository name could not be derived from the given path. Pass repository_name explicitly.',
    );
  }

  const override = extractLedgerRoot(testOverride);
  let storePath: string;
  if (override !== undefined) {
    storePath = override;
  } else if (isStoreContextInitialized()) {
    // Legacy (single-store) routers return the ledger root; multi-store routers
    // throw StoreNotRegisteredError for a repository no store owns.
    storePath = await getStoreRouter().resolveStoreForWrite(repoName);
  } else {
    storePath = resolveLedgerRoot();
  }

  return { storePath, repoName };
}

/**
 * Best-effort project slug: `project_path` wins, else the ledger project that
 * contains `cwd_path`. Never throws; `undefined` when no project resolves.
 * Used only by add (stamp) and list (project scope).
 */
export async function resolveAxProject(args: ResolutionArgs): Promise<string | undefined> {
  try {
    if (args.project_path) {
      return projectSlugFromPath(args.project_path);
    }
    if (args.cwd_path) {
      const planPath = await resolveProjectPath({ cwd_path: args.cwd_path });
      return projectSlugFromPath(planPath);
    }
  } catch {
    // Detection is optional provenance; a miss never fails the call.
  }
  return undefined;
}

function ok(payload: unknown): ToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }] };
}

function fail(prefix: string, error: unknown): ToolResult {
  const message = error instanceof Error ? error.message : String(error);
  return { content: [{ type: 'text', text: `${prefix}: ${message}` }], isError: true };
}

// ─── Tool: ledger_add_ax_feedback ──────────────────────────────────────────

const AddAxFeedbackSchema = z.object({
  ...resolutionFields,
  agent: z.string().trim().min(1).max(AX_AGENT_MAX)
    .describe(`Your agent name (the persona's ax_agent value), 1-${AX_AGENT_MAX} chars.`),
  agent_version: z.string().trim().min(1).max(AX_AGENT_VERSION_MAX).optional()
    .describe(`Persona version, 1-${AX_AGENT_VERSION_MAX} chars.`),
  entries: z.array(AxFeedbackEntryInputSchema).max(AX_MAX_ENTRIES_PER_REPORT)
    .describe(
      `Friction entries, 0-${AX_MAX_ENTRIES_PER_REPORT}. An empty array records "No friction encountered".`,
    ),
});

async function addAxFeedback(
  args: z.infer<typeof AddAxFeedbackSchema>,
  testOverride?: unknown,
): Promise<ToolResult> {
  try {
    const parsed = AddAxFeedbackSchema.parse(args);
    const target = await resolveAxTarget(parsed, testOverride);
    const project = await resolveAxProject(parsed);
    const { report, total_reports } = await appendAxReport(target.storePath, target.repoName, {
      agent: parsed.agent,
      ...(parsed.agent_version !== undefined ? { agent_version: parsed.agent_version } : {}),
      ...(project !== undefined ? { project } : {}),
      entries: parsed.entries,
    });
    return ok({
      report_id: report.id,
      entry_ids: report.entries.map((e) => e.id),
      recorded_at: report.recorded_at,
      entry_count: report.entries.length,
      total_reports,
    });
  } catch (error) {
    return fail('Error adding AX feedback', error);
  }
}

// ─── Tool: ledger_list_ax_feedback ─────────────────────────────────────────

const entryIdsField = () =>
  z.array(uuidField()).min(1).max(AX_MAX_BATCH_IDS)
    .describe(`Entry ids (UUIDs), 1-${AX_MAX_BATCH_IDS}.`);

/** Maximum values in one list filter array. */
const AX_FILTER_MAX = 50;

const ListAxFeedbackSchema = z.object({
  ...resolutionFields,
  scope: z.enum(['repository', 'project']).optional()
    .describe('"repository" (default) lists the whole repository; "project" lists only reports stamped with the resolved project and requires a resolvable project.'),
  status: z.enum([...AX_STATUSES, 'all']).optional()
    .describe('Entry status filter: open, resolved, dismissed or all (default).'),
  view: z.enum(['reports', 'entries']).optional()
    .describe('"reports" (default) returns nested reports; "entries" returns a flat entries array, each entry carrying its report_id, agent, agent_version, project and recorded_at.'),
  category: z.array(AxCategory).min(1).max(AX_FILTER_MAX).optional()
    .describe(`Entry category filter (any of): ${AX_CATEGORIES.join(', ')}.`),
  severity: z.array(CommentPriority).min(1).max(AX_FILTER_MAX).optional()
    .describe('Entry severity filter (any of): low, medium, high.'),
  agent: z.array(z.string().min(1)).min(1).max(AX_FILTER_MAX).optional()
    .describe('Report agent filter (any of the given agent names, exact match).'),
  entry_ids: entryIdsField().optional()
    .describe(`Only these entries (UUIDs), 1-${AX_MAX_BATCH_IDS}.`),
  resolved_by: z.array(z.string().min(1)).min(1).max(AX_FILTER_MAX).optional()
    .describe('Entry resolved_by filter (any of the given values, exact match).'),
  limit: positiveIntInput().optional()
    .describe('Page size: number of reports (reports view) or entries (entries view). Default: all.'),
  offset: nonNegativeIntInput().optional()
    .describe('Number of reports or entries to skip. Default 0.'),
});

/** A stored entry as returned by the list tool: a copy plus derived recurrence fields. */
export interface AxListedEntry extends AxFeedbackEntry {
  /** Number of entries retired as duplicates of this one (unfiltered store). */
  duplicate_count: number;
  /** Ids of those duplicates. */
  duplicate_ids: string[];
  /** Distinct agents across this entry and its duplicates; at least 1. */
  distinct_agents: number;
}

/** An entry of the flat `entries` view: the listed entry plus its report metadata. */
export interface AxFlatEntry extends AxListedEntry {
  report_id: string;
  agent: string;
  agent_version?: string;
  project?: string;
  recorded_at: string;
}

function bump(map: Record<string, number>, key: string, by = 1): void {
  map[key] = (map[key] ?? 0) + by;
}

async function listAxFeedback(
  args: z.infer<typeof ListAxFeedbackSchema>,
  testOverride?: unknown,
): Promise<ToolResult> {
  try {
    const parsed = ListAxFeedbackSchema.parse(args);
    const scope = parsed.scope ?? 'repository';
    const statusFilter = parsed.status ?? 'all';
    const view = parsed.view ?? 'reports';
    const target = await resolveAxTarget(parsed, testOverride);
    const project = scope === 'project' ? await resolveAxProject(parsed) : undefined;
    if (scope === 'project' && project === undefined) {
      throw new Error(
        'scope "project" needs a resolvable project: pass project_path, or a cwd_path inside a ledger project.',
      );
    }
    const file = await readAxFeedbackFile(target.storePath, target.repoName);

    // Recurrence is a repository-level fact: grouped before any filter applies.
    const groups = groupDuplicates(file.reports);

    let reports: AxFeedbackReport[] = file.reports;
    if (scope === 'project') {
      reports = reports.filter((r) => r.project === project);
    }
    if (parsed.agent) {
      const agents = new Set(parsed.agent);
      reports = reports.filter((r) => agents.has(r.agent));
    }

    const wantedIds = parsed.entry_ids ? new Set(parsed.entry_ids) : undefined;
    const categories = parsed.category ? new Set<string>(parsed.category) : undefined;
    const severities = parsed.severity ? new Set<string>(parsed.severity) : undefined;
    const resolvers = parsed.resolved_by ? new Set(parsed.resolved_by) : undefined;
    const entryFiltered =
      statusFilter !== 'all' || wantedIds || categories || severities || resolvers;
    const keep = (e: AxFeedbackEntry): boolean =>
      (statusFilter === 'all' || e.status === statusFilter) &&
      (!wantedIds || wantedIds.has(e.id)) &&
      (!categories || categories.has(e.category)) &&
      (!severities || severities.has(e.severity)) &&
      (!resolvers || (e.resolved_by !== undefined && resolvers.has(e.resolved_by)));

    const listed: AxFeedbackReport[] = reports
      .map((r) => ({
        ...r,
        entries: (entryFiltered ? r.entries.filter(keep) : r.entries).map((e): AxListedEntry => {
          const group = groups.get(e.id);
          return {
            ...e,
            duplicate_count: group ? group.duplicate_ids.length : 0,
            duplicate_ids: group ? [...group.duplicate_ids] : [],
            distinct_agents: group ? group.distinct_agents : 1,
          };
        }),
      }))
      .filter((r) => !entryFiltered || r.entries.length > 0);

    const byCategory: Record<string, number> = Object.fromEntries(AX_CATEGORIES.map((k) => [k, 0]));
    const bySeverity: Record<string, number> = Object.fromEntries(CommentPriority.options.map((k) => [k, 0]));
    const byStatus: Record<string, number> = Object.fromEntries(AX_STATUSES.map((k) => [k, 0]));
    const byAgent: Record<string, { reports: number; entries: number; without_friction: number }> = {};
    let totalEntries = 0;
    let withoutFriction = 0;

    for (const report of listed) {
      const agent = (byAgent[report.agent] ??= { reports: 0, entries: 0, without_friction: 0 });
      agent.reports += 1;
      agent.entries += report.entries.length;
      if (report.entries.length === 0) {
        withoutFriction += 1;
        agent.without_friction += 1;
      }
      for (const entry of report.entries) {
        totalEntries += 1;
        bump(byCategory, entry.category);
        bump(bySeverity, entry.severity);
        bump(byStatus, entry.status);
      }
    }

    // Paging applies after the aggregates, so they describe the whole filtered set.
    const offset = parsed.offset ?? 0;
    const end = parsed.limit !== undefined ? offset + parsed.limit : undefined;
    let page: { reports: AxFeedbackReport[] } | { entries: AxFlatEntry[] };
    let returned: number;
    let total: number;
    if (view === 'entries') {
      const flat: AxFlatEntry[] = listed.flatMap((r) =>
        r.entries.map((e) => ({
          report_id: r.id,
          agent: r.agent,
          ...(r.agent_version !== undefined ? { agent_version: r.agent_version } : {}),
          ...(r.project !== undefined ? { project: r.project } : {}),
          recorded_at: r.recorded_at,
          ...(e as AxListedEntry),
        })),
      );
      const entries = flat.slice(offset, end);
      page = { entries };
      returned = entries.length;
      total = flat.length;
    } else {
      const paged = listed.slice(offset, end);
      page = { reports: paged };
      returned = paged.length;
      total = listed.length;
    }
    const nextOffset = offset + returned < total ? offset + returned : null;

    let sink: AxSinkStatus | null = null;
    let sinkError: string | undefined;
    if (parsed.cwd_path !== undefined) {
      try {
        sink = await probeAxSink(parsed.cwd_path);
      } catch (error) {
        sinkError = error instanceof Error ? error.message : String(error);
      }
    }

    return ok({
      repository: target.repoName,
      scope,
      status_filter: statusFilter,
      view,
      total_reports: listed.length,
      reports_without_friction: withoutFriction,
      total_entries: totalEntries,
      by_category: byCategory,
      by_severity: bySeverity,
      by_status: byStatus,
      by_agent: byAgent,
      returned,
      next_offset: nextOffset,
      sink,
      ...(sinkError !== undefined ? { sink_error: sinkError } : {}),
      ...page,
    });
  } catch (error) {
    return fail('Error listing AX feedback', error);
  }
}

// ─── Tool: ledger_update_ax_feedback ───────────────────────────────────────

const UpdateAxFeedbackSchema = z.object({
  ...resolutionFields,
  entry_ids: entryIdsField(),
  status: AxStatus.describe(`New status: ${AX_STATUSES.join(', ')}. Required.`),
  resolution: AxStatusUpdateInputSchema.shape.resolution
    .describe('Note on the plan or change that closed the entry. Only with status resolved or dismissed.'),
  resolved_by: AxStatusUpdateInputSchema.shape.resolved_by
    .describe('Plan name (slug, no path) of the plan that closed the entry. Only with status resolved or dismissed.'),
  duplicate_of: AxStatusUpdateInputSchema.shape.duplicate_of
    .describe('Id of the surviving entry the given entries duplicate. Only with status dismissed; the survivor must exist and not itself be a duplicate.'),
});

async function updateAxFeedback(
  args: z.infer<typeof UpdateAxFeedbackSchema>,
  testOverride?: unknown,
): Promise<ToolResult> {
  try {
    const parsed = UpdateAxFeedbackSchema.parse(args);
    if (parsed.resolution !== undefined && parsed.status === 'open') {
      throw new Error('resolution is accepted only with status "resolved" or "dismissed".');
    }
    if (parsed.resolved_by !== undefined && parsed.status === 'open') {
      throw new Error('resolved_by is accepted only with status "resolved" or "dismissed".');
    }
    if (parsed.duplicate_of !== undefined && parsed.status !== 'dismissed') {
      throw new Error('duplicate_of is accepted only with status "dismissed".');
    }
    const target = await resolveAxTarget(parsed, testOverride);
    const result = await updateAxEntryStatus(
      target.storePath,
      target.repoName,
      parsed.entry_ids,
      {
        status: parsed.status,
        ...(parsed.resolution !== undefined ? { resolution: parsed.resolution } : {}),
        ...(parsed.resolved_by !== undefined ? { resolved_by: parsed.resolved_by } : {}),
        ...(parsed.duplicate_of !== undefined ? { duplicate_of: parsed.duplicate_of } : {}),
      },
    );
    return ok({
      updated: result.matched,
      not_found: result.unmatched,
      duplicate_pointers_repointed: result.pointersRepointed ?? 0,
    });
  } catch (error) {
    return fail('Error updating AX feedback', error);
  }
}

// ─── Tool: ledger_delete_ax_feedback ───────────────────────────────────────

const DeleteAxFeedbackSchema = z.object({
  ...resolutionFields,
  entry_ids: entryIdsField(),
});

async function deleteAxFeedback(
  args: z.infer<typeof DeleteAxFeedbackSchema>,
  testOverride?: unknown,
): Promise<ToolResult> {
  try {
    const parsed = DeleteAxFeedbackSchema.parse(args);
    const target = await resolveAxTarget(parsed, testOverride);
    const result = await deleteAxEntries(target.storePath, target.repoName, parsed.entry_ids);
    return ok({
      deleted: result.matched,
      not_found: result.unmatched,
      reports_removed: result.reportsRemoved ?? 0,
      duplicate_pointers_cleared: result.pointersCleared ?? 0,
    });
  } catch (error) {
    return fail('Error deleting AX feedback', error);
  }
}

// ─── Tool: ledger_import_ax_feedback ───────────────────────────────────────

/** Maximum skipped lines echoed in the import response. */
const AX_IMPORT_SKIPPED_CAP = 50;

const ImportAxFeedbackSchema = z.object({
  cwd_path: z.string().min(1)
    .describe('Repository root whose docs/agents/ax-feedback.jsonl sink is imported. Required.'),
  repository_name: z.string().regex(SLUG_REGEX).optional().describe(REPOSITORY_NAME_DESC),
});

/**
 * Imports the transient AX sink of a repository into its AX store. The sink
 * path is a server constant under `cwd_path`; no path is taken from the caller.
 * The set-aside is released only after the store write succeeded, and the
 * import is idempotent, so a failed run is recovered by simply running again.
 * Imported reports carry no project stamp.
 */
async function importAxFeedback(
  args: z.infer<typeof ImportAxFeedbackSchema>,
  testOverride?: unknown,
): Promise<ToolResult> {
  try {
    const parsed = ImportAxFeedbackSchema.parse(args);
    const target = await resolveAxTarget(parsed, testOverride);
    // Read first: an unreadable store must fail before the sink is touched.
    await readAxFeedbackFile(target.storePath, target.repoName);

    const claim = await claimAxSink(parsed.cwd_path);
    const sink = claim.state === 'none'
      ? { state: claim.state, lines_read: 0, more_pending: false }
      : { state: claim.state, lines_read: 0, more_pending: claim.more_pending };
    let imported = { reportIds: [] as string[], entryIds: [] as string[], alreadyStored: 0 };
    let skipped: ReturnType<typeof parseAxSinkText>['skipped'] = [];
    let normalized = 0;

    if (claim.state !== 'none') {
      const result = parseAxSinkText(claim.text);
      skipped = result.skipped;
      sink.lines_read = claim.text.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
      normalized = result.items.filter((i) => i.kind === 'friction' && i.normalized).length;
      imported = await importAxReports(target.storePath, target.repoName, result.items);
      await releaseAxSink(parsed.cwd_path);
    }

    const after = await readAxFeedbackFile(target.storePath, target.repoName);
    return ok({
      repository: target.repoName,
      sink,
      imported: {
        reports: imported.reportIds.length,
        entries: imported.entryIds.length,
        no_friction_reports: countNoFriction(after.reports, imported.reportIds),
        report_ids: imported.reportIds,
        entry_ids: imported.entryIds,
      },
      already_imported: imported.alreadyStored,
      skipped: skipped.slice(0, AX_IMPORT_SKIPPED_CAP),
      skipped_total: skipped.length,
      normalized_categories: normalized,
      set_aside_removed: claim.state !== 'none',
      total_reports: after.reports.length,
    });
  } catch (error) {
    return fail('Error importing AX feedback', error);
  }
}

/** Number of the given reports that are empty (no-friction) reports. */
function countNoFriction(reports: AxFeedbackReport[], ids: string[]): number {
  const wanted = new Set(ids);
  return reports.filter((r) => wanted.has(r.id) && r.entries.length === 0).length;
}

// ─── Registration ──────────────────────────────────────────────────────────

const RESOLUTION_NOTE =
  'The repository is resolved from repository_name, else project_path, else cwd_path (at least one required). AX feedback is repository-local; there is no global scope.';

/**
 * @internal — exported for unit testing only. Follows the `_internal` naming convention (§53).
 */
export const _internal = {
  resolveAxTarget,
  resolveAxProject,
  addAxFeedback,
  listAxFeedback,
  updateAxFeedback,
  deleteAxFeedback,
  importAxFeedback,
  ImportAxFeedbackSchema,
  AddAxFeedbackSchema,
  ListAxFeedbackSchema,
  UpdateAxFeedbackSchema,
  DeleteAxFeedbackSchema,
};

export function register(server: McpServer): void {
  server.registerTool(
    'ledger_add_ax_feedback',
    {
      description:
        `Record this session's AX (agent experience) feedback as one report. REQUIRED: agent, entries (0-${AX_MAX_ENTRIES_PER_REPORT}; an empty array records "No friction encountered"). ` +
        'OPTIONAL: agent_version. Each entry: category, severity, evidence (required), improvement, loc (optional). ' +
        `Make one call per session, not one per entry. ${RESOLUTION_NOTE} Returns { report_id, entry_ids, recorded_at, entry_count, total_reports }.`,
      inputSchema: AddAxFeedbackSchema,
    },
    addAxFeedback as any,
  );

  server.registerTool(
    'ledger_list_ax_feedback',
    {
      description:
        'List AX feedback with aggregates (total_reports, reports_without_friction, total_entries, by_category, by_severity, by_status, by_agent), computed over the filtered set before paging. ' +
        'OPTIONAL: scope (repository default, or project), status (open, resolved, dismissed or all; default all), ' +
        'view (reports default, or entries for a flat entries array carrying report_id, agent, agent_version, project, recorded_at), ' +
        'category, severity, agent, entry_ids, resolved_by (arrays; OR within a filter, AND across filters; reports left without entries are dropped), limit and offset (page reports, or entries in the entries view). ' +
        'Every entry carries duplicate_count, duplicate_ids and distinct_agents, counted over the whole store before any filter. ' +
        'Also returns view, returned, next_offset (null on the last page) and sink: with an absolute cwd_path, a read-only { root, pending, set_aside } probe of the AX sink under that directory (it must be the repository root), else null; an unusable cwd_path sets sink_error and the call still succeeds. ' +
        `${RESOLUTION_NOTE} scope "project" needs a resolvable project.`,
      inputSchema: ListAxFeedbackSchema,
    },
    listAxFeedback as any,
  );

  server.registerTool(
    'ledger_update_ax_feedback',
    {
      description:
        `Change the status of AX feedback entries by id, in one batch. REQUIRED: entry_ids (1-${AX_MAX_BATCH_IDS}), status (open, resolved, dismissed). ` +
        'OPTIONAL: resolution, only with resolved or dismissed; resolved_by (plan name slug of the plan that closed the entries), only with resolved or dismissed; duplicate_of (survivor entry id), only with dismissed, retires the entries as duplicates of it. Entry content is not editable. Unknown ids are returned in not_found. ' +
        `${RESOLUTION_NOTE} Returns { updated, not_found, duplicate_pointers_repointed }.`,
      inputSchema: UpdateAxFeedbackSchema,
    },
    updateAxFeedback as any,
  );

  server.registerTool(
    'ledger_delete_ax_feedback',
    {
      description:
        `Delete AX feedback entries by id, in one batch. REQUIRED: entry_ids (1-${AX_MAX_BATCH_IDS}). A report whose last entry is deleted is removed too. ` +
        `${RESOLUTION_NOTE} Returns { deleted, not_found, reports_removed, duplicate_pointers_cleared }.`,
      inputSchema: DeleteAxFeedbackSchema,
    },
    deleteAxFeedback as any,
  );

  server.registerTool(
    'ledger_import_ax_feedback',
    {
      description:
        'Import the transient AX sink (docs/agents/ax-feedback.jsonl) written by standalone agents into the AX store, idempotently. REQUIRED: cwd_path (repository root). OPTIONAL: repository_name. ' +
        'The sink path is fixed by the server; imported reports are open and carry no project. Bad lines are skipped and reported. Safe to re-run after an interruption. ' +
        'Returns { repository, sink, imported, already_imported, skipped, skipped_total, normalized_categories, set_aside_removed, total_reports }.',
      inputSchema: ImportAxFeedbackSchema,
    },
    importAxFeedback as any,
  );
}
