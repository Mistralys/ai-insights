/**
 * Static documentation strings for all Project Ledger MCP tools.
 * Exported as TOOL_HELP and consumed by help.ts.
 */
import { PLAN_ARCHIVE_FILENAME, SYNTHESIS_ARCHIVE_FILENAME } from '../utils/constants.js';

// Shared parameter descriptions reused across all tools that accept project resolution params.
const CWD_PATH_PARAM =
  '- **cwd_path** (string): Workspace root — auto-detects the active project. Pass this if you don\'t have project_path yet.';
const PROJECT_PATH_PARAM =
  '- **project_path** (string): Plan folder path — use if already known; takes precedence over cwd_path if both are provided.';
// Repository resolution params shared by the four AX feedback tools (repository-local; no global scope).
const AX_REPO_PARAMS = [
  '- **repository_name** (string): Explicit repository name (lowercase folder name). Takes precedence over project_path and cwd_path',
  '- **project_path** (string): Plan folder path; the repository (and the project stamp) is derived from it',
  '- **cwd_path** (string): Workspace root (a repository root); the repository is derived from it',
  'At least one of repository_name, project_path or cwd_path is required.',
].join('\n');

export const TOOL_HELP: Record<string, string> = {
  overview: `
# Project Ledger MCP — Tool Reference

## Path Parameters

**Most tools accept \`project_path\` and/or \`cwd_path\`.** If you have \`project_path\` (the plan folder), use it — it's the fastest path. If you only know your workspace directory, pass \`cwd_path\` and the server auto-detects the active project. If you pass both, \`project_path\` takes precedence and \`cwd_path\` is ignored. The one exception is \`ledger_initialize_project\`, which requires \`project_path\` (the plan folder is being created and cannot be detected yet).

## All Available Tools

| Tool | Required Params | Purpose |
|------|----------------|---------|
| ledger_help | None (tool_name optional) | Get usage documentation for any ledger tool — START HERE if unsure |
| ledger_detect_project | cwd_path | Detect the active project from the current workspace path |
| ledger_get_project_status | cwd_path or project_path | Read project overview |
| ledger_initialize_project | project_path, plan_file | Create new project ledger |
| ledger_list_projects | None (status filter optional) | List all tracked projects with status, dates, and plan paths |
| ledger_complete_synthesis | cwd_path or project_path | Mark synthesis as generated; transitions project to COMPLETE |
| ledger_get_work_package | cwd_path or project_path, work_package_id | Read a work package's full detail |
| ledger_list_work_packages | cwd_path or project_path | List work packages (optional: status, assigned_to filters) |
| ledger_create_work_package | cwd_path or project_path, assigned_to, dependencies, acceptance_criteria, description | Create a new work package |
| ledger_claim_work_package | cwd_path or project_path, work_package_id, agent | Claim a READY WP → IN_PROGRESS |
| ledger_begin_work | cwd_path or project_path, work_package_id, type, agent_role | Claim + start pipeline in one atomic call |
| ledger_update_work_package_status | cwd_path or project_path, work_package_id, status, agent | Update WP status |
| ledger_reset_rework_count | cwd_path or project_path, work_package_id, pipeline_type, agent_role, reason | PM-only: reset a WP's rework counter for a pipeline type back to 0 |
| ledger_reopen_cancelled_wp | cwd_path or project_path, work_package_id, agent_role, reason | PM-only: reopen an incorrectly cancelled WP back to READY/BLOCKED |
| ledger_update_acceptance_criteria | cwd_path or project_path, work_package_id, agent_role, operations | PM-only: remove or modify a WP's acceptance criteria text |
| ledger_update_pipeline_stages | cwd_path or project_path, work_package_id, agent_role, stages, reason | PM-only: replace a WP's complete active_pipeline_stages list |
| ledger_start_pipeline | cwd_path or project_path, work_package_id, type | Start a pipeline for a work package (ordering determined by WP's active_pipeline_stages) |
| ledger_complete_pipeline | cwd_path or project_path, work_package_id, type, status, summary | Complete a pipeline |
| ledger_cancel_pipeline | cwd_path or project_path, work_package_id, type, reason | Cancel a stale IN_PROGRESS pipeline (sets to FAIL) |
| ledger_update_pipeline_progress | cwd_path or project_path, work_package_id, type, summary | Update summary of IN_PROGRESS pipeline without completing it |
| ledger_add_observation | cwd_path or project_path, work_package_id, pipeline_type, type, priority, note, loc (optional) | Add observation to pipeline |
| ledger_add_project_comment | cwd_path or project_path, type, priority, agent, note | Add project-level comment |
| ledger_add_ax_feedback | repository_name or project_path or cwd_path, agent, entries | Record a session's AX (agent experience) feedback report; entries: [] means no friction |
| ledger_list_ax_feedback | repository_name or project_path or cwd_path | List AX feedback with aggregates, recurrence and a read-only sink status (optional: scope, status, view, category, severity, agent, entry_ids, resolved_by, limit, offset) |
| ledger_update_ax_feedback | repository_name or project_path or cwd_path, entry_ids, status | Set the status of AX feedback entries (optional: resolution, resolved_by, duplicate_of to retire duplicates) |
| ledger_delete_ax_feedback | repository_name or project_path or cwd_path, entry_ids | Delete AX feedback entries by id (clears duplicate pointers to them) |
| ledger_import_ax_feedback | cwd_path | Idempotently import the standalone AX sink (docs/agents/ax-feedback.jsonl) into the AX store (optional: repository_name) |
| ledger_get_next_action | cwd_path or project_path, agent_role | Get next recommended action (optional: max_results for batch mode) |
| ledger_get_handoff_status | cwd_path or project_path, current_agent | Check handoff status |
| ledger_add_insight | scope, title, content, category, tags | Add a reusable insight to the knowledge base |
| ledger_search_insights | query | Search the knowledge base (optional: scope, category, tags, repository_name, limit) |
| ledger_list_insights | None required | List insights with optional filters and pagination |
| ledger_update_insight | id | Update an existing insight by UUID |
| ledger_delete_insight | id | Permanently delete an insight by UUID |
| ledger_add_task | text | Add a task (optional: store_id, tags, reference, color) |
| ledger_get_task | id | Read one task by UUID |
| ledger_list_tasks | None required | List tasks (default: open, by priority; optional: store_id, status, tags, colors, reference, sort, limit, offset) |
| ledger_search_tasks | query | Search tasks by text, ticket label and tags (OR semantics; default: open) |
| ledger_update_task | id | Update a task: text, tags, reference, color, priority, completed, completion_source |
| ledger_delete_task | id | Permanently delete a task by UUID |
| ledger_get_repository_context | cwd_path or repository_name | Return project timeline, outcome summaries, insights, and strategic vision for a repository (for Planner agent history access) |
| ledger_import_standalone | project_path or cwd_path (plan folder) | Import a completed standalone developer plan execution into the project ledger |
| ledger_update_synthesis | project_path or cwd_path (plan folder) | Update the outcome summary and archived synthesis.md for a COMPLETE project (any runner) |
| ledger_ping | None | Health check — verify reachability and detect stale instances (use for preflight instead of ledger_help) |
| ledger_generate_error_code | None (cwd_path, context, temporary all optional) | Allocate a new error-code base number through the configured provider, with automatic fallback to a temporary code |
| ledger_list_temporary_error_codes | None (filter optional) | List logged temporary error codes that still need replacing with a real provider-issued base |

## Common Mistakes

1. **Forgetting the "agent" parameter** — ledger_claim_work_package, ledger_update_work_package_status, and ledger_add_project_comment ALL require an "agent" param with your agent name.
2. **Wrong pipeline type names** — Use exactly: "implementation", "qa", "security-audit", "code-review", "release-engineering", "documentation". Only the pipeline types listed in a WP's \`active_pipeline_stages\` are valid for that WP.
3. **Trying to mark COMPLETE as the wrong terminal agent** — Only the agent owning the last active stage of the WP's pipeline can auto-finalize to COMPLETE. For the default 4-stage pipeline this is the Documentation agent. For non-standard compositions (e.g., verification-only \`["implementation", "qa", "code-review"]\`), it is the agent owning the last active stage (e.g., Reviewer).
4. **Starting a pipeline before claiming the WP** — WP must be IN_PROGRESS before starting a pipeline.
5. **Not updating acceptance_criteria** — Use the acceptance_criteria_updates param in ledger_complete_pipeline to mark criteria as met before marking WP COMPLETE.
6. **Starting pipelines out of order** — Pipelines must follow the WP's active stage order (a subsequence of: implementation → qa → security-audit → code-review → release-engineering → documentation). Starting a stage requires a PASS pipeline on the immediately preceding active stage. Starting a stage not in the WP's \`active_pipeline_stages\` is also rejected.
7. **Setting WP to BLOCKED after a pipeline FAIL** — When QA or Reviewer fails a pipeline, do NOT set the WP to BLOCKED. Leave it as IN_PROGRESS so the Developer can find it via ledger_get_next_action and rework. BLOCKED should only be used for external blockers (missing APIs, pending decisions, etc.).
8. **Test-only WP references non-existent production method** — A WP whose \`active_pipeline_stages\` excludes "implementation" can now only be composed of self-fixing stages (e.g., \`["documentation"]\`, \`["release-engineering", "documentation"]\`) — a chain containing "qa", "security-audit", or "code-review" without "implementation" is rejected at creation (fail-route coverage, see Optional Parameters below). For a valid non-implementation WP, verify that all methods/functions referenced in the WP's scope already exist in production code. If they don't, the WP needs the "implementation" stage — otherwise the Developer will silently expand scope by adding production code inside a non-implementation WP.

## Workflow Order

1. PM creates work packages (ledger_create_work_package), optionally specifying a custom \`active_pipeline_stages\` to compose the pipeline (defaults to \`["implementation","qa","code-review","documentation"]\`)
2. Developer claims WP and starts pipeline in one call (\`ledger_begin_work\` type="implementation", agent_role="Developer"), completes pipeline (ledger_complete_pipeline). Note: starting a pipeline auto-updates assigned_to on the WP.
3. QA starts pipeline (type="qa"), completes pipeline
3a. *(Optional — only if WP's active_pipeline_stages includes "security-audit")* Security Auditor starts pipeline (type="security-audit"), completes pipeline
4. Reviewer starts pipeline (type="code-review"), completes pipeline
4a. *(Optional — only if WP's active_pipeline_stages includes "release-engineering")* Release Engineer starts pipeline (type="release-engineering"), completes pipeline
5. Documentation starts pipeline (type="documentation"), completes pipeline — if status=PASS and all acceptance criteria are met, the WP is automatically transitioned to COMPLETE (auto-finalize, no separate ledger_update_work_package_status call needed)

**Note:** The terminal agent (owner of the last active stage) triggers auto-finalize on PASS. For non-standard compositions (e.g., \`["implementation","qa","code-review"]\`), the Reviewer is the terminal agent who auto-finalizes the WP to COMPLETE.

**Important:** Every ledger_complete_pipeline response includes a "--- NEXT STEP ---" guidance block telling you exactly what to do next. Follow it.

## Rework After Pipeline FAIL

When a QA or code-review pipeline completes with FAIL:
- The agent who ran the failing pipeline should leave the WP as IN_PROGRESS (do NOT set to BLOCKED)
- Call ledger_get_handoff_status to confirm handoff
- The Developer will automatically see a REWORK action via ledger_get_next_action
- The Developer re-implements, then the pipeline chain continues from QA again
- Verifier stages (QA, Security Auditor, Reviewer) always have an active Developer stage upstream, enforced at creation — so a FAIL from any of them always has somewhere to route

## Handoff Block Format

Every agent must end their response with the handoff block returned by ledger_get_handoff_status. The block uses three fields:

\`\`\`
CURRENT AGENT: <current_agent>
NEXT AGENT: <next_agent>
STATUS: <status>
\`\`\`

- **current_agent**: The agent that just finished working (you)
- **next_agent**: The agent that should pick up work next (derived from status)
- **status**: The workflow status (e.g., READY_FOR_QA, IN_PROGRESS, COMPLETE)

All three fields are returned by ledger_get_handoff_status — copy them verbatim.

## Action Tool max_results

- **ledger_get_next_action** (singular, default): Returns the first actionable WP for your role. Best for simple projects or when you process one WP at a time.
- **ledger_get_next_action with max_results > 1**: Returns up to N actionable WPs as an array under the "actions" key. Best for projects with many independent WPs.

## Storage Architecture

All ledger files are stored **centrally** at \`{mcp-server}/storage/ledger/{slug}/\` — not inside the plan folder.
- Plan folders remain purely human-readable markdown (no \`.ledger/\` subdirectory).
- The storage root can be overridden at server startup with \`--ledger-dir <path>\`.

### Files per project
- **\`project-ledger.json\`** — root index (WP summaries, counters, status)
- **\`WP-###.json\`** — individual work package detail files
- **\`.meta.json\`** — per-project metadata created automatically on \`ledger_initialize_project\`; contains: \`slug\`, \`plan_path\`, \`status\`, \`date_created\`, \`last_updated\`, optional \`title\`. Used by \`ledger_list_projects\` for cross-project discovery.
- **\`.lock\`** — file lock (managed automatically; do not edit)
`,

  // --- Project Lifecycle ---

  ledger_get_project_status: `
# ledger_get_project_status

Read the project overview from the root index.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature"
}
\`\`\`

## Returns
The full root index including work package summaries, counters, and project status.
`,

  ledger_detect_project: `
# ledger_detect_project

Identifies the active project by cross-referencing \`cwd_path\` against all project roots stored
in the centralized ledger (across all configured stores in multi-store mode). Returns the unique
project whose codebase contains the given path.

Most tools auto-detect the active project from \`cwd_path\` directly — a separate
\`ledger_detect_project\` call is normally unnecessary. It remains available for standalone
project detection (e.g., to resolve \`project_path\` once and reuse it across several calls).

## Required Parameters
- **cwd_path** (string): Absolute path to the directory the agent is currently working from (e.g.
  the workspace root). Must be a **directory** path, not a file path. This tool does not accept
  \`project_path\` — resolving \`project_path\` is this tool's own purpose.

## Response Shape (FOUND)
\`\`\`json
{
  "plan_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "slug": "2026-02-16-feature",
  "title": "Feature Name",
  "status": "IN_PROGRESS"
}
\`\`\`

## Error Cases
- **NOT_FOUND** — no known project root is an ancestor of \`cwd_path\`. Ensure the project has
  been initialized with \`ledger_initialize_project\` and that \`cwd_path\` is inside its codebase.
- **AMBIGUOUS** — more than one project root within the **same** store is an ancestor of
  \`cwd_path\`. The error lists all matching \`plan_path\` candidates. Pass an explicit
  \`project_path\` to disambiguate.
- **MULTI_STORE_AMBIGUOUS** — \`cwd_path\` matches projects in **different stores**. The error
  lists candidates as \`[store_id: X] slug-a, [store_id: Y] slug-b\`. Pass an explicit
  \`project_path\` to the tool that needs disambiguation.

## Example
\`\`\`json
{
  "cwd_path": "/Users/name/projects/my-repo"
}
\`\`\`
`,

  ledger_initialize_project: `
# ledger_initialize_project

Create a new project ledger. Call this once at project start.

This also creates a \`.meta.json\` entry in the centralized ledger so the project
is immediately discoverable via \`ledger_list_projects\`.

The \`plan_file\` document is automatically archived into the ledger storage directory
at initialization, making it retrievable via the GUI plan endpoint. If the file does
not yet exist, it is silently skipped and reported in \`archive_skipped\`.

## Required Parameters
- **project_path** (string): Absolute path to the plan directory
- **plan_file** (string): Relative path to the plan file from project_path

## Optional Parameters

**\`project_summary\`** (string, min 1 char after trimming) — A curated 2–3 sentence plain-text summary of the
project. Displayed on the GUI project detail page instead of the auto-extracted plan synopsis.
Omitting it leaves the field absent (backward-compatible). Whitespace-only input is trimmed
before validation, so a string with no non-whitespace character is rejected.

**\`title\`** (string, min 1 char after trimming, max 200 chars) — A human-readable display title for the project
(e.g. \`"API: Split GetTenants"\` or \`"Cross-Platform Agent Plugin - Phase 3B"\`). Shown in the
GUI project list and detail pages. When omitted, the GUI falls back to a title-cased version of
the slug. Whitespace-only input is trimmed before validation, so a string with no non-whitespace
character is rejected.

## Response Fields
- All root index fields (plan_file, date_created, status, work_packages, etc.)
- **archived_documents** (string[]): Files successfully copied to the ledger storage directory
- **archive_skipped** (string[], optional): Files that could not be archived (source not found)

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "plan_file": "${PLAN_ARCHIVE_FILENAME}"
}
\`\`\`
`,

  // --- Work Packages ---

  ledger_get_work_package: `
# ledger_get_work_package

Read the full detail for a specific work package.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): Work package ID (format: WP-001, WP-002, etc.)

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001"
}
\`\`\`
`,

  ledger_list_work_packages: `
# ledger_list_work_packages

List work packages with optional filters.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}

## Optional Parameters
- **status** (string): Filter by status — "READY", "IN_PROGRESS", "COMPLETE", or "BLOCKED"
- **assigned_to** (string): Filter by assigned agent name

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "status": "IN_PROGRESS"
}
\`\`\`
`,

  ledger_create_work_package: `
# ledger_create_work_package

Create a new work package. WP ID is auto-generated.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **assigned_to** (string): Agent name (e.g., "Developer")
- **dependencies** (array): Array of WP IDs this depends on. Use [] for no dependencies.
- **acceptance_criteria** (array): Array of criteria strings — **must contain at least one entry** (empty array is rejected)
- **description** (string): Full specification body for this work package (scope, deliverables, rationale, etc.)
- **title** (string): Human-readable title for the work package

## Optional Parameters
- **active_pipeline_stages** (array of strings): Ordered subset of pipeline stages for this WP. Omit to use the default 4-stage chain: ["implementation", "qa", "code-review", "documentation"]. Each entry must be a valid pipeline type. The array must be a subsequence (gaps allowed) of the canonical ordering and cannot be empty, contain duplicates, or be out of order. Additionally, every stage's FAIL target must own an active stage at or before it — a chain containing "qa", "security-audit", or "code-review" without "implementation" is rejected at creation (fail-route coverage). A soft warning is emitted if "implementation" is included without "qa", or if only a single stage is specified.

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "assigned_to": "Developer",
  "dependencies": [],
  "acceptance_criteria": ["All tests pass", "No lint errors"],
  "description": "Implement feature X as described in the plan."
}
\`\`\`

## Example: custom stages (security-audit added, release-engineering skipped)
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "assigned_to": "Developer",
  "dependencies": [],
  "acceptance_criteria": ["OWASP checks pass"],
  "description": "Security-focused implementation of feature Y.",
  "active_pipeline_stages": ["implementation", "qa", "security-audit", "code-review", "documentation"]
}
\`\`\`
`,

  // --- Pipelines ---

  ledger_begin_work: `
# ledger_begin_work

Claim a READY work package and start its pipeline in a single atomic call. Replaces the two-step \`ledger_claim_work_package\` + \`ledger_start_pipeline\` sequence.

If the WP is already IN_PROGRESS and assigned to you (idempotent re-entry), the claim phase is skipped and only the pipeline is started. The response includes a \`claimed: boolean\` field indicating whether the claim step ran.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): WP ID (format: WP-001)
- **type** (string): Pipeline type — "implementation", "qa", "code-review", "documentation", "security-audit", or "release-engineering"
- **agent_role** (string): Your agent role (e.g., "Developer", "QA") — used for both the claim and pipeline ownership guards

## Guards Preserved
- CLAIMABLE_ROLES — rejects roles not permitted to claim WPs
- Assignment guard — WP must be assigned to your role (or already IN_PROGRESS and assigned to you)
- Dependency completeness — all dependencies must be COMPLETE before claiming
- Duplicate pipeline rejection — no two IN_PROGRESS pipelines of the same type
- Pipeline ordering — determined per-WP by active_pipeline_stages (defaults to implementation → qa → code-review → documentation for standard WPs)
- Rework circuit breaker — rejects if per-type rework count is at maximum; a start whose rework increment reaches the maximum is refused but records the limit (counter and claim persisted, no pipeline appended)
- Agent role validation — pipeline type must match the expected owner role

## Response
Same shape as \`ledger_start_pipeline\` plus a \`claimed: boolean\` field.

## Example: Claim and start implementation
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "type": "implementation",
  "agent_role": "Developer"
}
\`\`\`

## Example: Start next pipeline (WP already IN_PROGRESS)
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "type": "qa",
  "agent_role": "QA"
}
\`\`\`
`,

  ledger_claim_work_package: `
# ledger_claim_work_package

Claim a READY work package → transitions to IN_PROGRESS.

## Assignment Guard
If the work package is already assigned to a different agent, the claim will be **rejected** unless you pass \`override: true\`. This prevents agents from silently re-assigning work packages outside their remit.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): WP ID (format: WP-001)
- **agent** (string): ⚠️ REQUIRED — Your agent name (e.g., "Developer", "QA")

## Optional Parameters
- **override** (boolean): Set to \`true\` to claim a WP assigned to a different agent. Only the **Project Manager** and the **current assignee** may use \`override: true\`. Omit or set \`false\` otherwise.

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "agent": "Developer"
}
\`\`\`

## Example: Override assignment
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-007",
  "agent": "Developer",
  "override": true
}
\`\`\`
`,

  ledger_update_work_package_status: `
# ledger_update_work_package_status

Update a work package's status.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): WP ID (format: WP-001)
- **status** (string): New status — "READY", "IN_PROGRESS", "COMPLETE", or "BLOCKED"
- **agent** (string): ⚠️ REQUIRED — Your agent name (e.g., "Developer", "Documentation")

## Optional Parameters
- **blocked_by** (object): Required ONLY when setting status to "BLOCKED"

## Rules
- Only the Documentation agent can set status to "COMPLETE"
- Only the Project Manager can set status to "CANCELLED"
- Legal transitions: READY→IN_PROGRESS, READY→BLOCKED, READY→CANCELLED, IN_PROGRESS→COMPLETE, IN_PROGRESS→BLOCKED, IN_PROGRESS→CANCELLED, BLOCKED→IN_PROGRESS, BLOCKED→READY, BLOCKED→CANCELLED, COMPLETE→IN_PROGRESS
- CANCELLED is a terminal status — no outward transitions from CANCELLED are permitted
- CANCELLED WPs satisfy dependency requirements (treated like COMPLETE for dependency checks)

## Example: Mark COMPLETE (Documentation agent only)
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "status": "COMPLETE",
  "agent": "Documentation"
}
\`\`\`

## Example: Mark BLOCKED
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "status": "BLOCKED",
  "agent": "Developer",
  "blocked_by": {
    "type": "technical",
    "description": "Missing API endpoint"
  }
}
\`\`\`
`,

  ledger_update_pipeline_stages: `
# ledger_update_pipeline_stages

PM-only: replaces a work package's **complete** \`active_pipeline_stages\` list — not an add/remove
delta. Use this to correct a mis-transcribed stage list (e.g. a WP created with \`["qa", "code-review"]\`
that should have included \`"implementation"\`) without having to recreate the work package.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): WP ID (format: WP-001)
- **agent_role** (string): Must be "Project Manager"
- **stages** (array of strings): The full replacement list — a non-empty subsequence of the canonical
  ordering \`implementation → qa → security-audit → code-review → release-engineering → documentation\`
- **reason** (string): Mandatory reason for the change (audit trail)

## Guards (evaluated in this order)
1. **PM-only** — any other \`agent_role\` is rejected before any disk access.
2. **Structural validation** — \`stages\` is re-validated with the same rules as WP creation: non-empty,
   every entry a known pipeline type, no duplicates, canonical order, and fail-route coverage (every
   active stage's FAIL target must own a stage at or before it). Rejected before the WP is even read,
   so this guard applies regardless of the WP's status.
3. **CANCELLED** — a CANCELLED WP's stage list can never be revised.
4. **COMPLETE** — a COMPLETE WP must be reopened first via \`ledger_update_work_package_status\`
   (\`status: "IN_PROGRESS"\`, \`agent: "Project Manager"\`), then retried. This guard fires even when the
   requested list only removes an already-passed stage, so you will see the reopen message rather than
   a removal error.
5. **No running pipeline** — rejected (naming the running pipeline type) while any pipeline on the WP
   is IN_PROGRESS. Complete it or use \`ledger_cancel_pipeline\` first.
6. **No removal of an executed stage** — a stage may only be removed if it has never produced a
   pipeline record, or every record of that type was \`auto_cancelled\`. Removing a stage with a real
   pipeline history is rejected, since the GUI's stage chips derive from this list and a removed
   executed stage's pipelines would otherwise become invisible while remaining on disk.
7. **assigned_to clean-up** — if a removed stage was never run and is currently owned (via
   \`PIPELINE_AGENT_MAP\`) by the WP's \`assigned_to\`, that field (and the matching root-index summary
   field) is nulled in the same write — otherwise the WP would be invisibly stranded from every role's
   \`ledger_get_next_action\` view.

Adding a stage carries none of guards 6–7's restrictions — it is always safe.

## Recovery Sequence (reopen → restage)
1. \`ledger_update_work_package_status\` (COMPLETE → IN_PROGRESS, \`agent: "Project Manager"\`)
2. \`ledger_update_pipeline_stages\` with the corrected \`stages\` list
3. \`ledger_get_next_action\` for the role that owns the newly added stage (e.g. Security Auditor) to
   pick up the work the original stage list omitted

## Rework-Limit Caveat
This tool never touches \`rework_counts\` — a counter already at the limit for a pipeline type is left
exactly as it was. If the response's \`next_step\` names a counter at or above the limit, pair this call
with \`ledger_reset_rework_count\` before the affected stage can be started again.

## Response Shape
\`previous_stages\`, \`new_stages\` (both canonicalised), \`warnings\` (soft warnings from validation that
do not block the write, e.g. a single-stage chain), and \`next_step\` (always names
\`ledger_get_next_action\`; also names \`ledger_reset_rework_count\` when relevant).

## Example — add a missing security-audit stage after reopening
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "agent_role": "Project Manager",
  "stages": ["implementation", "qa", "security-audit", "code-review", "documentation"],
  "reason": "Original stage list was mis-transcribed from the plan and omitted security-audit."
}
\`\`\`
`,

  ledger_reset_rework_count: `
# ledger_reset_rework_count

PM-only: resets the rework counter for a specific pipeline type on a work package back to 0.
Use this to unblock a WP that has hit the rework circuit breaker
(\`rework_counts[pipeline_type] >= MAX_REWORK_COUNT\`), which otherwise refuses any further
start of that pipeline type.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): WP ID (format: WP-001)
- **pipeline_type** (string): Which pipeline type's rework counter to reset — "implementation",
  "qa", "security-audit", "code-review", "release-engineering", or "documentation"
- **agent_role** (string): Must be "Project Manager" (PM-only tool)
- **reason** (string): Mandatory, non-empty reason for the reset (audit trail)

## Guards (evaluated in this order)
1. **PM-only** — \`agent_role\` must be exactly \`"Project Manager"\`; any other value is rejected
   before any disk I/O.
2. **Project resolution** — \`cwd_path\`/\`project_path\` must resolve to a known project.
3. **No-op guard** — if \`rework_counts[pipeline_type]\` is already \`0\` or absent, the call is a
   no-op and returns a message without writing anything to disk.
4. **Reset + audit** — the counter is zeroed and an audit comment (\`type: "rework_reset"\`,
   \`priority: "high"\`) is appended to \`root.project_comments\` naming the previous value and
   the supplied \`reason\`.

## Response Shape
On reset: \`{ message, work_package_id, pipeline_type, previous_value, reason }\`.
On no-op: \`{ message: "No-op: rework count is already 0 or absent. No changes written.", work_package_id, pipeline_type }\`.

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "pipeline_type": "qa",
  "agent_role": "Project Manager",
  "reason": "QA bounced this WP three times for the same flaky test; resetting after fixing the test."
}
\`\`\`
`,

  ledger_reopen_cancelled_wp: `
# ledger_reopen_cancelled_wp

PM-only administrative override: reopens an incorrectly CANCELLED work package back to READY
(or BLOCKED if its dependencies are unsatisfied). Mirrors \`ledger_reset_rework_count\`'s pattern —
a targeted escape hatch with a mandatory audit trail — but for a terminal status instead of a
counter.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): ID of the CANCELLED work package to reopen
- **agent_role** (string): Must be "Project Manager" (PM-only tool)
- **reason** (string): Mandatory, non-empty reason for reopening (audit trail)

## Guards (evaluated in this order)
1. **PM-only** — \`agent_role\` must be exactly \`"Project Manager"\`; rejected before any disk I/O.
2. **Project resolution** — \`cwd_path\`/\`project_path\` must resolve to a known project.
3. **Precondition — must be CANCELLED** — the target WP must currently be in \`CANCELLED\` status.
   A non-CANCELLED WP is rejected (naming its current status) without modifying any state; this
   check runs atomically inside the write lock, so there is no time-of-check/time-of-use gap.
4. **Dependency-aware recovery status** — inside the same atomic write, \`canStartWorkPackage\`
   determines the recovery status: \`READY\` if all dependencies are \`COMPLETE\`, otherwise
   \`BLOCKED\` with a \`dependency\`-type \`blocked_by\` naming the unmet dependency.

## Atomic Side Effects
In the same write as the status transition: \`status_changed_at\` is stamped, \`assigned_to\` is
cleared to \`null\`, \`rework_counts\` is deleted, the root-index summary entry is synced
(\`status\`, \`assigned_to\`), \`root.pending_work_packages\` is incremented by 1, and
\`synthesis_generated\` is cleared via \`clearSynthesisState()\`. An audit comment
(\`type: "reopen_cancelled"\`, \`priority: "high"\`) records the reason. After the write,
downstream READY/IN_PROGRESS dependents that relied on this WP's CANCELLED (terminal) status are
cascade-reblocked.

## Response Shape
\`{ message, work_package_id, final_status: "READY" | "BLOCKED", reason }\`.

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-007",
  "agent_role": "Project Manager",
  "reason": "WP was cancelled by mistake during a bulk cleanup; the scope is still needed."
}
\`\`\`
`,

  ledger_update_acceptance_criteria: `
# ledger_update_acceptance_criteria

PM-only: remove or modify acceptance criteria text on a work package. Use this to correct a
mis-transcribed or outdated criterion without recreating the work package.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): WP ID (format: WP-001)
- **agent_role** (string): Must be "Project Manager" (PM-only tool)
- **operations** (array, min 1): Each entry is one of:
  - \`{ "action": "remove", "criterion": "<exact text>" }\`
  - \`{ "action": "modify_text", "old_criterion": "<exact text>", "new_criterion": "<non-empty text>" }\`

## Guards (evaluated in this order)
1. **PM-only** — \`agent_role\` must be exactly \`"Project Manager"\`; rejected before any disk I/O.
2. **Project resolution** — \`cwd_path\`/\`project_path\` must resolve to a known project.
3. **CANCELLED guard** — rejects any update targeting a \`CANCELLED\` work package.
4. **Per-operation application** — operations are applied sequentially on a cloned criteria array:
   \`remove\` deletes the first criterion whose text exactly matches \`criterion\`; \`modify_text\`
   replaces the first match for \`old_criterion\` with \`new_criterion\`, preserving the existing
   \`met\` value (only the text changes, never the evaluation state). Either op throws if its exact
   text is not found, and \`modify_text\` also rejects an empty/whitespace \`new_criterion\`.
5. **At-least-one-criterion guard** — rejects the entire batch if applying every operation would
   leave zero criteria; the cloned array is only committed once all operations succeed.

## Response Shape
\`{ message, applied_operations: string[] }\` — each entry describes one applied operation
(\`'removed: "<text>"'\` or \`'modified: "<old>" → "<new>"'\`).

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "agent_role": "Project Manager",
  "operations": [
    { "action": "modify_text", "old_criterion": "All test pass", "new_criterion": "All tests pass" }
  ]
}
\`\`\`
`,

  ledger_start_pipeline: `
# ledger_start_pipeline

Start a new pipeline for a work package. The WP must be IN_PROGRESS.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): WP ID (format: WP-001)
- **type** (string): Pipeline type — "implementation", "qa", "code-review", "documentation", "security-audit", or "release-engineering"

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "type": "implementation"
}
\`\`\`

## Prerequisites
- WP must be IN_PROGRESS (use ledger_claim_work_package first if READY)
- No duplicate in-progress pipeline of the same type allowed
- **Pipeline ordering is enforced per-WP:** each stage must be preceded by a PASS on the immediately preceding active stage in the WP's active_pipeline_stages list. The default 4-stage order is implementation → qa → code-review → documentation, but WPs may define custom subsets or include security-audit and release-engineering.
- Starting a pipeline **automatically updates** the work package's \`assigned_to\` field to the responsible agent (Developer, QA, Security Auditor, Reviewer, Release Engineer, Documentation).
- **Rework circuit breaker:** a start whose rework increment reaches the maximum rework count for that pipeline type is refused with an error, but the refusal records the limit: the per-type counter is persisted at the maximum and no pipeline is appended. Later recommendation checks then report the rework limit (review path for the Project Manager). Further starts at or above the maximum are refused without writing anything.
`,

  ledger_complete_pipeline: `
# ledger_complete_pipeline

Complete the most recent IN_PROGRESS pipeline of the specified type.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): WP ID (format: WP-001)
- **type** (string): Pipeline type to complete
- **status** (string): "PASS" or "FAIL"
- **summary** (array): Array of summary strings

## Optional Parameters
- **acceptance_criteria_updates** (array): Mark acceptance criteria as met. Each item: { "criterion": "...", "met": true }. If the criterion text matches an existing entry, its \`met\` flag is updated. If the text is **not found**, a new criterion entry is appended to the WP's acceptance criteria list — matching stays exact-text (no normalization), but the append is not silent: the response gains \`appended_criteria: [...]\` listing every unmatched text, a response note recommends copying criterion text verbatim from \`ledger_get_work_package\` next time, and (for non-PM callers) a low-priority \`"warning"\` project comment names the WP and quotes each appended text.
- **artifacts** (object): { files_modified, commit_hash, pull_request }. Whether an absent or empty \`files_modified\` triggers a soft warning on a non-PM PASS depends on the pipeline type's declaration policy: \`qa\` and \`security-audit\` are exempt (never checked); \`implementation\` requires a non-empty array (both absent and \`[]\` warn); \`code-review\`, \`release-engineering\`, and \`documentation\` require the field to be present but accept an explicit \`[]\` as "ran this stage, changed nothing" (only an absent field warns).
- **metrics** (object): { test_coverage, tests_passed, tests_failed, security_issues }
- **comments** (array): Observations from the pipeline
- **handoff_notes** (array of strings): Notes for the next agent. Creates a structured handoff note entry on the WP addressed to the next agent in the pipeline chain.

## Auto-Finalize (Terminal Pipeline Stage)

When \`status: "PASS"\` and the agent is the owner of the **last active stage** in the WP's pipeline (e.g., Documentation in the default 4-stage pipeline, or Reviewer in a verification-only \`["implementation", "qa", "code-review"]\` WP), the server automatically checks whether all acceptance criteria are met **after** applying \`acceptance_criteria_updates\`:
- **All criteria met** — WP is transitioned to \`COMPLETE\` within the same lock scope. Response includes \`auto_finalized: true\`.
- **Criteria unmet** — WP stays \`IN_PROGRESS\`. Response includes \`auto_finalize_blocked: true\` and \`unmet_criteria: [...]\` listing the unmet criterion names.
- **FAIL result or non-terminal-stage agent** — auto-finalize does not fire; WP status is unchanged.

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "type": "implementation",
  "status": "PASS",
  "summary": ["Implemented feature X", "Added unit tests"],
  "acceptance_criteria_updates": [
    { "criterion": "All tests pass", "met": true }
  ],
  "handoff_notes": ["Pay attention to the auth module", "Edge case: empty input"]
}
\`\`\`
`,

  ledger_cancel_pipeline: `
# ledger_cancel_pipeline

Cancel the most recent IN_PROGRESS pipeline of the specified type by setting it to FAIL.
Use this to clean up stale or abandoned pipelines, typically after a RESUME_OR_CANCEL action from ledger_get_next_action.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): WP ID (format: WP-001)
- **type** (string): Pipeline type — "implementation", "qa", "code-review", "documentation", "security-audit", or "release-engineering"
- **reason** (string): Human-readable reason for the cancellation

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "type": "implementation",
  "reason": "Pipeline was stale from a prior session; restarting fresh"
}
\`\`\`
`,

  ledger_update_pipeline_progress: `
# ledger_update_pipeline_progress

Update the summary array of the most recent IN_PROGRESS pipeline without completing it.
Use this for long-running pipelines where you want to record incremental progress checkpoints.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): WP ID (format: WP-001)
- **type** (string): Pipeline type — "implementation", "qa", "code-review", "documentation", "security-audit", or "release-engineering"
- **summary** (array of strings): Progress notes to append to the pipeline summary

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "type": "implementation",
  "summary": ["Completed schema changes", "Running tests now"]
}
\`\`\`
`,

  // --- Observations ---

  ledger_add_observation: `
# ledger_add_observation

Add an observation/comment to the most recent pipeline of the specified type.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **work_package_id** (string): WP ID (format: WP-001)
- **pipeline_type** (string): Pipeline type to add the observation to
- **type** (string): Category — "code-smell", "refactor", "improvement", "debt", "convention"
- **priority** (string): "low", "medium", or "high"
- **note** (string): Description of the observation
- **loc** (string, optional): File path, module, or component the observation concerns

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "work_package_id": "WP-001",
  "pipeline_type": "code-review",
  "type": "code-smell",
  "priority": "medium",
  "note": "Function exceeds 50 lines, consider splitting",
  "loc": "src/utils/parser.ts"
}
\`\`\`
`,

  ledger_add_project_comment: `
# ledger_add_project_comment

Add a project-level comment (not tied to a specific pipeline).

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **type** (string): Comment type — "incident", "note", or "decision"
- **priority** (string): "low", "medium", or "high"
- **agent** (string): ⚠️ REQUIRED — Your agent name
- **note** (string): Description

## Optional Parameters
- **context** (object): REQUIRED when type is "incident". Must include: os, tool, resolved

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "type": "note",
  "priority": "low",
  "agent": "Developer",
  "note": "Considered alternative approach but chose current one for simplicity"
}
\`\`\`
`,

  // --- AX Feedback ---

  ledger_add_ax_feedback: `
# ledger_add_ax_feedback

Record this session's AX (agent experience) feedback as ONE report. Make one call per session, not one per entry. AX feedback is stored per repository.

## Required Parameters
- **agent** (string): Your agent name (the persona's ax_agent value), 1-100 chars
- **entries** (array): Friction entries, 0-3. An empty array (\`entries: []\`) records "No friction encountered" — the no-friction convention; still call the tool so the session is counted

Each entry:
- **category** (string, required): "tooling", "context", "instructions", "handoff", "codebase" or "other"
- **severity** (string, required): "low", "medium" or "high"
- **evidence** (string, required): What happened, 1-2000 chars
- **improvement** (string, optional): Suggested improvement, 1-2000 chars
- **loc** (string, optional): Tool, command, document or file where the friction happened, 1-300 chars

## Optional Parameters
- **agent_version** (string): Persona version, 1-50 chars
${AX_REPO_PARAMS}

## Response
\`{ report_id, entry_ids, recorded_at, entry_count, total_reports }\`

## Example
\`\`\`json
{
  "cwd_path": "/path/to/repo",
  "agent": "Developer",
  "agent_version": "1.2.0",
  "entries": [
    {
      "category": "tooling",
      "severity": "medium",
      "evidence": "ledger_begin_work returned a stale pipeline error on re-entry.",
      "improvement": "Include the pipeline id in the error.",
      "loc": "ledger_begin_work"
    }
  ]
}
\`\`\`

No friction:
\`\`\`json
{ "cwd_path": "/path/to/repo", "agent": "Developer", "entries": [] }
\`\`\`
`,

  ledger_list_ax_feedback: `
# ledger_list_ax_feedback

List AX feedback reports (or a flat list of entries) with aggregates. AX feedback is repository-local: it has no global scope. The "scope" parameter only narrows within the resolved repository.

## Required Parameters
${AX_REPO_PARAMS}

## Optional Parameters
- **scope** (string): "repository" (default) lists the whole repository; "project" lists only reports stamped with the resolved project and requires a resolvable project (project_path, or a cwd_path inside a ledger project)
- **status** (string): Entry status filter — "open", "resolved", "dismissed" or "all" (default)
- **view** (string): "reports" (default) returns nested reports; "entries" returns a flat \`entries\` array, each entry carrying report_id, agent, agent_version, project and recorded_at
- **category**, **severity**, **agent**, **entry_ids**, **resolved_by** (arrays): entry/report filters. Any-of within one filter, all filters must match; reports left with no entries are dropped
- **limit** (number), **offset** (number): page reports (reports view) or entries (entries view). Aggregates are computed before paging

## Response
\`{ repository, scope, status_filter, view, total_reports, reports_without_friction, total_entries, by_category, by_severity, by_status, by_agent, returned, next_offset, sink, sink_error?, reports | entries }\`

Every entry carries \`duplicate_count\`, \`duplicate_ids\` and \`distinct_agents\` (>= 1), counted over the whole store before any filter: status "open" still counts dismissed duplicates, scope "project" still counts duplicates from other projects. \`next_offset\` is null on the last page. \`sink\` is null without cwd_path; with an absolute cwd_path it is a read-only \`{ root, pending, set_aside }\` probe of the AX sink directly under that directory (pass the repository root; a subdirectory is echoed in \`root\`). An unusable cwd_path sets \`sink_error\` and the call still succeeds.

Category values: tooling, context, instructions, handoff, codebase, other. Severity values: low, medium, high. Status values: open, resolved, dismissed.

## Example
\`\`\`json
{
  "cwd_path": "/path/to/repo",
  "scope": "repository",
  "status": "open"
}
\`\`\`

Flat open entries of one category, second page:
\`\`\`json
{
  "cwd_path": "/path/to/repo",
  "status": "open",
  "view": "entries",
  "category": ["tooling"],
  "limit": 20,
  "offset": 20
}
\`\`\`
`,

  ledger_update_ax_feedback: `
# ledger_update_ax_feedback

Change the status of AX feedback entries by id, in one batch. Entry content is not editable.

## Required Parameters
- **entry_ids** (string[]): Entry ids (UUIDs), 1-50
- **status** (string): "open", "resolved" or "dismissed"
${AX_REPO_PARAMS}

## Optional Parameters
- **resolution** (string): Note on the plan or change that closed the entry, 1-1000 chars. Only with status "resolved" or "dismissed"
- **resolved_by** (string): Plan name (slug, no path; max 200 chars) of the plan that closed the entry. Only with status "resolved" or "dismissed"; removed on reopen and when a re-close omits it. Filterable via ledger_list_ax_feedback
- **duplicate_of** (string): Id of the surviving entry the given entries duplicate. Only with status "dismissed". The survivor must exist and must not itself be a duplicate (one hop only); entries already pointing at a retired entry are re-pointed to the survivor

## Response
\`{ updated, not_found, duplicate_pointers_repointed }\` — unknown ids are returned in not_found.

## Example
\`\`\`json
{
  "cwd_path": "/path/to/repo",
  "entry_ids": ["6f1c2a4e-0b7d-4c1e-9a52-3d8e5f7a1b90"],
  "status": "resolved",
  "resolution": "Fixed in plan 2026-12-16-ax-feedback-ms01-persistence",
  "resolved_by": "2026-12-16-ax-feedback-ms01-persistence"
}
\`\`\`
`,

  ledger_delete_ax_feedback: `
# ledger_delete_ax_feedback

Delete AX feedback entries by id, in one batch. A report whose last entry is deleted is removed too.

## Required Parameters
- **entry_ids** (string[]): Entry ids (UUIDs), 1-50
${AX_REPO_PARAMS}

## Response
\`{ deleted, not_found, reports_removed, duplicate_pointers_cleared }\` — duplicate_pointers_cleared counts the \`duplicate_of\` pointers of other entries that referenced a deleted entry and were removed.

## Example
\`\`\`json
{
  "cwd_path": "/path/to/repo",
  "entry_ids": ["6f1c2a4e-0b7d-4c1e-9a52-3d8e5f7a1b90"]
}
\`\`\`
`,

  ledger_import_ax_feedback: `
# ledger_import_ax_feedback

Import the transient AX sink written by standalone agents (\`docs/agents/ax-feedback.jsonl\` under the repository root) into the repository's AX store. The sink path is fixed by the server; no path can be passed. The import is idempotent: lines already stored are not added again, so an interrupted run is recovered by running the tool again. Imported reports are open and carry no project.

## Required Parameters
- **cwd_path** (string): Repository root that holds the sink

## Optional Parameters
- **repository_name** (string): Explicit repository name (lowercase folder name). Takes precedence over the name derived from cwd_path

## Behaviour
The store is read first; an unreadable store file is an error and the sink stays untouched. The sink is renamed to \`docs/agents/ax-feedback.jsonl.importing\`, parsed leniently (bad lines are skipped and reported), appended in one write, and the set-aside is removed only after that write. A leftover set-aside from an interrupted run is resumed; if a fresh sink exists as well, \`sink.more_pending\` is true — run the tool again. A sink that is oversize, not a regular file or a symlink is refused. Unknown categories are imported as "other".

## Response
\`{ repository, sink: { state, lines_read, more_pending }, imported: { reports, entries, no_friction_reports, report_ids, entry_ids }, already_imported, skipped, skipped_total, normalized_categories, set_aside_removed, total_reports }\`

sink.state is "none" (no sink), "claimed" or "resumed". skipped lists at most 50 lines ({ line, reason, text }); skipped_total has the full count.

## Example
\`\`\`json
{ "cwd_path": "/path/to/repo" }
\`\`\`
`,

  // --- Workflow Coordination ---

  ledger_get_next_action: `
# ledger_get_next_action

Get the next recommended action for your agent role.

When called with no max_results (or max_results: 1), returns a single action object — the first
actionable WP for your role (early-return mode, backward-compatible).

When called with max_results > 1, returns up to that many actions as an array under the "actions"
key. Useful for projects with many independent WPs where you want to process several in parallel.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **agent_role** (string): Exactly one of: "Planner", "Project Manager", "Developer", "QA", "Security Auditor", "Reviewer", "Release Engineer", "Documentation", "Synthesis"

## Optional Parameters
- **max_results** (number, integer, positive): Maximum number of actionable WPs to return. Default: 1 (single-action mode). When > 1, response format changes to { "actions": [...], "total": N }.

## Example — single action (default)
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "agent_role": "Developer"
}
\`\`\`

## Example — batch mode
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "agent_role": "Developer",
  "max_results": 3
}
\`\`\`

## Batch Response Format
\`\`\`json
{
  "actions": [
    { "action": "IMPLEMENT", "work_package_id": "WP-001", "reason": "..." },
    { "action": "REWORK", "work_package_id": "WP-003", "reason": "..." }
  ],
  "total": 2
}
\`\`\`

## WAIT Response Format
When all work for your role is done, the response has the following shape.
The \`handoff_status\` key is automatically embedded so you do NOT need to call
\`ledger_get_handoff_status\` separately — use \`handoff_status\` from this response directly.
If \`auto_handoff\` is present, invoke the next agent immediately. Otherwise, print the
handoff block and end your turn.
\`\`\`json
{
  "action": "WAIT",
  "reason": "...",
  "handoff_status": {
    "current_agent": "Developer",
    "next_agent": "QA",
    "status": "READY_FOR_QA",
    "details": "All work packages have PASS implementation pipelines.",
    "auto_handoff": {
      "agent_name": "4 - QA v3.5.0",
      "prompt": "..."
    }
  }
}
\`\`\`
The \`auto_handoff\` key is only present when handoff eligibility conditions are met.
If \`handoff_status_error\` appears instead of \`handoff_status\`, fall back to calling
\`ledger_get_handoff_status\` manually.
`,

  ledger_get_handoff_status: `
# ledger_get_handoff_status

Check handoff status to determine if your work is done.

## Response Format
The response JSON includes:
- **current_agent**: The agent that just finished working (you)
- **next_agent**: The agent that should pick up next (derived from status; omitted for COMPLETE)
- **status**: Workflow status (READY_FOR_DEVELOPER, READY_FOR_QA, READY_FOR_REVIEW, READY_FOR_DOCUMENTATION, READY_FOR_SYNTHESIS, READY_FOR_PM, IN_PROGRESS, BLOCKED, COMPLETE)
- **details**: Human-readable description of the current state

Copy the current_agent, next_agent, and status into your handoff block:
\`\`\`
CURRENT AGENT: <current_agent>
NEXT AGENT: <next_agent>
STATUS: <status>
\`\`\`

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **current_agent** (string): Exactly one of: "Planner", "Project Manager", "Developer", "QA", "Reviewer", "Documentation", "Synthesis"

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "current_agent": "Documentation"
}
\`\`\`
`,

  // --- Project Registry ---

  ledger_list_projects: `
# ledger_list_projects

List all projects tracked in the centralized ledger.
Operates at the ledger-root level — no \`project_path\` required.

> **Note:** Archived projects are **excluded by default**. Use \`include_archived: true\` to include them,
> or filter directly with \`status: "ARCHIVED"\`. Agents should not work on archived projects —
> archive them only after synthesis is complete.

## Optional Parameters
- **status** (string): Filter by project status — "READY", "IN_PROGRESS", "COMPLETE", "BLOCKED", or "ARCHIVED"
- **include_archived** (boolean): When \`true\`, includes ARCHIVED projects in the results. Default: \`false\`.

## Examples
\`\`\`json
{}
\`\`\`
\`\`\`json
{ "status": "IN_PROGRESS" }
\`\`\`
\`\`\`json
{ "include_archived": true }
\`\`\`
\`\`\`json
{ "status": "ARCHIVED" }
\`\`\`

## Returns
Array of \`.meta.json\` objects, each containing:
- **slug**: Directory slug (e.g., \`2026-02-20-my-feature\`)
- **plan_path**: Original project_path used during initialization
- **status**: Current project status (synced from root index on every write)
- **date_created**: ISO timestamp of project creation
- **last_updated**: ISO timestamp of last ledger write
- **title**: Optional human-readable title

## Storage
Ledger files are at \`{mcp-server}/storage/ledger/{slug}/\` by default.
Override with \`--ledger-dir <path>\` at server startup.
`,

  // --- Synthesis ---

  ledger_complete_synthesis: `
# ledger_complete_synthesis

Sets \`synthesis_generated = true\` on the root index and transitions the project status to COMPLETE.

Call this after the Synthesis agent has finished generating its synthesis report. Subsequent calls to \`ledger_get_next_action(Synthesis)\` will return WAIT once this flag is set.

The synthesis document is automatically archived into the ledger storage directory on
completion. If the file does not exist, it is silently skipped and reported in
\`archive_skipped\`.

## Required Parameters
${CWD_PATH_PARAM}
${PROJECT_PATH_PARAM}
- **outcome_summary** (string, **minimum 10 characters**): A 2–3 sentence summary of what was accomplished, the approach taken, and any notable results or limitations. Must be at least 10 characters — values shorter than 10 characters are rejected with a Zod validation error. This value is persisted to both \`project-ledger.json\` (root index) and the \`.meta.json\` enrichment cache, and is echoed back in the success response.

## Optional Parameters
- **synthesis_file** (string, default: \`"${SYNTHESIS_ARCHIVE_FILENAME}"\`): Filename of the synthesis
  document relative to project_path. Defaults to \`${SYNTHESIS_ARCHIVE_FILENAME}\`; specify an alternative
  filename if your Synthesis agent writes to a different file.

## Response Fields
- **synthesis_generated** (boolean): Always \`true\`
- **outcome_summary** (string): Echoed back from the submitted value — confirms what was persisted
- **project_status** (string): New project status (\`COMPLETE\` if all WPs are done)
- **message** (string): Confirmation message
- **archived_documents** (string[]): Files successfully copied to the ledger storage directory
- **archive_skipped** (string[], optional): Files that could not be archived (source not found)
- **next_steps** (string[]): Guidance for the Synthesis agent

## When to Call
- All WPs must be COMPLETE before calling this tool
- The Synthesis agent calls this at the end of its report generation
- Only the Synthesis agent (or Project Manager) should call this tool

## Example
\`\`\`json
{
  "project_path": "f:\\\\project\\\\docs\\\\agents\\\\plans\\\\2026-02-16-feature",
  "agent_role": "Synthesis",
  "outcome_summary": "Implemented X feature using Y approach. All 42 tests pass with 94% coverage. One limitation: edge case Z was deferred to the next cycle.",
  "synthesis_file": "${SYNTHESIS_ARCHIVE_FILENAME}"
}
\`\`\`
`,

  // --- Knowledge Base ---

  ledger_add_insight: `
# ledger_add_insight

Add a reusable insight to the global or repository-scoped knowledge base.

## Required Parameters
- **scope** (string): \`"global"\` for cross-repository insights; \`"repository"\` for repository-scoped insights.
  When scope is \`"repository"\`, **repository_name is also required**.
- **title** (string): Short title for the insight.
- **content** (string): Full description of the insight.
- **category** (string): Category string (e.g., \`"architecture"\`, \`"testing"\`, \`"workflow"\`, \`"security"\`).
- **tags** (array): Array of tag strings for filtering and search.

## Optional Parameters
- **repository_name** (string): Name of the repository store. Required when scope is \`"repository"\`.
  Alphanumeric characters, hyphens, and underscores only (e.g., \`"my-repo"\`). The name \`"global"\` is reserved and cannot be used.
- **origin_plan** (string): Provenance metadata — the plan slug where this insight was first discovered or generated (e.g., \`"2026-05-29-knowledge-repository-scope"\`). Alphanumeric characters, hyphens, and underscores only. Optional; stored as-is for traceability.
- **source** (string): Source reference (e.g., WP ID, discussion link, or URL). Defaults to empty string.
- **confidence** (number): Confidence score as a decimal fraction between 0 and 1 (e.g. \`0.75\`) indicating reliability. Values outside this range are rejected. Defaults to 1. A string-encoded number (e.g. \`"0.75"\`) is also accepted and converted.

## Response
The created insight object, including the auto-assigned **id** (UUID v4 string).

## Examples
\`\`\`json
{
  "scope": "global",
  "title": "Always validate slugs at the schema boundary",
  "content": "Use SLUG_REGEX to reject path-traversal slugs before they reach the storage layer.",
  "category": "security",
  "tags": ["security", "validation", "schema"],
  "source": "WP-002",
  "confidence": 0.95
}
\`\`\`
\`\`\`json
{
  "scope": "repository",
  "repository_name": "hcp-editor",
  "title": "Insight IDs are UUID v4 strings",
  "content": "Insight IDs are globally unique UUID v4 strings — stable across stores, moves, and copies.",
  "category": "architecture",
  "tags": ["storage", "ids"],
  "source": "WP-003",
  "origin_plan": "2026-05-29-knowledge-repository-scope"
}
\`\`\`
`,

  ledger_search_insights: `
# ledger_search_insights

Search the knowledge base for insights matching a query string.

Applies a case-insensitive substring match against each insight's **title**, **content**, and **tags**.
Returns an empty array when no insights match.

## Required Parameters
- **query** (string): Search string — matched case-insensitively against title, content, and tags.

## Optional Parameters
- **scope** (string): Filter by scope: \`"global"\` or \`"repository"\`.
- **category** (string): Filter by category (exact match).
- **tags** (array): Filter results to those containing ALL specified tags.
- **repository_name** (string): Restrict search to a specific repository store.
- **limit** (number): Maximum number of results to return.

## Response
Array of matching insight objects.

## Example
\`\`\`json
{
  "query": "slug validation",
  "scope": "global",
  "category": "security",
  "limit": 10
}
\`\`\`
`,

  ledger_list_insights: `
# ledger_list_insights

List all insights in the knowledge base with optional filters and pagination.

All parameters are optional — calling with no parameters returns all insights across all stores.

## Optional Parameters
- **scope** (string): Filter by scope: \`"global"\` or \`"repository"\`.
- **category** (string): Filter by category (exact match).
- **tags** (array): Filter to insights matching ALL specified tags.
- **repository_name** (string): Restrict to a specific repository store.
- **limit** (number): Maximum number of results to return (for pagination).
- **offset** (number): Number of results to skip (for pagination). Defaults to 0.

## Response
Array of insight objects (filtered and paginated).

## Examples
\`\`\`json
{}
\`\`\`
\`\`\`json
{ "scope": "global", "category": "architecture", "limit": 20, "offset": 0 }
\`\`\`
\`\`\`json
{ "repository_name": "my-repo", "tags": ["security"], "limit": 5, "offset": 10 }
\`\`\`
`,

  ledger_update_insight: `
# ledger_update_insight

Update an existing insight by its UUID.

Accepts any combination of updatable fields — only the specified fields are changed.
The \`updated_at\` timestamp is set automatically.

Immutable fields (id, scope, repository_name, created_at) cannot be changed.

> **Tip:** UUIDs are globally unique and stable across stores and moves. Use \`scope\` and/or
> \`repository_name\` as optional guards to restrict which store is searched.

## Required Parameters
- **id** (string): UUID of the insight (as returned in the \`id\` field of a previous response).

## Optional Scope Parameters
- **scope** ("global" | "repository"): Restrict the search to stores of this scope.
  Use \`"global"\` to ensure only the global store is searched; use \`"repository"\` combined
  with \`repository_name\` to target a specific repository store exclusively.
- **repository_name** (string): Restrict the search to a specific repository store.
  Accepts only alphanumeric names with hyphens and underscores.

## Optional Update Parameters (at least one recommended)
- **title** (string): New title.
- **content** (string): New content.
- **category** (string): New category.
- **tags** (array): Replacement tags array.
- **source** (string): New source reference.
- **confidence** (number): New confidence score as a decimal fraction between 0 and 1 (e.g. \`0.9\`). Values outside this range are rejected. A string-encoded number (e.g. \`"0.9"\`) is also accepted and converted.
- **superseded_by** (string): UUID of the insight that supersedes this one.
  Use this to mark an insight as outdated when a newer insight replaces it.

## Response
The updated insight object with the new **updated_at** timestamp.

## Examples
\`\`\`json
{ "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890", "confidence": 0.8, "content": "Updated content after further testing." }
\`\`\`
\`\`\`json
{ "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890", "scope": "global", "confidence": 0.8 }
\`\`\`
\`\`\`json
{ "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890", "scope": "repository", "repository_name": "my-repo", "title": "Revised title" }
\`\`\`
\`\`\`json
{ "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890", "superseded_by": "b2c3d4e5-f6a7-8901-bcde-f12345678901" }
\`\`\`
Recalibrating confidence upward as new evidence accumulates:
\`\`\`json
{ "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890", "confidence": 0.9 }
\`\`\`
`,

  ledger_delete_insight: `
# ledger_delete_insight

Permanently delete an insight from the knowledge base by its UUID.

This is a hard-delete — the insight is removed from the store and cannot be recovered.
For non-destructive deprecation (marking an insight as outdated without removal), use
\`ledger_update_insight\` with \`confidence: 0\` and \`superseded_by\`.

> **Tip:** UUIDs are globally unique and stable across stores and moves. Use \`scope\` and/or
> \`repository_name\` as optional guards to restrict which store is searched.

## Required Parameters
- **id** (string): UUID of the insight (as returned in the \`id\` field of a previous response).

## Optional Scope Parameters
- **scope** ("global" | "repository"): Restrict the search to stores of this scope.
  Use \`"global"\` to ensure only the global store is searched; use \`"repository"\` combined
  with \`repository_name\` to target a specific repository store exclusively.
- **repository_name** (string): Restrict the search to a specific repository store.
  Accepts only alphanumeric names with hyphens and underscores.

## Response
A confirmation object with the deleted **id**, plus \`deleted: true\`.

## Examples
\`\`\`json
{ "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890" }
\`\`\`
\`\`\`json
{ "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890", "scope": "global" }
\`\`\`
\`\`\`json
{ "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890", "scope": "repository", "repository_name": "my-repo" }
\`\`\`
`,

  // --- Tasks ---

  ledger_add_task: `
# ledger_add_task

Add a task to the task list. Tasks are not tied to repositories: they live in a per-store task file and are merged into one collection.

## Required Parameters
- **text** (string): Task text. The first line is the title and must not be empty; up to 20000 characters.

## Optional Parameters
- **store_id** (string): Store to write to. Defaults to the default store. An unknown id returns an error listing the valid ids.
- **tags** (string[]): Up to 20 tags, normalised to lowercase alphanumerics and hyphens.
- **reference** (string | null): Ticket reference, e.g. \`"1234"\` or \`"ABC-1234"\`.
- **color** (string): One of: red, orange, amber, yellow, lime, green, teal, cyan, blue, indigo, violet, fuchsia, pink, brown, slate, gray. \`''\` (empty string) means no colour. Any other value is rejected.

## Response
The created task (pretty-printed JSON) including \`id\`, \`priority\` (highest existing priority + 1), \`color\`, \`store_id\`, \`store_label\`, \`ticket_label\` and \`ticket_url\`.

## Example
\`\`\`json
{ "text": "Fix the login redirect", "tags": ["bug"], "color": "red" }
\`\`\`
`,

  ledger_get_task: `
# ledger_get_task

Read a single task by UUID.

## Required Parameters
- **id** (string): UUID of the task.

## Response
The task (pretty-printed JSON), or an error when no readable store holds it.
`,

  ledger_list_tasks: `
# ledger_list_tasks

List tasks across all stores. All parameters are optional.

## Optional Parameters
- **store_id** (string): Restrict to one store. Defaults to all stores. An unknown id returns an error listing the valid ids.
- **status** ("open" | "completed" | "all"): Defaults to \`open\`.
- **tags** (string[]): Tasks carrying ALL of these tags (AND).
- **colors** (string[]): Colour filter with OR semantics. Entries are palette ids (red, orange, amber, yellow, lime, green, teal, cyan, blue, indigo, violet, fuchsia, pink, brown, slate, gray) and/or \`'none'\` to match tasks without a colour. Note: \`''\` means "no colour" when setting a colour on add/update, whereas \`'none'\` is the filter value.
- **reference** (string): Tasks with this ticket reference.
- **sort** ("priority" | "created" | "completed"): Defaults to \`priority\` (highest first).
- **limit**, **offset** (integer): Pagination; string-encoded integers are accepted.

## Response
\`{ total, offset, count, tasks }\`; \`store_errors\` is included when a store was skipped because its task file was unreadable.

> Bulk reordering of priorities is a GUI concern; there is no reorder tool. Use \`ledger_update_task\` to replace a single task's priority.
`,

  ledger_search_tasks: `
# ledger_search_tasks

Search tasks by text, ticket label and tags.

## Required Parameters
- **query** (string): Space-separated terms. OR semantics: a task matches when any term appears (case-insensitive substring) in its text, ticket label or tags; results are ranked by the number of matched terms, then by \`sort\`. An empty query behaves like a list.

## Optional Parameters
- **store_id** (string): Restrict to one store. Defaults to all stores. Unknown ids return an error listing the valid ids.
- **status** ("open" | "completed" | "all"): Defaults to \`open\`.
- **tags** (string[]), **reference** (string), **sort**, **limit**, **offset**: as for \`ledger_list_tasks\`.

Search has no colour filter; use \`ledger_list_tasks\` with \`colors\` for that.

## Response
\`{ total, offset, count, tasks }\`, plus \`store_errors\` when a store was skipped.
`,

  ledger_update_task: `
# ledger_update_task

Update a task by UUID. Only supplied fields change.

## Required Parameters
- **id** (string): UUID of the task.

## Optional Parameters
- **text** (string), **tags** (string[], replaces the full list), **reference** (string | null; null clears).
- **color** (string): A palette id (red, orange, amber, yellow, lime, green, teal, cyan, blue, indigo, violet, fuchsia, pink, brown, slate, gray), or \`''\` (empty string) to clear the colour. Other values are rejected. (\`'none'\` is a list filter value only.)
- **priority** (integer): Replaces the priority; higher sorts first.
- **completed** (boolean): \`true\` completes (sets \`completed_at\`); \`false\` reopens (clears \`completed_at\` and \`completion_source\`).
- **completion_source** (string | null, max 200 chars): What completed the task (e.g. a plan slug). Stored on completion, \`null\` clears it, and it is rejected on a task that stays open. Reopening clears it.

## Response
The updated task (pretty-printed JSON).

## Example
\`\`\`json
{ "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890", "completed": true, "completion_source": "2026-11-24-tasks-list" }
\`\`\`
`,

  ledger_delete_task: `
# ledger_delete_task

Permanently delete a task by UUID. This cannot be undone.

## Required Parameters
- **id** (string): UUID of the task.

## Response
\`{ "id": "...", "deleted": true }\`
`,

  // --- Repository Context ---

  ledger_get_repository_context: `
# ledger_get_repository_context

Returns a compact project timeline with curated outcome summaries, relevant knowledge-base insights,
and strategic vision for a repository. Gives the **Planner agent** access to prior project history
within the same repository so it can make context-aware planning decisions.

## When to Call

Call this at the start of a planning session to understand:
- What projects have been worked on in this repository and their outcomes
- The repository's declared strategic vision (if configured)
- Relevant global and repository-scoped knowledge-base insights

## Required Parameters (at least one of these must be provided)
- **cwd_path** (string): Absolute path to the workspace root directory. The server derives the
  repository name from this path using the same logic as project auto-detection. Use this when you
  know your workspace directory but haven't set an explicit repository name.
- **repository_name** (string): Explicit repository name to look up in the registry. When provided,
  \`cwd_path\` is not used for name derivation. Takes precedence over \`cwd_path\` if both are given.

## Optional Parameters
- **include_insights** (boolean, default: \`true\`): When \`true\`, the response includes a
  \`relevant_insights[]\` array populated from both the global and repository-scoped knowledge stores.
  Set to \`false\` to skip knowledge-store queries and return an empty array — useful when you only
  need the project timeline and want a smaller response.
- **max_projects** (integer, positive, default: \`5\`): Maximum number of projects to include in
  the \`projects[]\` array. Projects are sorted by \`date_created\` descending (most recent first),
  so this cap retains the most recent history. Increase this if you need deeper historical context.

## Response Shape
\`\`\`json
{
  "repository_name": "ai-insights",
  "repository_id": "repo-uuid-or-null",
  "repository_label": "AI Insights (human-readable label or null)",
  "total_projects": 12,
  "strategic_vision": {
    "summary": "Build an agentic ledger system...",
    "goals": ["Goal A", "Goal B"],
    "constraints": ["Constraint A"]
  },
  "projects": [
    {
      "slug": "2026-05-20-feature-x",
      "plan_path": "/path/to/plans/2026-05-20-feature-x",
      "status": "COMPLETE",
      "date_created": "2026-05-20T10:00:00Z",
      "last_updated": "2026-05-25T14:30:00Z",
      "title": "Feature X",
      "outcome_summary": "Implemented X using Y approach. All 35 tests pass.",
      "progress_pct": 100
    }
  ],
  "relevant_insights": [
    {
      "id": 1,
      "formatted_id": "KN-0001",
      "scope": "global",
      "title": "Always validate slugs at the schema boundary",
      "content": "...",
      "category": "security",
      "tags": ["security", "validation"]
    }
  ]
}
\`\`\`

### Response Field Details

| Field | Type | Description |
|-------|------|-------------|
| \`repository_name\` | string | Derived or supplied repository identifier |
| \`repository_id\` | string \| null | Registry UUID, or \`null\` if no registry entry found |
| \`repository_label\` | string \| null | Human-readable label from the registry, or \`null\` |
| \`total_projects\` | number | Total number of projects found across all matched folder names |
| \`strategic_vision\` | object \| null | Vision block from the registry entry, or \`null\` if not configured |
| \`projects[]\` | array | Up to \`max_projects\` most recent projects (see Project Entry fields below) |
| \`relevant_insights[]\` | array | Global + repository-scoped insights (empty array when \`include_insights: false\`) |

### Project Entry Fields

| Field | Type | Description |
|-------|------|-------------|
| \`slug\` | string | Directory slug (e.g., \`2026-05-20-feature-x\`) |
| \`plan_path\` | string | Original \`project_path\` used during initialization |
| \`status\` | string | Current project status: READY, IN_PROGRESS, COMPLETE, BLOCKED |
| \`date_created\` | string | ISO 8601 creation timestamp |
| \`last_updated\` | string | ISO 8601 last-updated timestamp |
| \`title\` | string? | Optional human-readable title (omitted when not set) |
| \`outcome_summary\` | string \| null | 2–3 sentence synthesis summary (set by the Synthesis agent via \`ledger_complete_synthesis\`); \`null\` when no synthesis has been generated |
| \`progress_pct\` | number? | Completion percentage 0–100 (omitted when not available) |

## Cross-Folder Aggregation

When the resolved repository name matches a declared registry entry that lists multiple
\`folder_names\`, the tool reads projects from **all** matching folder names and merges the results
into a single sorted list. This ensures projects stored across aliased repository directories
(e.g., the same repo renamed or reorganised) all appear in the timeline.

## Examples

### Auto-detect from workspace root
\`\`\`json
{
  "cwd_path": "/Users/name/projects/my-repo"
}
\`\`\`

### Explicit repository name
\`\`\`json
{
  "repository_name": "ai-insights"
}
\`\`\`

### Deeper history, no insights
\`\`\`json
{
  "repository_name": "ai-insights",
  "max_projects": 20,
  "include_insights": false
}
\`\`\`

## Usage Notes

- Either \`cwd_path\` or \`repository_name\` must be provided — the tool returns an error if both are omitted.
- \`outcome_summary\` values are written by the Synthesis agent using \`ledger_complete_synthesis\` (the \`outcome_summary\` parameter). Projects without a completed synthesis will have \`null\` here.
- The \`relevant_insights[]\` array combines both global insights (cross-repository principles) and repository-scoped insights (patterns specific to this codebase). Results are deduplicated by \`id\` — when the same insight appears in both stores, the global copy is kept and the duplicate is dropped.
- \`strategic_vision\` is \`null\` unless the repository has been registered and given a vision block via the repository registry (managed by the Project Manager or Planner).
`,

  // --- Standalone Import ---

  ledger_update_synthesis: `
# ledger_update_synthesis

Updates the outcome summary and archived \`synthesis.md\` for a COMPLETE project tracked by the
ledger, regardless of runner (\`standalone\`, \`claude-code\`, or \`orchestrator\`). Use this after
editing \`synthesis.md\` post-archival (e.g. marking deferred improvements as done) to propagate
the changes back into the ledger.

> **⚠ cwd_path semantics differ here:** Like \`ledger_import_standalone\`, both \`project_path\` and
> \`cwd_path\` point to the **plan folder itself** — not the workspace root.

## Required Parameters (one of)
${PROJECT_PATH_PARAM}
${CWD_PATH_PARAM}

## Optional Parameters

**\`outcome_summary\`** (string, minimum 10 characters after trimming) — A curated 2–3 sentence
plain-text summary of what was accomplished, the approach taken, and any notable results or
limitations. Stored verbatim as \`outcome_summary\` in the root index and \`.meta.json\`, and
echoed back in the response. When omitted, the server falls back to parsing the
\`Outcome Summary\` section of \`synthesis.md\`, and then to the summary already stored on the
project — a refresh never clears a summary it cannot replace, though a supplied or parsed value
always wins over the stored one. The 10-character floor matches
\`ledger_complete_synthesis\`, which writes the same stored field.

## Guards (evaluated in order)
1. **Path required** — rejects calls that supply neither \`project_path\` nor \`cwd_path\`.
2. **Plan folder naming** — the folder basename must match the \`{YYYY-MM-DD}-{name}\` convention.
3. **Project must exist** — the project must already be tracked in the ledger.
4. **Status must be COMPLETE** — only finalized projects can have their synthesis updated.
5. **Staleness guard** — the project must have been imported within the last 90 days.
6. **\`synthesis.md\` must exist** — the file must be present in the plan folder.

## Response (on success)
\`\`\`json
{
  "slug": "2026-06-30-my-feature",
  "outcome_summary": "Updated outcome summary...",
  "archived_files": ["synthesis.md"],
  "project_storage_path": "/absolute/path/to/storage/repo/2026-06-30-my-feature"
}
\`\`\`

\`outcome_summary\` resolves in this order: the \`outcome_summary\` argument, then the
\`Outcome Summary\` section of the re-read \`synthesis.md\` (falling back to the first
\`Implementation Summary\` bullet), then the summary already stored on the project. It is
\`null\` only when the project had none to begin with.

## Examples
\`\`\`json
{ "project_path": "/path/to/docs/agents/plans/2026-06-30-my-feature" }
\`\`\`
`,

  ledger_import_standalone: `
# ledger_import_standalone

Imports a completed standalone developer plan execution into the project ledger. Use this after
a developer session that used the Standalone Developer persona to produce \`plan.md\` and
\`synthesis.md\` — it creates a COMPLETE project record with the outcome archived, without
running through the full multi-agent pipeline.

> **⚠ cwd_path semantics differ here:** Unlike all other tools where \`cwd_path\` is your
> workspace root and the server auto-detects the active project, in \`ledger_import_standalone\`
> \`cwd_path\` (or \`project_path\`) is the **plan folder itself** — the directory that contains
> \`plan.md\` and \`synthesis.md\`. Pass the full absolute path to the plan folder directly.

## Required Parameters (one of)
${PROJECT_PATH_PARAM}
${CWD_PATH_PARAM}

Both \`project_path\` and \`cwd_path\` point to the **plan folder** here, not the workspace root.
If both are provided, \`project_path\` takes precedence.

## Optional Parameters

**\`outcome_summary\`** (string, minimum 10 characters after trimming) — A curated 2–3 sentence
plain-text summary of what was accomplished, the approach taken, and any notable results or
limitations. Stored verbatim as \`outcome_summary\` in the root index and \`.meta.json\`, and
echoed back in the response. When omitted, the server falls back to parsing the
\`Outcome Summary\` section of \`synthesis.md\`. The 10-character floor matches
\`ledger_complete_synthesis\`, which writes the same stored field.

**\`project_summary\`** (string, min 1 char after trimming) — A curated 2–3 sentence plain-text summary of the
project. When provided, stored as \`project_summary\` in the root index and \`.meta.json\`, and
displayed in the GUI synopsis panel. Read the plan's \`## Summary\` section and craft a concise
summary before calling this tool. Omitting it leaves the field absent (backward-compatible).
Whitespace-only input is trimmed before validation, so a string with no non-whitespace character
is rejected.

**\`title\`** (string, min 1 char after trimming, max 200 chars) — A human-readable display title for the project
(e.g. \`"API: Split GetTenants"\` or \`"Cross-Platform Agent Plugin - Phase 3B"\`). Shown in the
GUI project list and detail pages. When omitted, the GUI falls back to a title-cased version of
the slug. Whitespace-only input is trimmed before validation, so a string with no non-whitespace
character is rejected.

## Validation (evaluated in order)
1. At least one of \`project_path\` or \`cwd_path\` must be provided.
2. The folder basename must match the \`{YYYY-MM-DD}-{name}\` convention (e.g. \`2026-06-30-my-feature\`).
3. \`plan.md\` must exist inside the folder.
4. \`synthesis.md\` must exist inside the folder.
5. No project with the derived slug may already exist in the ledger.

## Response (on success)
\`\`\`json
{
  "slug": "2026-06-30-my-feature",
  "outcome_summary": "Implemented X using Y approach...",
  "archived_files": ["plan.md", "synthesis.md"],
  "project_storage_path": "/absolute/path/to/storage/repo/2026-06-30-my-feature"
}
\`\`\`
\`outcome_summary\` is the value passed in the \`outcome_summary\` parameter, stored verbatim.
When the parameter is omitted, it is parsed from the \`Outcome Summary\` section of
\`synthesis.md\` (written as either \`##\` or \`###\`), falling back to the first bullet of an
\`Implementation Summary\` section, and is \`null\` when neither section is found.

## Examples
\`\`\`json
{ "project_path": "/path/to/docs/agents/plans/2026-06-30-my-feature" }
\`\`\`
\`\`\`json
{ "cwd_path": "/path/to/docs/agents/plans/2026-06-30-my-feature" }
\`\`\`
`,

  // --- Health Check ---

  ledger_ping: `
# ledger_ping

Lightweight health check — verify MCP server reachability and detect stale instances.

## Parameters
None.

## Response Fields
- **status** — Always \`"ok"\` when the server responds.
- **server_version** — The version of the running MCP server process.
- **stale** — \`false\` when the running version matches the on-disk \`package.json\` version; \`true\` when a newer build is available but the process has not been restarted; \`null\` when the staleness check itself failed (see \`stale_detail\`).
- **uptime_seconds** — Integer seconds since the server process started.
- **stale_detail** — Present only when \`stale\` is \`true\` or \`null\`. Human-readable explanation.

## When to Use
Use \`ledger_ping\` instead of \`ledger_help\` for all preflight connectivity checks. It returns ~50 tokens vs ~2,000 tokens for \`ledger_help\`.

## Action on Result
- \`stale: false\` — Server is fresh. Proceed.
- \`stale: true\` — **Stop immediately.** Ask the user to restart the MCP server, then re-run preflight.
- \`stale: null\` — Version check inconclusive. Treat as fresh and proceed with caution.
- Tool call fails — Server is unreachable. Stop immediately.

## Example Response (fresh)
\`\`\`json
{ "status": "ok", "server_version": "1.14.0", "stale": false, "uptime_seconds": 142 }
\`\`\`

## Example Response (stale)
\`\`\`json
{
  "status": "ok",
  "server_version": "1.14.0",
  "stale": true,
  "uptime_seconds": 3601,
  "stale_detail": "Running v1.14.0 but dist was rebuilt as v1.14.1. Restart the MCP server."
}
\`\`\`
`,

  ledger_help: `
# ledger_help

Get usage documentation, examples, and required parameters for all ledger tools. START HERE if you are unsure how to use the ledger tools.

## Optional Parameters
- **tool_name** (string): Specific tool name to get help for (e.g., "ledger_update_work_package_status"). Omit to get the full overview with all tools listed.

## Notes
Use \`ledger_ping\` instead for all preflight connectivity checks — it returns ~50 tokens vs ~2,000 tokens for the full \`ledger_help\` overview.

## Example: Full overview
\`\`\`json
{}
\`\`\`

## Example: Help for a specific tool
\`\`\`json
{ "tool_name": "ledger_update_work_package_status" }
\`\`\`
`,

  ledger_generate_error_code: `
# ledger_generate_error_code

Allocates a new error-code base number through the user's configured error-code provider (set up in the GUI's Error Codes tab — this tool never lets an agent choose or configure a provider). Never throws for a provider, network, or configuration failure: every one of those falls back to a temporary code instead, so the agent always gets a usable base back.

## Optional Parameters
- **cwd_path** (string): Your current workspace root, or a repository path. Passed through to repository resolution. Matters whenever the active provider scopes by repository (e.g. the built-in \`file\` provider's "Per repository" scope) — omitting it then forces a global sequence or a \`misconfigured\` fallback, depending on the provider's settings. Omit only when no repository context applies.
- **context** (string): Free text describing what the code is for (e.g. a class or namespace name). Logged alongside a temporary code and passed to the active provider; purely descriptive, never required.
- **temporary** (boolean): \`true\` skips the provider entirely and issues a temporary code directly (\`fallback_reason: "requested"\`). Use when a placeholder is needed immediately regardless of provider state.

## Result Fields (ErrorCodeResult)
- **code** (string): The allocated (or temporary) base number, as a string of digits.
- **temporary** (boolean): \`true\` when \`code\` is a placeholder rather than a real provider-issued base.
- **provider** (string | null): The provider id that produced \`code\`, or \`null\` for a temporary code issued before any provider was consulted.
- **fallback_reason** (string): Present only when \`temporary\` is \`true\`. One of:
  - \`throttled\` — the provider asked to back off; the core already retried once before falling back.
  - \`misconfigured\` — the active provider is not installed, or its stored settings are invalid. Fix the configuration in the GUI's Error Codes tab, then replace the temporary code.
  - \`unavailable\` — the provider's backend could not be reached (network/DNS/5xx/timeout).
  - \`rejected\` — the provider's backend explicitly refused the request.
  - \`invalid_response\` — the provider responded, but not in a shape the core accepts (e.g. a non-positive value).
  - \`failed\` — anything else, including an uncaught throw from the provider. For the built-in \`file\` provider this includes a counter file that exists but is corrupt or unreadable: the sequence is never restarted, the \`detail\` names the file, and it must be repaired or removed before real codes are issued again.
  - \`requested\` — the caller passed \`temporary: true\`; no provider was consulted.
- **detail** (string, optional): Free-text explanation, already redacted of any configured secret. Absent when \`fallback_reason\` alone says enough.
- **waited_ms** (number, optional): Present only when a \`throttled\` retry actually occurred — milliseconds waited for that single backoff.
- **warning** (string, optional): A non-fatal problem to report to the user — for example that the temporary-code log was corrupt and has been recovered (a copy of the damaged file was kept and numbering continued above every code still visible in it). The \`code\` is valid either way.
- **repository** (object | null): The repository resolved for \`cwd_path\` (\`root_path\`, \`folder_name\`, \`package_name\`), or \`null\` when none resolved.
- **first_component_code** (string): \`code\` with \`"01"\` appended — the first component code ready to use immediately.
- **message** / **instruction** (string): Human-readable summary and the concrete next step (e.g. add a \`TEMPORARY ERROR CODE\` marker and call \`ledger_list_temporary_error_codes\` later).

## The Code Format
A real, provider-issued \`code\` is whatever digit string the active provider returns — its shape depends on the provider (the built-in \`file\` provider issues a plain incrementing integer, for example). A **temporary** code is always the configured \`temporary_prefix\` (\`"777"\` by default; 1–6 digits, never starting with 0) followed by six zero-padded digits counting up from \`1\` — e.g. \`777000001\`, \`777000002\`. \`{prefix}000000\` (e.g. \`777000000\`) is reserved as the "MCP unavailable" placeholder used elsewhere in the workflow and is therefore never issued by this tool.

## Component-Code Convention
Treat \`code\` as a *base*: append a two-digit, zero-padded component number in the order components are introduced — \`{base}01\`, \`{base}02\`, and so on. \`first_component_code\` already gives you \`{base}01\` so the very first call site never has to compute it by hand.

## Action on a Temporary Code
1. Add a \`TEMPORARY ERROR CODE\` marker at the call site and report it (per \`instruction\`).
2. If \`fallback_reason\` is \`misconfigured\`, also flag that the GUI's Error Codes tab needs attention — the provider itself is not working, not just this one call.
3. Call \`ledger_list_temporary_error_codes\` later to find and replace it with a real base once the provider is working again.

## Example Response (success)
\`\`\`json
{
  "code": "42",
  "temporary": false,
  "provider": "file",
  "repository": { "root_path": "/repo", "folder_name": "repo", "package_name": "my-package" },
  "first_component_code": "4201",
  "message": "Allocated error-code base 42.",
  "instruction": "Use this as the base for the new class/module's component codes, e.g. {base}01, {base}02, in the order they are introduced."
}
\`\`\`

## Example Response (fallback)
\`\`\`json
{
  "code": "777000001",
  "temporary": true,
  "provider": "file",
  "fallback_reason": "misconfigured",
  "detail": "settings invalid: counter_file",
  "repository": null,
  "first_component_code": "77700000101",
  "message": "Issued temporary error-code base 777000001 (misconfigured): settings invalid: counter_file",
  "instruction": "Add a TEMPORARY ERROR CODE marker at the call site and report it, then check the GUI's Error Codes tab once the configuration is fixed, and call ledger_list_temporary_error_codes to replace this code with a real base later."
}
\`\`\`
`,

  ledger_list_temporary_error_codes: `
# ledger_list_temporary_error_codes

Lists every temporary error code logged by \`ledger_generate_error_code\`'s fallback path, so an agent (or the user, via the GUI's Error Codes tab) can find and replace placeholder codes once the configured provider is working again.

## Optional Parameters
- **filter** (string): When supplied, only entries whose \`context\` or \`repository\` contains this substring (case-sensitive) are returned. Omit to list every logged entry.

## Response Fields
- **entries** (array): Each entry has:
  - **code** (string): The issued temporary code (\`{prefix}\` + six zero-padded digits, e.g. \`777000001\`).
  - **issued_at** (string): ISO timestamp.
  - **provider** (string | null): The provider id in effect at issuance, or \`null\` for a directly requested temporary code.
  - **fallback_reason** (string | null): Same vocabulary as \`ledger_generate_error_code\`'s \`fallback_reason\` (\`throttled\`, \`misconfigured\`, \`unavailable\`, \`rejected\`, \`invalid_response\`, \`failed\`, \`requested\`).
  - **detail** (string | null): Redacted free-text detail, or \`null\`.
  - **repository** (string | null): The resolved repository's folder name at issuance, or \`null\`.
  - **context** (string | null): The caller-supplied \`context\`, or \`null\`.
- **warning** (string, optional): Present only when the log file is corrupt. \`entries\` then holds only the recoverable entries; the log is repaired (after a copy of the damaged file is kept) the next time a temporary code is issued.

## Example Response
\`\`\`json
{
  "entries": [
    {
      "code": "777000001",
      "issued_at": "2026-11-19T10:00:00.000Z",
      "provider": "file",
      "fallback_reason": "misconfigured",
      "detail": "settings invalid: counter_file",
      "repository": null,
      "context": "ErrorCodeService"
    }
  ]
}
\`\`\`
`,
};

