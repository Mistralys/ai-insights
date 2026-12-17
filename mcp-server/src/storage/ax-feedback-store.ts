import { randomUUID } from 'crypto';
import { join } from 'path';
import { atomicWriteJson } from './atomic-writer.js';
import { withLock } from './file-lock.js';
import { readJsonStateFile } from './json-state-file.js';
import {
  AxFeedbackFileSchema,
  type AxFeedbackFile,
  type AxFeedbackReport,
  type AxFeedbackEntryInput,
  type AxStatusUpdateInput,
} from '../schema/ax-feedback.js';
import {
  frictionIdentityKey,
  groupImportItems,
  importItemIdentityKey,
  noFrictionIdentityKey,
  type AxImportItem,
} from '../utils/ax-sink-parser.js';
import { assertSafeSegment } from '../utils/path-validator.js';
import { now } from '../utils/timestamp.js';

/**
 * Repository-level AX feedback store. Plain functions over
 * `{storePath}/.ax-feedback/{repoName}.json`.
 *
 * The dot-directory has its own lock scope (`withLock({storePath}/.ax-feedback)`)
 * and is skipped by project enumeration, so entries survive project renames and
 * deletions. No file in a project directory is ever touched.
 *
 * Nothing here writes to stdout (MCP STDIO discipline).
 */

/** Name of the store-root directory holding the per-repository AX files. */
export const AX_FEEDBACK_DIR_NAME = '.ax-feedback';

/** Repository name used when no repository could be resolved; never stored. */
const UNKNOWN_REPO = 'unknown';

/**
 * Thrown when an existing AX feedback file cannot be read as a valid file.
 *
 * @remarks
 * Fallback contract: an unreadable file (merge-conflict markers, truncated JSON,
 * schema violation) is reported, never overwritten. Stores are user-synced, so
 * "start from empty" would silently destroy the user's record.
 */
export class AxFeedbackFileInvalidError extends Error {
  /** Absolute path of the unreadable file. */
  readonly path: string;

  constructor(path: string, message: string) {
    super(`AX feedback file is unreadable and was left untouched: ${path} (${message})`);
    this.name = 'AxFeedbackFileInvalidError';
    this.path = path;
  }
}

/** Absolute path of the AX feedback directory (and lock scope) of a store. */
export function axFeedbackDir(storePath: string): string {
  return join(storePath, AX_FEEDBACK_DIR_NAME);
}

/**
 * Absolute path of a repository's AX feedback file.
 *
 * @throws {Error} When `repoName` is `unknown` or not a safe path segment.
 */
export function axFeedbackPath(storePath: string, repoName: string): string {
  if (repoName === UNKNOWN_REPO) {
    throw new Error('AX feedback needs a resolved repository name; "unknown" is not accepted.');
  }
  if (!assertSafeSegment(repoName)) {
    throw new Error(`Invalid repository name for AX feedback: "${repoName}".`);
  }
  return join(axFeedbackDir(storePath), `${repoName}.json`);
}

function emptyFile(): AxFeedbackFile {
  return { version: 1, last_updated: now(), reports: [] };
}

async function readUnlocked(storePath: string, repoName: string): Promise<AxFeedbackFile> {
  const path = axFeedbackPath(storePath, repoName);
  const read = await readJsonStateFile(path);

  if (read.status === 'missing') {
    return emptyFile();
  }
  if (read.status === 'unparsable') {
    throw new AxFeedbackFileInvalidError(path, `Invalid JSON: ${read.error}`);
  }
  const parsed = AxFeedbackFileSchema.safeParse(read.value);
  if (!parsed.success) {
    throw new AxFeedbackFileInvalidError(path, `Schema validation failed: ${parsed.error.message}`);
  }
  return parsed.data;
}

async function mutate<T>(
  storePath: string,
  repoName: string,
  fn: (file: AxFeedbackFile) => T,
): Promise<T> {
  const path = axFeedbackPath(storePath, repoName);
  return withLock(axFeedbackDir(storePath), async () => {
    const file = await readUnlocked(storePath, repoName);
    const result = fn(file);
    file.last_updated = now();
    await atomicWriteJson(path, AxFeedbackFileSchema.parse(file));
    return result;
  });
}

