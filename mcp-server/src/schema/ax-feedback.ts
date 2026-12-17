import { z } from 'zod';
import { SLUG_REGEX, uuidField } from './common.js';
import { CommentPriority } from './enums.js';

/**
 * AX feedback schema module.
 *
 * Strict input schemas (tool parameters) and permissive storage schemas
 * (tolerant reader: unknown stored category, severity and status strings pass
 * through on read). Pure module — no I/O.
 */

// ─── Constants ─────────────────────────────────────────────────────────────

/** Friction categories. Must match the category bullets of the AX partial. */
export const AX_CATEGORIES = [
  'tooling', 'context', 'instructions', 'handoff', 'codebase', 'other',
] as const;
export const AxCategory = z.enum(AX_CATEGORIES);
export type AxCategory = z.infer<typeof AxCategory>;

/** Entry lifecycle statuses. */
export const AX_STATUSES = ['open', 'resolved', 'dismissed'] as const;
export const AxStatus = z.enum(AX_STATUSES);
export type AxStatus = z.infer<typeof AxStatus>;

/** Maximum entries in one session report. */
export const AX_MAX_ENTRIES_PER_REPORT = 3;
/** Maximum entry ids in one update or delete call. */
export const AX_MAX_BATCH_IDS = 50;

export const AX_AGENT_MAX = 100;
export const AX_AGENT_VERSION_MAX = 50;
export const AX_EVIDENCE_MAX = 2000;
export const AX_IMPROVEMENT_MAX = 2000;
export const AX_LOC_MAX = 300;
export const AX_RESOLUTION_MAX = 1000;
export const AX_RESOLVED_BY_MAX = 200;

/** Maximum size of the transient sink file (or its set-aside copy) the import accepts: 1 MiB. */
export const AX_SINK_MAX_BYTES = 1024 * 1024;

// ─── Strict input schemas ──────────────────────────────────────────────────

/** One friction entry as supplied to `ledger_add_ax_feedback`. */
export const AxFeedbackEntryInputSchema = z.object({
  category: AxCategory.describe(`Friction category: ${AX_CATEGORIES.join(', ')}.`),
  severity: CommentPriority.describe('Severity: low, medium, high.'),
  evidence: z.string().trim().min(1).max(AX_EVIDENCE_MAX)
    .describe(`What happened (1-${AX_EVIDENCE_MAX} chars).`),
  improvement: z.string().trim().min(1).max(AX_IMPROVEMENT_MAX).optional()
    .describe(`Suggested improvement (1-${AX_IMPROVEMENT_MAX} chars).`),
  loc: z.string().trim().min(1).max(AX_LOC_MAX).optional()
    .describe(`Tool, command, document or file where the friction happened (1-${AX_LOC_MAX} chars).`),
}).strict();
export type AxFeedbackEntryInput = z.infer<typeof AxFeedbackEntryInputSchema>;

/**
 * Status change for `ledger_update_ax_feedback`. No content-edit fields. The
 * rule "resolution only with a closing status" is enforced by the tool.
 */
export const AxStatusUpdateInputSchema = z.object({
  status: AxStatus.describe(`New status: ${AX_STATUSES.join(', ')}.`),
  resolution: z.string().trim().min(1).max(AX_RESOLUTION_MAX).optional()
    .describe(`Note on the plan or change that closed the entry (1-${AX_RESOLUTION_MAX} chars).`),
  resolved_by: z.string().regex(SLUG_REGEX).max(AX_RESOLVED_BY_MAX).optional()
    .describe(`Plan name (slug, no path) of the plan that closed the entry (max ${AX_RESOLVED_BY_MAX} chars). Accepted only with status "resolved" or "dismissed".`),
  duplicate_of: uuidField().optional()
    .describe('Id of the surviving entry this one duplicates. Accepted only with status "dismissed".'),
}).strict();
export type AxStatusUpdateInput = z.infer<typeof AxStatusUpdateInputSchema>;

// ─── Permissive storage schemas ────────────────────────────────────────────

export const AxFeedbackEntrySchema = z.object({
  id: uuidField(),
  category: z.string(),
  severity: z.string(),
  evidence: z.string(),
  improvement: z.string().optional(),
  loc: z.string().optional(),
  status: z.string().default('open'),
  resolution: z.string().optional(),
  resolved_at: z.string().optional(),
  /** Plan name that closed the entry (permissive: tolerant reader; written by the update tool). */
  resolved_by: z.string().optional(),
  /** Id of the surviving entry this (dismissed) entry duplicates. Permissive: tolerant reader. */
  duplicate_of: z.string().optional(),
});
export type AxFeedbackEntry = z.infer<typeof AxFeedbackEntrySchema>;

export const AxFeedbackReportSchema = z.object({
  id: uuidField(),
  agent: z.string(),
  agent_version: z.string().optional(),
  project: z.string().optional(),
  recorded_at: z.string(),
  entries: z.array(AxFeedbackEntrySchema),
});
export type AxFeedbackReport = z.infer<typeof AxFeedbackReportSchema>;

export const AxFeedbackFileSchema = z.object({
  version: z.literal(1),
  last_updated: z.string(),
  reports: z.array(AxFeedbackReportSchema),
});
export type AxFeedbackFile = z.infer<typeof AxFeedbackFileSchema>;
