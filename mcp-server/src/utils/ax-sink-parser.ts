import {
  AX_AGENT_MAX, AX_AGENT_VERSION_MAX, AX_CATEGORIES, AX_EVIDENCE_MAX,
  AX_IMPROVEMENT_MAX, AX_LOC_MAX, AX_MAX_ENTRIES_PER_REPORT,
} from '../schema/ax-feedback.js';

/**
 * Pure parser for the transient AX sink (`ax-feedback.jsonl`).
 *
 * Takes text in and returns data; file I/O lives in the storage layer. The
 * parser is lenient: a bad line is skipped and reported, never fatal. It
 * enforces the input bounds itself because the storage schema is unbounded.
 */

/** Maximum characters of a skipped line kept in its report. */
export const AX_SKIP_TEXT_MAX = 300;

const SEVERITIES = ['low', 'medium', 'high'] as const;

/** A friction line, validated and normalised. */
export interface AxFrictionImportItem {
  kind: 'friction';
  agent: string;
  agent_version?: string;
  /** Session date, `YYYY-MM-DD`. */
  date: string;
  category: string;
  severity: string;
  evidence: string;
  improvement?: string;
  loc?: string;
  /** True when the sink's category was unknown and was imported as `other`. */
  normalized: boolean;
}

/** A `category: none` line: a session that looked for friction and found none. */
export interface AxNoFrictionImportItem {
  kind: 'none';
  agent: string;
  agent_version?: string;
  date: string;
}

export type AxImportItem = AxFrictionImportItem | AxNoFrictionImportItem;

export interface AxSkippedLine {
  /** 1-based line number in the sink text. */
  line: number;
  reason: string;
  /** The line text, truncated to `AX_SKIP_TEXT_MAX` characters. */
  text: string;
}

export interface AxSinkParseResult {
  items: AxImportItem[];
  skipped: AxSkippedLine[];
}

/** One report to append: shared agent, version and date, with its entries. */
export interface AxReportDraft {
  agent: string;
  agent_version?: string;
  date: string;
  entries: Array<{
    category: string;
    severity: string;
    evidence: string;
    improvement?: string;
    loc?: string;
  }>;
}

type ReadResult<T> = { ok: true; value: T } | { ok: false; reason: string };

function readString(
  obj: Record<string, unknown>, key: string, max: number, required: boolean,
): ReadResult<string | undefined> {
  const raw = obj[key];
  if (raw === undefined) {
    return required ? { ok: false, reason: `missing required key "${key}"` } : { ok: true, value: undefined };
  }
  if (typeof raw !== 'string') {
    return { ok: false, reason: `"${key}" must be a string` };
  }
  const value = raw.trim();
  if (value.length === 0) {
    return required ? { ok: false, reason: `"${key}" is empty` } : { ok: true, value: undefined };
  }
  if (value.length > max) {
    return { ok: false, reason: `"${key}" exceeds ${max} characters` };
  }
  return { ok: true, value };
}

/** True for a real `YYYY-MM-DD` calendar date. */
function isValidDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

function parseLine(obj: Record<string, unknown>): ReadResult<AxImportItem> {
  const agent = readString(obj, 'agent', AX_AGENT_MAX, true);
  if (!agent.ok) return agent;
  const version = readString(obj, 'agent_version', AX_AGENT_VERSION_MAX, false);
  if (!version.ok) return version;
  const date = readString(obj, 'date', 10, true);
  if (!date.ok) return date;
  if (!isValidDate(date.value as string)) {
    return { ok: false, reason: `"date" is not a valid YYYY-MM-DD date` };
  }
  const category = readString(obj, 'category', 100, true);
  if (!category.ok) return category;

  const base = { agent: agent.value as string, date: date.value as string };
  const agentVersion = version.value !== undefined ? { agent_version: version.value } : {};

  if (category.value === 'none') {
    return { ok: true, value: { kind: 'none', ...base, ...agentVersion } };
  }

  const severity = readString(obj, 'severity', 10, true);
  if (!severity.ok) return severity;
  if (!(SEVERITIES as readonly string[]).includes(severity.value as string)) {
    return { ok: false, reason: `"severity" must be one of ${SEVERITIES.join(', ')}` };
  }
  const evidence = readString(obj, 'evidence', AX_EVIDENCE_MAX, true);
  if (!evidence.ok) return evidence;
  const improvement = readString(obj, 'improvement', AX_IMPROVEMENT_MAX, false);
  if (!improvement.ok) return improvement;
  const loc = readString(obj, 'loc', AX_LOC_MAX, false);
  if (!loc.ok) return loc;

  const known = (AX_CATEGORIES as readonly string[]).includes(category.value as string);
  const item: AxFrictionImportItem = {
    kind: 'friction',
    ...base,
    ...agentVersion,
    category: known ? (category.value as string) : 'other',
    severity: severity.value as string,
    evidence: evidence.value as string,
    normalized: !known,
  };
  if (improvement.value !== undefined) item.improvement = improvement.value;
  if (loc.value !== undefined) item.loc = loc.value;
  return { ok: true, value: item };
}