/**
 * Reads a repository's AX feedback file. A missing file reads as an empty log.
 *
 * @throws {AxFeedbackFileInvalidError} When the file is unparsable or schema-invalid.
 * @throws {NodeJS.ErrnoException} For read errors other than `ENOENT`.
 */
export async function readAxFeedbackFile(
  storePath: string,
  repoName: string,
): Promise<AxFeedbackFile> {
  return readUnlocked(storePath, repoName);
}

/** Recurrence of one surviving entry: the entries retired as its duplicates. */
export interface AxDuplicateGroup {
  duplicate_ids: string[];
  distinct_agents: number;
}

/**
 * Group duplicates by survivor. Pure: reads `duplicate_of` pointers and builds a
 * map from each survivor id to the ids pointing at it and the number of distinct
 * agents across the survivor's own report and its duplicates' reports.
 *
 * Relies on the one-hop invariant kept by {@link updateAxEntryStatus}: pointers
 * are re-pointed when a survivor is retired, so `duplicate_ids` is the full group
 * minus the survivor. Only `dismissed` entries carry pointers. Ids nobody points
 * at have no map entry.
 */
export function groupDuplicates(reports: AxFeedbackReport[]): Map<string, AxDuplicateGroup> {
  const agentById = new Map<string, string>();
  for (const report of reports) {
    for (const entry of report.entries) agentById.set(entry.id, report.agent);
  }

  const groups = new Map<string, { ids: string[]; agents: Set<string> }>();
  for (const report of reports) {
    for (const entry of report.entries) {
      if (!entry.duplicate_of) continue;
      let group = groups.get(entry.duplicate_of);
      if (!group) {
        const survivorAgent = agentById.get(entry.duplicate_of);
        group = { ids: [], agents: new Set(survivorAgent !== undefined ? [survivorAgent] : []) };
        groups.set(entry.duplicate_of, group);
      }
      group.ids.push(entry.id);
      group.agents.add(report.agent);
    }
  }

  const result = new Map<string, AxDuplicateGroup>();
  for (const [survivorId, g] of groups) {
    result.set(survivorId, { duplicate_ids: g.ids, distinct_agents: Math.max(1, g.agents.size) });
  }
  return result;
}

/** Session metadata and entries for {@link appendAxReport}. */
export interface AxReportInput {
  agent: string;
  agent_version?: string;
  project?: string;
  entries: AxFeedbackEntryInput[];
}

/** Outcome of {@link appendAxReport}. */
export interface AxAppendResult {
  /** The report that was appended. */
  report: AxFeedbackReport;
  /** Number of reports in the file after the append. */
  total_reports: number;
}

/**
 * Appends one report (new ids, status `open`) in recording order and returns it
 * together with the resulting report count, read inside the same lock.
 *
 * @throws {AxFeedbackFileInvalidError} When the existing file is unreadable; nothing is written.
 */
export async function appendAxReport(
  storePath: string,
  repoName: string,
  input: AxReportInput,
): Promise<AxAppendResult> {
  return mutate(storePath, repoName, (file) => {
    const report: AxFeedbackReport = {
      id: randomUUID(),
      agent: input.agent,
      ...(input.agent_version !== undefined ? { agent_version: input.agent_version } : {}),
      ...(input.project !== undefined ? { project: input.project } : {}),
      recorded_at: now(),
      entries: input.entries.map((e) => ({
        id: randomUUID(),
        category: e.category,
        severity: e.severity,
        evidence: e.evidence,
        ...(e.improvement !== undefined ? { improvement: e.improvement } : {}),
        ...(e.loc !== undefined ? { loc: e.loc } : {}),
        status: 'open',
      })),
    };
    file.reports.push(report);
    return { report, total_reports: file.reports.length };
  });
}

/** Matched and unmatched entry ids of a batch operation. */
export interface AxBatchResult {
  matched: string[];
  unmatched: string[];
  /** Reports removed because their last entry was deleted (delete only). */
  reportsRemoved?: number;
  /** Dependants re-pointed to a new survivor (status update only). */
  pointersRepointed?: number;
  /** `duplicate_of` pointers removed because their target was deleted (delete only). */
  pointersCleared?: number;
}

/**
 * Sets the status of entries by id. `resolved`/`dismissed` stamp `resolved_at`
 * (and store `resolution` and `resolved_by` when given, removing them
 * otherwise); `open` clears all three.
 *
 * `duplicate_of` (status `dismissed` only) retires the entries onto a surviving
 * entry. The survivor is validated before anything is mutated: it must exist,
 * must not be among the ids being updated and must not itself have a
 * `duplicate_of`. Afterwards every stored pointer naming a just-retired id is
 * re-pointed to the new survivor in the same write, so no pointer ever names an
 * entry that itself has a `duplicate_of`. `open`/`resolved` remove an existing
 * pointer; a plain `dismissed` keeps it. Duplicate ids are updated once.
 *
 * @throws {Error} When the `duplicate_of` survivor is invalid; nothing is written.
 * @throws {AxFeedbackFileInvalidError} When the existing file is unreadable; nothing is written.
 */
export async function updateAxEntryStatus(
  storePath: string,
  repoName: string,
  ids: string[],
  update: AxStatusUpdateInput,
): Promise<AxBatchResult> {
  return mutate(storePath, repoName, (file) => {
    const wanted = new Set(ids);
    const matched = new Set<string>();
    const stamp = now();
    const survivorId = update.duplicate_of;

    if (survivorId !== undefined) {
      if (update.status !== 'dismissed') {
        throw new Error('duplicate_of is accepted only with status "dismissed".');
      }
      if (wanted.has(survivorId)) {
        throw new Error('duplicate_of must not be among the entries being updated.');
      }
      const survivor = file.reports.flatMap((r) => r.entries).find((e) => e.id === survivorId);
      if (survivor === undefined) {
        throw new Error(`duplicate_of survivor not found: ${survivorId}`);
      }
      if (survivor.duplicate_of !== undefined) {
        throw new Error(`duplicate_of survivor ${survivorId} is itself a duplicate of ${survivor.duplicate_of}.`);
      }
    }

    for (const report of file.reports) {
      for (const entry of report.entries) {
        if (!wanted.has(entry.id) || matched.has(entry.id)) continue;
        matched.add(entry.id);
        entry.status = update.status;
        if (update.status === 'open') {
          delete entry.resolution;
          delete entry.resolved_at;
          delete entry.resolved_by;
          delete entry.duplicate_of;
        } else {
          entry.resolved_at = stamp;
          if (update.resolution !== undefined) entry.resolution = update.resolution;
          else delete entry.resolution;
          if (update.resolved_by !== undefined) entry.resolved_by = update.resolved_by;
          else delete entry.resolved_by;
          if (update.status === 'resolved') delete entry.duplicate_of;
        }
        if (survivorId !== undefined) entry.duplicate_of = survivorId;
      }
    }

    let pointersRepointed = 0;
    if (survivorId !== undefined) {
      for (const report of file.reports) {
        for (const entry of report.entries) {
          if (entry.duplicate_of !== undefined && matched.has(entry.duplicate_of)) {
            entry.duplicate_of = survivorId;
            pointersRepointed++;
          }
        }
      }
    }
    return {
      matched: ids.filter((id) => matched.has(id)),
      unmatched: ids.filter((id) => !matched.has(id)),
      pointersRepointed,
    };
  });
}

/**
 * Deletes entries by id; a report whose last entry is deleted is removed too.
 * `duplicate_of` pointers naming a deleted id are removed. Tolerates duplicate ids.
 *
 * @throws {AxFeedbackFileInvalidError} When the existing file is unreadable; nothing is written.
 */