/** Parses the sink text leniently into import items and skipped-line reports. */
export function parseAxSinkText(text: string): AxSinkParseResult {
  const items: AxImportItem[] = [];
  const skipped: AxSkippedLine[] = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((rawLine, index) => {
    if (rawLine.trim().length === 0) return;
    const skip = (reason: string): void => {
      skipped.push({ line: index + 1, reason, text: rawLine.slice(0, AX_SKIP_TEXT_MAX) });
    };

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawLine);
    } catch {
      skip('not valid JSON');
      return;
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      skip('not a JSON object');
      return;
    }
    const result = parseLine(parsed as Record<string, unknown>);
    if (result.ok) {
      items.push(result.value);
    } else {
      skip(result.reason);
    }
  });

  return { items, skipped };
}

/**
 * Groups items into report drafts. Friction items share a report per
 * (agent, agent version, date) in order of first appearance, chunked by
 * `AX_MAX_ENTRIES_PER_REPORT`; each no-friction item is its own empty report.
 */
export function groupImportItems(items: AxImportItem[]): AxReportDraft[] {
  const drafts: AxReportDraft[] = [];
  const groups = new Map<string, { draftBase: Omit<AxReportDraft, 'entries'>; entries: AxReportDraft['entries'] }>();
  // Order of first appearance across both kinds: record a slot per group/none item.
  const order: Array<{ group: string } | { none: AxReportDraft }> = [];

  for (const item of items) {
    const draftBase = {
      agent: item.agent,
      ...(item.agent_version !== undefined ? { agent_version: item.agent_version } : {}),
      date: item.date,
    };
    if (item.kind === 'none') {
      order.push({ none: { ...draftBase, entries: [] } });
      continue;
    }
    const key = JSON.stringify([item.agent, item.agent_version ?? '', item.date]);
    let group = groups.get(key);
    if (!group) {
      group = { draftBase, entries: [] };
      groups.set(key, group);
      order.push({ group: key });
    }
    group.entries.push({
      category: item.category,
      severity: item.severity,
      evidence: item.evidence,
      ...(item.improvement !== undefined ? { improvement: item.improvement } : {}),
      ...(item.loc !== undefined ? { loc: item.loc } : {}),
    });
  }

  for (const slot of order) {
    if ('none' in slot) {
      drafts.push(slot.none);
      continue;
    }
    const group = groups.get(slot.group)!;
    for (let i = 0; i < group.entries.length; i += AX_MAX_ENTRIES_PER_REPORT) {
      drafts.push({ ...group.draftBase, entries: group.entries.slice(i, i + AX_MAX_ENTRIES_PER_REPORT) });
    }
  }
  return drafts;
}

/** Identity key of a friction line (used for idempotent import). */
export function frictionIdentityKey(f: {
  agent: string; agent_version?: string; date: string; category: string;
  severity: string; evidence: string; improvement?: string; loc?: string;
}): string {
  return JSON.stringify([
    'friction', f.agent, f.agent_version ?? '', f.date, f.category,
    f.severity, f.evidence, f.improvement ?? '', f.loc ?? '',
  ]);
}

/** Identity key of a `none` line. */
export function noFrictionIdentityKey(f: { agent: string; agent_version?: string; date: string }): string {
  return JSON.stringify(['none', f.agent, f.agent_version ?? '', f.date]);
}

/** Identity key of any import item. */
export function importItemIdentityKey(item: AxImportItem): string {
  return item.kind === 'none' ? noFrictionIdentityKey(item) : frictionIdentityKey(item);
}