export async function deleteAxEntries(
  storePath: string,
  repoName: string,
  ids: string[],
): Promise<AxBatchResult> {
  return mutate(storePath, repoName, (file) => {
    const wanted = new Set(ids);
    const matched = new Set<string>();
    const emptied = new Set<string>();
    for (const report of file.reports) {
      const before = report.entries.length;
      report.entries = report.entries.filter((entry) => {
        if (!wanted.has(entry.id)) return true;
        matched.add(entry.id);
        return false;
      });
      // Only a report that lost its last entry here is removed; a stored
      // no-friction report (zero entries from the start) must survive.
      if (before > 0 && report.entries.length === 0) emptied.add(report.id);
    }
    file.reports = file.reports.filter((r) => !emptied.has(r.id));
    let pointersCleared = 0;
    for (const report of file.reports) {
      for (const entry of report.entries) {
        if (entry.duplicate_of !== undefined && matched.has(entry.duplicate_of)) {
          delete entry.duplicate_of;
          pointersCleared++;
        }
      }
    }
    return {
      matched: ids.filter((id) => matched.has(id)),
      unmatched: ids.filter((id) => !matched.has(id)),
      reportsRemoved: emptied.size,
      pointersCleared,
    };
  });
}

/** Outcome of {@link importAxReports}. */
export interface AxImportResult {
  /** Ids of the reports appended. */
  reportIds: string[];
  /** Ids of the entries appended. */
  entryIds: string[];
  /** Number of items skipped because the store already held them. */
  alreadyStored: number;
}

/**
 * Idempotently imports parsed sink items in one locked write.
 *
 * Items already stored are matched by multiset identity key (each stored entry
 * or empty report cancels at most one item, in file order), so re-running an
 * interrupted import adds nothing. The remainder is regrouped into reports
 * dated `{date}T00:00:00Z` with new ids, status `open` and no project.
 *
 * @remarks
 * Accepted limits: an entry deleted between a failed run and its resume is
 * re-imported, and a sink line's local date may differ from the UTC date of a
 * twin added through the add tool.
 *
 * @throws {AxFeedbackFileInvalidError} When the existing file is unreadable; nothing is written.
 */
export async function importAxReports(
  storePath: string,
  repoName: string,
  items: AxImportItem[],
): Promise<AxImportResult> {
  return mutate(storePath, repoName, (file) => {
    const stored = new Map<string, number>();
    const bump = (key: string): void => {
      stored.set(key, (stored.get(key) ?? 0) + 1);
    };
    for (const report of file.reports) {
      const date = report.recorded_at.slice(0, 10);
      if (report.entries.length === 0) {
        bump(noFrictionIdentityKey({ agent: report.agent, agent_version: report.agent_version, date }));
        continue;
      }
      for (const e of report.entries) {
        bump(frictionIdentityKey({
          agent: report.agent,
          agent_version: report.agent_version,
          date,
          category: e.category,
          severity: e.severity,
          evidence: e.evidence,
          improvement: e.improvement,
          loc: e.loc,
        }));
      }
    }

    let alreadyStored = 0;
    const remaining: AxImportItem[] = [];
    for (const item of items) {
      const key = importItemIdentityKey(item);
      const count = stored.get(key) ?? 0;
      if (count > 0) {
        stored.set(key, count - 1);
        alreadyStored++;
      } else {
        remaining.push(item);
      }
    }

    const reportIds: string[] = [];
    const entryIds: string[] = [];
    for (const draft of groupImportItems(remaining)) {
      const report: AxFeedbackReport = {
        id: randomUUID(),
        agent: draft.agent,
        ...(draft.agent_version !== undefined ? { agent_version: draft.agent_version } : {}),
        recorded_at: `${draft.date}T00:00:00Z`,
        entries: draft.entries.map((e) => ({
          id: randomUUID(),
          category: e.category,
          severity: e.severity,
          evidence: e.evidence,
          ...(e.improvement !== undefined ? { improvement: e.improvement } : {}),
          ...(e.loc !== undefined ? { loc: e.loc } : {}),
          status: 'open',
        })),
      };
      file.reports.push(report);
      reportIds.push(report.id);
      entryIds.push(...report.entries.map((e) => e.id));
    }
    return { reportIds, entryIds, alreadyStored };
  });
}
