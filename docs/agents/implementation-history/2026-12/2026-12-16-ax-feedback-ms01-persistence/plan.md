# Plan — AX Feedback MS01: Persistence

## Plan Audit Cycles
- Audits: 1 (Sonnet 5.5 ×1) — Plan Auditor v1.15.0
- Architectural Reviews: 1 (Sonnet 5.5 ×1) — Plan Architect Reviewer v2.7.0

## Prior Project Context

The repository's long-term vision is "Personas First": personas improve iteratively from working experience, and the headless orchestrator workflow must be operationally reliable. Persisted AX feedback is the raw material for that iteration, and the orchestrator is exactly where a chat-only AX block disappears: every stage runs as a node whose final message nobody reads.

This is the first of five milestones (see Milestones), and the second session of a wider rework of the shared AX Feedback partial. Session 1 (personas v3.42.0, released with v2.18.0) added the automation-gap look-back and the category and severity definitions. MS04 extends AX to Release Engineer, Git Committer, QA, Security Auditor, Reviewer, ledger Documentation and Workspace Architect, as the official AX launch; this milestone shapes the tools and the partial so those personas adopt AX with one YAML line and one include.

Insights that shaped the design:
- `1edaeeab-a4bd-441e-9f7d-3bcbf525e893` — persistent entries are scoped to a stable repository identifier, with the session slug kept only as provenance; this is why the AX store is keyed by repository and each report carries a `project` stamp.
- `f389f9ce-86cc-4b4e-ac83-eb131fbdc29d` — stateless storage helpers are plain-function modules; applied to the AX store.
- `6c64f6bc-144b-4225-a535-39472a314b20` — strict input schema, permissive storage schema.
- `271fefef-6868-4efc-bc7c-d96c23b69c1d` — a contested `withLock()` costs ~350–850 ms, so one call records a whole session and the mutation tools take batches.
- `b56c71cb-87e1-4d4f-b13c-14e0248645ea` — fixed-value parameters as `z.enum`, values repeated in `.describe()`.
- `660d8039-d438-4402-b7e4-dd9578a6d576` — partial includes at column 0.
- `ccc4b889-597a-4b0a-b912-d04c12bcf635` — keep intentional tool strictness and fix agent usage through persona guidance.
- `e832d2f4-7ace-4126-80c3-7f5be5ff62bd` — build-time validations live in `scripts/lib/`, with fixture tests.
- `53454e24-4329-4946-ab9f-3b94cd682f17` — regenerate `.context/` after editing any project-manifest file.

## Milestones

| Milestone | Plan | Delivers |
|-----------|------|----------|
| MS01 | `ax-feedback-ms01-persistence` (this plan) | Repository-level AX store in the ledger with add, list, update and delete tools; the transient standalone sink; the reworked AX partial; the Synthesis AX section; the build check |
| MS02 | `ax-feedback-ms02-ax-curator` | A new AX Curator persona: imports and deduplicates the sink into the ledger store, then resets the sink; maintains entries (resolve, dismiss, delete) |
| MS03 | `ax-feedback-ms03-remediation-mode` | A thin AX Remediation mode for the Planner: plans fixes for curated open entries and emits a reconciliation table the AX Curator executes |
| MS04 | `ax-feedback-ms04-ax-adoption` | The official AX launch: AX for the personas that do not carry it yet (Release Engineer, Git Committer, QA, Security Auditor, Reviewer, ledger Documentation, Workspace Architect) and user-facing documentation |
| MS05 | `ax-feedback-ms05-gui` | AX in the MCP server GUI: browse and maintain a repository's entries |

## Summary

The `## AX Feedback` block every AX-carrying agent emits lives only in its final chat response, so it is lost whenever the agent runs as a sub-agent, under the orchestrator, or the conversation ends. This milestone persists it. The ledger holds the canonical record: a repository-level store (`{store}/.ax-feedback/{repoName}.json`) that survives project renames and deletions, written and read through four new MCP tools (`ledger_add_ax_feedback`, `ledger_list_ax_feedback`, `ledger_update_ax_feedback`, `ledger_delete_ax_feedback`). Entries carry ids and a lifecycle status (`open`, `resolved`, `dismissed`); reports carry a `project` stamp so the ledger Synthesis agent can summarise exactly its own workflow's AX in a new `### AX Feedback` section of `synthesis.md`. Ledger personas record through the add tool. Standalone personas, which are deliberately not ledger-aware, append flat JSON lines to one transient, gitignored, repository-wide sink, `docs/agents/ax-feedback.jsonl`, specified in a new reference document; a later milestone's AX Curator moves those lines into the ledger. The shared partial branches on a new `ax_ledger` flag, attributes entries through a new `ax_agent` field, keeps the chat block as the visible report, and gains a rule for how a dispatching agent handles its sub-agents' AX blocks. A new persona build check keeps the flag, the field, the include and the tool grant in step, so later personas can adopt AX without touching the tools or the partial. Recording is always optional and never blocks work: no run has to produce an entry, and a failed record is reported on a `Recorded:` line instead of failing the handoff.

## Architectural Context

**MCP server.** Tools are one module per file under `mcp-server/src/tools/`, each exporting `register(server)` and an `_internal` object for tests, listed in the frozen `TOOL_MODULES` array of `mcp-server/src/tools/registry.ts`. `mcp-server/src/tools/observations.ts` is the module pattern (`project_path?` / `cwd_path?`, errors returned as `isError` text). Every tool needs a `TOOL_HELP` entry in `mcp-server/src/tools/help-content.ts` and a row in its overview table; `tests/tools/registry.test.ts`, `help-content-coverage.test.ts` and `schema-integrity.test.ts` derive their expectations from those registries.

Repository-keyed state lives in store-root dot-directories, not in project directories. `mcp-server/src/storage/task-store.ts` keeps `{storePath}/.tasks/tasks.json` with its own lock scope, and `mcp-server/src/storage/knowledge-store.ts` keeps `{ledgerRoot}/.knowledge/{repoName}-insights.json`, routed to a store through `getStoreRouter().resolveStoreForRepo(repoName)` (`mcp-server/src/tools/knowledge.ts` L60–L80). `LedgerStore.listAllProjectDirs()` skips dot-prefixed entries, so such directories are invisible to project enumeration, and project deletion (`mcp-server/gui/api.ts` L854) removes only the project directory. The task store's `TaskFileInvalidError` sets the fallback contract for canonical, user-synced state: an unreadable file is reported and left untouched, never reset. Repository names come from `deriveRepoName()` in `mcp-server/src/utils/ledger-root.ts`; `mcp-server/src/tools/repository-context.ts` (L84–L96) derives one from `cwd_path` through a synthetic plan path.

**Personas.** `personas/shared/partials/ax-feedback.md` is a parameter-free shared partial included once by ten personas (ledger `3-developer`, `9-synthesis`; standalone `developer`, `web-gui-specialist`, `dependency-curator`, `unit-test-auditor`, `documentation-curator`, `comms-curator`, `readme-curator`, `changelog-curator`); each points a workflow step at it. Partials take YAML values as `{{variables}}` and branch with `{{#if flag}}…{{else}}…{{/if}}` (`personas/docs/agents/project-manifest/api-surface.md` → Template Syntax). The insight partials are the precedent for a parameterised shared partial with a per-persona agent name, and `scripts/lib/insight-validation.js`, wired into the `checks` list of `scripts/build-personas.js`, is the precedent for validating those fields at build time. Ledger personas reach the whole MCP server (`central_pm/*`, `mcp__central_pm`); `mcp_tools` only drives the rendered tools table.

**Reference documents.** `docs/references/insights-sidecar-reference.md` (v1.3) is the format-spec precedent for a flat, string-only JSONL sink. It and every `insights.jsonl` consumer stay untouched by this milestone. `docs/references/gitignore-template.txt` is the ignore template for consuming repositories; the repository's own `.gitignore` carries the same transient-file rules. `personas/standalone/src/content/git-committer.md` L251 already leaves an untracked file that belongs to no group out of every commit.

**Orchestrator.** `orchestrator/src/mcp_client.py` loads every tool the server advertises, with no allowlist, so the new tools reach Deep Agents nodes without a code change.

## Approach / Architecture

### 1. Ledger store: repository-level, in a store-root dot-directory

AX lives in `{storePath}/.ax-feedback/{repoName}.json`, where `storePath` is resolved like the knowledge store (multi-store router when initialised, else `resolveLedgerRoot()`), and `repoName` is the derived repository folder name:

```json
{
  "version": 1,
  "last_updated": "2026-12-11T10:00:00Z",
  "reports": [
    {
      "id": "6f1c…",
      "agent": "Developer",
      "agent_version": "3.22.0",
      "project": "2026-12-11-ax-feedback-ms01-persistence",
      "recorded_at": "2026-12-11T10:00:00Z",
      "entries": [
        {
          "id": "a2d9…",
          "category": "tooling",
          "severity": "medium",
          "evidence": "Ran ledger_get_work_package and ledger_list_work_packages four times to find which WP owned a file.",
          "improvement": "A tool that takes a file path and returns the WPs whose files_modified list it.",
          "loc": "ledger_get_work_package",
          "status": "open"
        }
      ]
    }
  ]
}
```

- **Repository-level, project as provenance.** AX is repository-specific, and its consumers (the Curator importing from the sink, a remediation plan reading open entries) work across projects. The `project` slug is a stamp, not a routing key (insight `1edaeeab-…`). Entries therefore survive project renames and deletions. There is no global scope and no cross-repository query.
- **No WP ids.** Entries are attributed by `agent`, `agent_version` and `loc`; AX is largely unrelated to individual work packages.
- **Unit of record: a session report.** One call per agent session carries 0–3 entries (`AX_MAX_ENTRIES_PER_REPORT = 3`, the partial's own cap). An empty `entries` array records "No friction encountered.", so a session that looked and found nothing differs from one that never reported. Recording is optional: a missing file, a missing report and an empty log are all normal and never warn.
- **Entry lifecycle.** Each entry has a stable `id` and a `status` (`open`, `resolved`, `dismissed`) with an optional `resolution` note and a `resolved_at` stamp. Resolving keeps the history (it shows whether a persona fix removed a friction); deleting is for noise and duplicates.
- **No project files are touched.** The store never reads or writes `project-ledger.json`, `.meta.json` or a WP file, so recording AX leaves every project byte-for-byte unchanged, including a COMPLETE one, and works for a repository with no ledger project at all. `STORAGE_VERSION` stays at 2.
- **Invalid-file policy (task-store contract).** The store is canonical, long-lived and user-synced, so an unparsable or schema-invalid file is reported and never overwritten: reads and writes fail with an error naming the path, and the bytes stay as found. The user repairs the file.
- **Lock scope:** `withLock({storePath}/.ax-feedback)`, the directory's own scope, so AX writes never contend with project writes.
- **Dual schema.** Strict input schemas (category `z.enum(AX_CATEGORIES)`, severity `CommentPriority`, status `z.enum(AX_STATUSES)`, length bounds) and a permissive storage schema (category and status stored as strings; unknown values pass through on read), per the Dual-Schema Pattern in `constraints-storage.md`.

### 2. Tool set

All four tools resolve the repository the same way: `repository_name` (explicit) wins over `project_path`, which wins over `cwd_path` (a workspace root). A name that cannot be derived (`deriveRepoName` returns `unknown`) is rejected. In multi-store mode a repository that no store owns is rejected with the same `StoreNotRegisteredError` the knowledge tools use.

**`ledger_add_ax_feedback`** — records one session report.

| Parameter | Type | Rules |
|---|---|---|
| `project_path` / `cwd_path` / `repository_name` | string, optional | Repository resolution as above; at least one required |
| `agent` | string | Required; trimmed, 1–100 chars. The persona's `ax_agent` value (the ledger role for ledger personas). |
| `agent_version` | string, optional | Trimmed, 1–50 chars. Rendered into the partial from `{{version}}`, so the agent never types it. |
| `entries` | array, 0–3 | Required; `[]` means no friction. |
| `entries[].category` | enum | `tooling`, `context`, `instructions`, `handoff`, `codebase`, `other` (`AX_CATEGORIES`) |
| `entries[].severity` | enum | `low`, `medium`, `high` (reuses `CommentPriority` from `mcp-server/src/schema/enums.ts`) |
| `entries[].evidence` | string | Required; trimmed, 1–2000 chars |
| `entries[].improvement` | string, optional | Trimmed, 1–2000 chars |
| `entries[].loc` | string, optional | Trimmed, 1–300 chars — the tool, command, document or file where the friction happened |

The `project` stamp is the slug of `project_path`, or of the project that `cwd_path` detects (best effort: a missing or ambiguous detection records no stamp and never fails the call). Returns a compact acknowledgement, not the log: `{ "report_id", "entry_ids", "recorded_at", "entry_count", "total_reports" }`.

**`ledger_list_ax_feedback`** — reads reports with server-side aggregates, so consumers do semantic grouping instead of counting.

| Parameter | Type |
|---|---|
| `project_path` / `cwd_path` / `repository_name` | string, optional (repository resolution as above) |
| `scope` | `repository` (default) or `project` — `project` limits the view to reports stamped with the resolved project's slug and requires a resolvable project |
| `status` | `open`, `resolved`, `dismissed` or `all` (default) |

Response:

```json
{
  "repository": "ai-insights",
  "scope": "repository",
  "status_filter": "all",
  "total_reports": 0,
  "reports_without_friction": 0,
  "total_entries": 0,
  "by_category": { "tooling": 0, "context": 0, "instructions": 0, "handoff": 0, "codebase": 0, "other": 0 },
  "by_severity": { "low": 0, "medium": 0, "high": 0 },
  "by_status": { "open": 0, "resolved": 0, "dismissed": 0 },
  "by_agent": { "Developer": { "reports": 0, "entries": 0, "without_friction": 0 } },
  "reports": []
}
```

`by_category`, `by_severity` and `by_status` always carry their known keys, plus any unknown stored value; `reports` is in recording order. A status filter other than `all` keeps only entries with that status and the reports that still hold one; no-friction reports are counted and listed only under `all`. There is no `global` scope: AX is repository-local.

**`ledger_update_ax_feedback`** — changes the lifecycle status of entries by id.

| Parameter | Type | Rules |
|---|---|---|
| repository resolution | string, optional | As above |
| `entry_ids` | array of uuid strings | Required; 1–50 |
| `status` | enum | Required: `open`, `resolved`, `dismissed`. `resolved` / `dismissed` stamp `resolved_at`; `open` clears `resolution` and `resolved_at`. |
| `resolution` | string, optional | 1–1000 chars; accepted only together with `status` `resolved` or `dismissed` (the plan or change that closed the entry) |

The tool changes status only; entry content (category, severity, evidence, improvement, loc) is not editable in this milestone. Content edits have no consumer yet: the MS02 Curator, which finalizes with its deduplication design in hand, adds them if its curation edits text rather than merging through delete and re-add (see Out of Scope). Unknown ids are reported, not rejected: `{ "updated": [ids], "not_found": [ids] }`.

**`ledger_delete_ax_feedback`** — removes entries by id. `entry_ids` (1–50). A report whose last entry is deleted is removed with it (a friction session never turns into a no-friction session). Returns `{ "deleted": [ids], "not_found": [ids], "reports_removed": n }`.

No tool checks the caller's role. Ownership of the lifecycle tools is a persona convention: no persona is instructed to call update or delete in this milestone, and the AX Curator (MS02) will hold them, mirroring the knowledge custodians. The build check of step 11 keeps them out of every rendered persona until then; MS02 adds the exemption for the Curator when the Curator exists.

### 3. Surfacing the tools to agents

The tools reach agents through the personas, not through workflow routing: the AX partial names `ledger_add_ax_feedback` at the step where AX is written, the Synthesis section names `ledger_list_ax_feedback`, and both appear in the two ledger personas' rendered MCP tools tables (`mcp_tools`), in the `ledger_help` overview table, in per-tool `TOOL_HELP` entries and in the tool descriptions. No `--- NEXT STEP ---` string and no `get_next_action` payload changes, so the workflow specification and `shared/workflow-manifest.json` stay at v2.9.0. The AX store, like the task and knowledge stores, is documented in the MCP manifest (`constraints-storage.md`, `api-surface.md`, `data-flows.md`).

### 4. Standalone sink: one transient repository file

Standalone personas append one line per AX bullet, or one `category: none` line when there was no friction, to `docs/agents/ax-feedback.jsonl`, relative to the repository root (the workspace root the persona works in). The file and its directory are created when absent. It is local and transient by design: gitignored, never committed, carrying no plan identity, and meant to be emptied by the AX Curator (MS02) after import. Nothing else reads it. It is not part of any plan folder's archival set, and `insights.jsonl` is not involved.

The flat, string-only line schema maps one key to one ledger field, so import needs no renaming:

| Sink key | Required | Ledger field | Meaning |
|---|---|---|---|
| `agent` | yes | `agent` | `{{ax_agent}}` |
| `agent_version` | no | `agent_version` | `{{version}}` |
| `date` | yes | report `recorded_at` (date part) | `YYYY-MM-DD` of the session |
| `category` | yes | `category` | `tooling`, `context`, `instructions`, `handoff`, `codebase`, `other`, or `none` for a session without friction |
| `severity` | for friction lines | `severity` | `low`, `medium`, `high` |
| `evidence` | yes | `evidence` | the evidence sentence (`No friction encountered.` for `none`) |
| `improvement` | no | `improvement` | the suggested improvement |
| `loc` | no | `loc` | where the friction happened |

Example rendered line:

```jsonl
{"agent": "Changelog Curator", "agent_version": "2.9.0", "date": "2026-12-11", "category": "tooling", "severity": "medium", "loc": "scripts/check-version-sync.js", "evidence": "Ran check-version-sync.js and git describe three times to find the module's WIP version.", "improvement": "A script that takes a module name and prints its WIP changelog version and last release tag."}
```

The format is specified once in a new reference, `docs/references/ax-feedback-sink-reference.md`, which the partial and the MS02 Curator both consume. Writers append only and never rewrite the file; a failed append is reported on the `Recorded:` line and never blocks the handoff. Appends by several agents at once are not locked; a lost or malformed line is tolerated, since consumption is lenient and AX is advisory.

### 5. The partial: one partial, one flag, one name field

`personas/shared/partials/ax-feedback.md` keeps its existing review, categories, severity and chat format, and gains:

- **A "Recording the Report" subsection.** `{{#if ax_ledger}}`: call `ledger_add_ax_feedback` once, with `agent: "{{ax_agent}}"`, `agent_version: "{{version}}"`, the bullets as `entries` (`[]` for no friction), and the same `cwd_path` or `project_path` the persona uses for its other ledger calls. `{{else}}`: append the sink lines of section 4, with a complete rendered example line (no half-substituted placeholders). A sentence in both branches states that recording is optional: a session that finds nothing may record nothing, and an empty report is cheap.
- **A `Recorded:` line** at the end of the chat block: `Recorded: ledger report {report_id}`, `Recorded: docs/agents/ax-feedback.jsonl`, or `Not recorded: {reason}`. The block stays the visible report and now says whether a durable copy exists.
- **A sub-agent paragraph** (the relay rule, section 6).
- **A `#### Constraints` block** (imperative): record before emitting the block; one call (ledger) or one append per bullet (sink), at the AX step, never mid-task; a failed record never blocks the handoff and is reported on the `Recorded:` line; never record verdict-affecting findings as AX; never rewrite or truncate the sink file.

Per-persona configuration:

| Field | Where | Meaning |
|---|---|---|
| `ax_agent` | Every includer | The name written to `agent`. Must equal `role` for ledger personas and `insight_agent` where a persona has one. |
| `ax_ledger: true` | Ledger personas only | Selects the MCP branch. Requires `role` and a `ledger_add_ax_feedback` row in `mcp_tools`. |

A new build check, `scripts/lib/ax-validation.js`, enforces these couplings and checks the rendered output (step 11). Later adoption is then: include the partial, set `ax_agent` (plus `ax_ledger: true` and an `mcp_tools` row for ledger roles), and point a workflow step at it.

### 6. Sub-agent AX blocks — proposed relay rule (user decision)

**Proposal: pointer, not relay.** A sub-agent that carries the AX section records its own report before it returns, so its AX block in the hand-back is already persisted. A dispatching agent does not repeat sub-agent AX bullets, neither word for word nor summarised. Under its own AX block it adds one line per sub-agent whose block reported friction: `Sub-agent AX: {agent} — {n} entries, highest {severity}; {Recorded line as the sub-agent gave it}`. A sub-agent block whose last line reads `Not recorded` is the one exception: it is relayed word for word, because the hand-back is then its only copy. Sub-agents that reported no friction get no line.

Why: verbatim relay duplicates persisted data into every dispatcher's context and output (the Workspace Architect dispatches up to six AX includers once it adopts AX); a summary loses evidence while the full text already sits in the ledger or sink; dropping the blocks entirely would hide a failed record. The pointer keeps the user's view of "who hit friction" at one line per sub-agent and keeps the evidence where Synthesis and the Curator read it. The rule lives in the shared partial, so it reaches every includer that dispatches. This proposal is listed under Human Actions for confirmation before the run.

### 7. Synthesis section

`personas/ledger/src/content/9-synthesis.md` gains a third input (AX reports via `ledger_list_ax_feedback`, `scope: project`, `status: all`), a descriptive `## AX Feedback Summary` section, a `### AX Feedback` entry in the Output Format, and the AX read folded into the existing data-gathering step 4 ("Read All Work Packages"), so the reports are loaded with the other ledger inputs before step 5 analyses them and step 6 writes the report. The existing step numbers and their cross-references stay as they are. The section is always present in `synthesis.md`, and it holds:

- **Coverage line:** reports recorded for this project, from which agents, and how many recorded no friction.
- **By category:** each category with entries, highest severity first, entries attributed to their agent.
- **Recurring friction:** the same underlying friction reported by two or more agents or sessions, judged by meaning rather than wording, with the agents named — the strongest signal for persona or tooling work.
- **Automation suggestions:** every improvement that names a script, command or tool, consolidated, with its input and output kept.
- One line — "No AX feedback was recorded for this project." — when there are no reports.

Reports recorded after the synthesis is written, Synthesis's own included, stay in the ledger and are not part of the document. Standalone AX never reaches this section: it waits in the sink until the Curator imports it. Because the Knowledge Archiver reads `synthesis.md`, recurring tooling friction becomes a knowledge-base candidate with no change to the Archiver.

## Rationale

- **Repository-level store in a dot-directory.** AX is repository-specific and its consumers span projects; a per-project file would orphan entries when a project is renamed or deleted and would force remediation to walk every project. The store-root dot-directory is the established home for repository-keyed state (`.tasks/`, `.knowledge/`), is invisible to project enumeration, and needs no root-index change, migration or `last_updated` side effect.
- **Report per session with entry ids.** AX is a session-level review with up to three bullets; one call per session matches the partial and the lock-cost insight, and makes "looked and found nothing" recordable. Ids make single entries addressable for the lifecycle tools.
- **Lifecycle in the schema now.** `status`, `resolution` and the update and delete tools have a named consumer in MS02 (the Curator) and MS03 (remediation plans closing entries); the update and delete tools are usable by hand meanwhile. Adding the fields later would be additive, but the tools and the store share one module and one test set, so building them together costs less than splitting them. The update tool's content-edit branch (category, severity, evidence, improvement, loc on a single id) has no named consumer and carried most of the update tool's rules, so it is left to MS02, where the Curator's deduplication design decides whether entries are edited or merged through delete and re-add; adding optional parameters later is additive.
- **Report-and-stop on an invalid file.** The store is canonical and long-lived; resetting it on corruption would destroy the user's record. The task store already set this contract.
- **A separate transient sink instead of `insights.jsonl`.** AX stays parallel to insights: no insight consumer has to learn to exclude it, the Git Committer's fixed archival set is unchanged, and the file is not tied to a plan. One fixed repository path removes the plan-folder resolution ladder from the partial.
- **Ledger personas write directly.** Parallel orchestrator nodes appending to one file by read-modify-write could lose lines, and Synthesis needs its workflow's AX in the same run. Standalone personas, which are not ledger-aware, use the sink.
- **No workflow-spec change.** Nothing in routing, handoff or state reads AX; the spec governs workflow logic, and the parked v2.10.0 text makes an unnecessary version bump costly.
- **Explicit `ax_ledger` / `ax_agent` over derivation.** `role` presence would also select the ledger branch today, but a future ledger-aware persona without a role (the Claude Coordinator, if it ever adopts AX) would silently write to the sink. An explicit flag, validated at build time, states the choice where the reader looks for it; `ax_agent` is one line per persona and avoids the pairing rules `insight_agent` would drag in.
- **Milestone split.** The work estimates at 14–15 work packages. The cut after MS01 is clean: the ledger side works end to end, standalone lines wait harmlessly in the sink (local, transient, nothing lost), and update and delete work by hand. The Curator persona (a new role touching the role-name sync points) and the Planner mode are separate concerns.
- **Justified structure.** `ax-feedback-store.ts` has four consumers (the four tools). The `ax-validation.js` build check has ten consumers now and seven more later. `AX_CATEGORIES` is consumed by the input schema, the list aggregates and the parity test; `AX_STATUSES` by the update schema, the list filter and the aggregates. `agent_version` is read by Synthesis and by later analysis of whether a persona fix removed a friction, and costs the agent nothing since the partial renders it. The build check carries no persona allowlist for the lifecycle tools in this milestone: with no persona allowed to hold them, the rule is a plain ban, and MS02 adds the exemption together with the Curator it exempts. The `ax-rendered` check runs its own in-memory build rather than sharing one with `subagent-refs` through a memoised build; sharing is deferred until `--check` time is measured to be a problem (see Structural Improvements). The sink reference has two consumers: the partial and the MS02 Curator.

## Considered Alternatives

| Decision | Chosen Shape | Alternatives Considered | Trade-Off Summary |
|----------|--------------|-------------------------|-------------------|
| Ledger store location | `{store}/.ax-feedback/{repoName}.json`, repository-level | Per-project sibling file; `ax_feedback[]` in the root index; extra file inside the knowledge store | A per-project file orphans entries with the project and hides cross-project state from remediation; the root index would bloat every status response; the knowledge store is for curated insights and its schema and tools are not shaped for lifecycle entries. |
| Unit of record | Reports (one per session) holding entries with ids | Flat entries with an optional session key | Reports keep "looked and found nothing" recordable and give Synthesis a coverage line; flat entries simplify curation but need a marker entry for no-friction sessions. |
| Lifecycle | `status` plus `resolution`, with update and delete | Delete-only | Delete-only loses the record that a friction was fixed, which is how a persona fix is verified. |
| Mutation tool shape | Batch by `entry_ids` (1–50) | One call per entry | Contested locks cost ~350–850 ms each; the Curator's dedupe and resolve passes touch many entries. |
| Update tool scope | Status and resolution only; content-edit fields left to MS02 | Status plus single-id content edits now; add and list only, lifecycle in MS02 | Status, resolution and delete have named consumers (MS02 Curator, MS03 remediation) and share one module and test set; content edits have none yet and carried most of the update rules, while adding them later is additive. |
| Rendered build check cost | `ax-rendered` runs its own in-memory build | Memoise one build shared with `subagent-refs`; source check only | Memoising refactors the build orchestration other checks depend on for an unmeasured gain; a source-only check would miss branch and variable errors that only appear in rendered output (AC-10). |
| Synthesis AX read placement | Folded into the existing gathering step 4, with the Inputs list and the always-present Output Format section naming it | A dedicated new step 5, renumbering steps 5–12; a read after the report is written | The gathering steps already load every ledger input before analysis; a new step renumbers seven cross-references and repeats that cost on every later insertion, and the Inputs item plus the always-present section keep the read from being skipped. |
| Invalid-file policy | Report and leave untouched (task-store contract) | Copy aside and start fresh (temporary-codes contract) | The store is canonical and user-synced; a silent reset destroys the record, while the one-off repair cost falls on the user. |
| Standalone transit | One transient, gitignored `docs/agents/ax-feedback.jsonl` | Reserved `ax-*` types in `insights.jsonl`; a per-plan or per-session file; MCP-only (all personas ledger-aware) | Mixing into `insights.jsonl` makes every insight consumer carry an exclusion list and entangles the archival set; per-plan files scatter AX that is repository-specific; making standalone personas ledger-aware contradicts their design. |
| Ledger personas' path | Direct tool call | Append to the sink like standalone personas, with the Curator importing everything | Removes the `ax_ledger` branch, but loses lines under parallel appends and drops the in-run Synthesis summary. |
| Sink line keys | Same names as the ledger fields, `category: none` for no friction | A `type` discriminator (`ax-{category}`); a nested `entries` array | A discriminator is only needed in a shared file; nesting breaks the flat, string-only convention. |
| List scoping | `scope: repository \| project`, `status` filter | A `project` slug filter; separate project and repository tools | Synthesis and the Planner need two views of one store; a scope parameter states that without handing agents slugs to type. |
| Surfacing | Persona partial, `mcp_tools` tables, help, tool descriptions | `--- NEXT STEP ---` reminder in `ledger_complete_pipeline`; hint in the `GENERATE_SYNTHESIS` payload | A server reminder would reach QA, Reviewer and others before they have AX instructions, adds tokens to every completion and changes spec-governed payloads. |
| Specification | Manifest only (`constraints-storage.md`, `api-surface.md`, `data-flows.md`) | New entity in `workflow-specification/data-model.md` | AX drives no workflow logic; tasks and knowledge set the precedent; a spec bump collides with the parked v2.10.0 text. |
| Partial structure | One partial with `{{#if ax_ledger}}` | Two partials; branch on `{{#if role}}` | Two partials double the include surface every adopter must get right; `role` misroutes a future role-less ledger-aware persona. |
| Agent attribution | New `ax_agent` field | `{{role}}` / `{{name}}` / `insight_agent` | `name` carries suffixes ("Developer (Standalone)") that would split one agent across two names; `insight_agent` requires `insight_report_target` pairing. |
| Sub-agent AX blocks | Pointer line; verbatim only when not recorded | Verbatim relay; summary relay; drop entirely | Verbatim duplicates persisted data; a summary loses evidence; dropping hides a failed record. |
| Category sync | Parity test reading the partial from the MCP test suite | Shared JSON source for both; no check | A JSON source cannot be rendered into prose without template loops (no `{{#each}}`); without a check, drift surfaces only as rejected calls in a live run. |
| Repository derivation from `cwd_path` | Extract one helper, reuse in `repository-context.ts` | Copy the synthetic-path trick into the AX tools | A second copy of a hack drifts; the extraction is inside the blast radius because the AX tools need it. |

## Pattern Alignment

- **Follows** the tool-module pattern of `mcp-server/src/tools/observations.ts` and `mcp-server/src/tools/knowledge.ts` (`_internal` export, `register()`, store resolution), and `TOOL_MODULES` registration in `mcp-server/src/tools/registry.ts`.
- **Follows** the store-root dot-directory pattern of `mcp-server/src/storage/task-store.ts` (`.tasks/`, own lock scope, atomic writes) and the repository-keyed file naming of `mcp-server/src/storage/knowledge-store.ts` (`{repoName}` validated against traversal).
- **Follows** the plain-function storage module convention (insight `f389f9ce-…`, `mcp-server/src/storage/repository-registry.ts`).
- **Follows** the Dual-Schema Pattern and "unknown ids pass through" rule in `mcp-server/docs/agents/project-manifest/constraints-storage.md`.
- **Follows** the task store's invalid-file contract (`TaskFileInvalidError`); it **departs** from the temporary-codes recovery (copy aside, start fresh) because that log is disposable and AX is canonical.
- **Departs** from `ledger_add_project_comment`'s response shape (whole root index): the AX add tool returns a compact acknowledgement, because echoing a growing log after a one-line append is what makes status responses expensive.
- **Departs** from the knowledge custodians' ownership partial (`personas/shared/partials/knowledge-ownership.md`) by not adding an AX ownership partial yet: no persona holds the update and delete tools in this milestone, so the build check (a plain ban on both tool names in rendered output) and `constraints-storage.md` carry the rule; MS02 adds the Curator, its partial, the build-check exemption and the cross-system ownership row.
- **Follows** the parameterised shared-partial pattern of `personas/shared/partials/insight-capture.md` and the build-time field validation of `scripts/lib/insight-validation.js`, kept in `scripts/lib/` (insight `e832d2f4-…`).
- **Follows** the rendered-output validation approach of `scripts/lib/subagent-reference-validation.js` (in-memory `build({ check: true })`, never files on disk).
- **Follows** the format-spec precedent of `docs/references/insights-sidecar-reference.md` for the new sink reference, and the ignore-rule placement of `.gitignore` plus `docs/references/gitignore-template.txt`.
- **Follows** the parity-test pattern of `mcp-server/tests/gui/tasks-parity.test.ts` for the category list.
- **Follows** tone stratification (`personas/docs/persona-design-guide.md`, Core Philosophy §7): every new content section is descriptive prose; imperatives appear only in the partial's `#### Constraints` block and the personas' constraints.

## Structural Improvements

| Structure | Observation | Decision | Reason |
|-----------|-------------|----------|--------|
| `personas/shared/partials/ax-feedback.md` | Chat block is the only channel; no parameter can attribute a persisted entry | Promoted to step 9 | This is the change the milestone exists for. |
| `personas/ledger/src/content/9-synthesis.md` | AX has no input path into the synthesis | Promoted to step 12 | Persisted AX that nobody reads is still lost insight. |
| `mcp-server/src/tools/repository-context.ts` | Derives the repository name from `cwd_path` through an inline synthetic plan path; the AX tools need the same derivation | Promoted to step 2 | Extracting one helper beats copying the trick, and the file is touched through the shared function it will call. |
| `scripts/build-personas.js` checks list | The rendered sub-agent check builds every persona in memory; a second rendered check would build again | Rejected | Memoising the build refactors the orchestration that `subagent-refs` and the other checks depend on, for a `--check` time cost that has not been measured; the second in-memory build is accepted and the memoisation is worth doing only once timing shows a problem (design review, Decision 12). |
| `docs/agents/project-manifest/cross-system-dependencies.md` → "Knowledge Collection (Synthesis persona)" row | Cites a non-existent partial and a tool grant `9-synthesis.yaml` no longer has; contradicts the "Insight mutation ownership" row | Promoted to step 14 | Kept despite the design review's note that it is unrelated to AX: the milestone edits both the table and `9-synthesis.yaml` in this very change, the fix is one row, and a standalone cleanup task for it would not otherwise happen. |
| `docs/references/gitignore-template.txt` and root `.gitignore` | Transient agent files are listed by hand in both places | Promoted to step 8 (the new sink pattern goes into both) | The sink must be ignored in this repository and in every consuming repository; a test pins the two lists to the sink path. |
| `mcp-server/src/tools/help-content.ts` overview table | Hand-maintained rows; the coverage test checks per-tool entries only | Rejected | Deriving the overview from `TOOL_MODULES` touches every tool's help; the plan adds four rows by hand. |
| `mcp-server/src/tools/observations.ts` → `addProjectComment` response | Echoes the whole root index after a one-line append | Rejected | Changing an existing tool's response is a behaviour change for every caller; the AX tools simply do not copy it. |
| `mcp-server/src/storage/task-store.ts` and the AX store | Both implement the "reported, never overwritten" policy with their own error type | Rejected | A shared base for two small modules is premature; revisit if a third repository-keyed state file appears. |

## Detailed Steps

1. **Add the AX schema module** (new file `mcp-server/src/schema/ax-feedback.ts`).
   - Export `AX_CATEGORIES = ['tooling', 'context', 'instructions', 'handoff', 'codebase', 'other'] as const`, `AxCategory = z.enum(AX_CATEGORIES)`, `AX_STATUSES = ['open', 'resolved', 'dismissed'] as const`, `AxStatus = z.enum(AX_STATUSES)`, `AX_MAX_ENTRIES_PER_REPORT = 3`, `AX_MAX_BATCH_IDS = 50`, and the field bounds as named constants.
   - Input schemas (strict): `AxFeedbackEntryInputSchema` — `category: AxCategory`, `severity: CommentPriority` (import from `mcp-server/src/schema/enums.ts`), `evidence`, `improvement?`, `loc?`, with the trim and length bounds of Approach section 2; `AxStatusUpdateInputSchema` for the update tool (`status: AxStatus` required, `resolution?` with its bounds; the rule "`resolution` only with a closing status" is enforced by the tool). No content-edit fields.
   - Storage schemas (permissive): `AxFeedbackEntrySchema` (`id: uuidField()` from `mcp-server/src/schema/common.ts`, category and status as `z.string()`, severity as `z.string()`, `status` defaulting to `open`, `resolution?`, `resolved_at?`), `AxFeedbackReportSchema` (`id`, `agent`, `agent_version?`, `project?`, `recorded_at`, `entries`), `AxFeedbackFileSchema` (`version: z.literal(1)`, `last_updated`, `reports`). Export inferred types.
2. **Extract the workspace-root repository derivation** (modify `mcp-server/src/utils/ledger-root.ts` and `mcp-server/src/tools/repository-context.ts`).
   - Add `deriveRepoNameFromWorkspaceRoot(cwdPath)` beside `deriveRepoName()`: builds the synthetic plan path internally and returns the safe lowercase name or `'unknown'`, with a JSDoc note on why the synthetic path is used.
   - Replace the inline derivation in `repository-context.ts` (L84–L96) with a call to it; behaviour unchanged.
3. **Add the AX store** (new file `mcp-server/src/storage/ax-feedback-store.ts`, plain functions).
   - `AX_FEEDBACK_DIR_NAME = '.ax-feedback'`; `axFeedbackDir(storePath)`; `axFeedbackPath(storePath, repoName)` (validates `repoName` with `assertSafeSegment` from `mcp-server/src/utils/path-validator.ts`, rejecting `unknown`).
   - `AxFeedbackFileInvalidError` (path and message), mirroring `TaskFileInvalidError`.
   - `readAxFeedbackFile(storePath, repoName)` → the file, using `readJsonStateFile()`: `missing` → an empty file; `unparsable` or schema failure → throws `AxFeedbackFileInvalidError` (no write).
   - `appendAxReport(storePath, repoName, report)`, `updateAxEntryStatus(storePath, repoName, ids, status, resolution?)`, `deleteAxEntries(storePath, repoName, ids)`: each under `withLock(axFeedbackDir(storePath))`, read, mutate, stamp `last_updated` with `now()`, validate with `AxFeedbackFileSchema`, write with `atomicWriteJson()`. Update applies the status rules of Approach section 2 (`resolved_at` stamping and clearing); delete drops reports left without entries; both return the matched and unmatched ids.
   - Never touch any file in a project directory. Document that rule, the dot-directory choice and the invalid-file contract in the module's JSDoc. Nothing writes to `stdout`.
4. **Add the AX tool module** (new file `mcp-server/src/tools/ax-feedback.ts`) and register it.
   - Four input schemas with the repository-resolution fields (`project_path?`, `cwd_path?`, `repository_name?`) described as in `observations.ts` and `repository-context.ts`; the category, severity and status `.describe()` texts list their values, built from the constants of step 1.
   - `resolveAxTarget(args, testOverride?)`: `repository_name` > `project_path` (`deriveRepoName`) > `cwd_path` (`deriveRepoNameFromWorkspaceRoot`); rejects `unknown`; resolves `storePath` like `mcp-server/src/tools/knowledge.ts` (router `resolveStoreForRepo` with `StoreNotRegisteredError` when initialised, else `resolveLedgerRoot()`; a string `testOverride` short-circuits, as in `store-resolution.ts`). Also returns the best-effort project slug (`projectSlugFromPath` of `project_path`, or the project that `resolveProjectPath()` detects from `cwd_path`, swallowing failures).
   - `addAxFeedback(args)`: validate, build the report (`randomUUID()` from `crypto` for the report and each entry, `now()`, the `project` stamp), call `appendAxReport()`; return `{ report_id, entry_ids, recorded_at, entry_count, total_reports }`.
   - `listAxFeedback(args)`: read; `scope: project` requires a resolved project slug (error otherwise) and filters reports by stamp; apply the `status` filter; compute `total_reports`, `reports_without_friction`, `total_entries`, `by_category`, `by_severity`, `by_status` (known keys always present, unknown stored values appended), `by_agent`; return with `repository`, `scope`, `status_filter` and `reports` in stored order.
   - `updateAxFeedback(args)` and `deleteAxFeedback(args)`: enforce the rules of Approach section 2, return the id lists.
   - Every failure returns `isError` text naming the cause (for an invalid store file, its path). Export `_internal` and `register(server)` registering the four tools with descriptions that state required params, the 0–3 entry rule, the empty-array meaning, batch limits and repository resolution.
   - Add `{ id: 'ax-feedback', register: axFeedbackTools.register }` to `TOOL_MODULES` in `mcp-server/src/tools/registry.ts`, directly after `observations`.
5. **Document the tools in help.** In `mcp-server/src/tools/help-content.ts`, add four rows to the overview "All Available Tools" table (after `ledger_add_project_comment`) and four `TOOL_HELP` entries under a `// --- AX Feedback ---` comment, each with Required / Optional Parameters (via `CWD_PATH_PARAM` / `PROJECT_PATH_PARAM`), the category, severity and status values, the no-friction convention, the response shape and a JSON example. The list entry states that AX is repository-local and has no global scope.
6. **Add the MCP tests** (all on temporary directories; see Test Plan for each obligation).
   - New `mcp-server/tests/schema/ax-feedback.test.ts`, `mcp-server/tests/storage/ax-feedback-store.test.ts`, `mcp-server/tests/tools/ax-feedback.test.ts`.
   - New `mcp-server/tests/tools/ax-feedback-category-parity.test.ts`: reads `personas/shared/partials/ax-feedback.md` (path resolved from the test file with `path.join`) and asserts that the backticked category bullets equal `AX_CATEGORIES`, in order.
   - Extend `mcp-server/tests/utils/derive-repo-name.test.ts` for the new helper; `repository-context.test.ts`, `registry.test.ts`, `help-content-coverage.test.ts` and `schema-integrity.test.ts` pick up the changes unchanged (extend them only where they enumerate expectations by hand).
7. **Update the MCP manifest and changelog.**
   - `mcp-server/docs/agents/project-manifest/api-surface.md`: new "AX Feedback Tools — `src/tools/ax-feedback.ts`" section (four signatures, parameter tables, response shapes, error cases), the exported functions of `ax-feedback-store.ts`, and the new `deriveRepoNameFromWorkspaceRoot`.
   - `file-tree.md`: the three new source files and four new test files.
   - `data-flows.md`: new flows "AX feedback record" (agent → `ledger_add_ax_feedback` → `appendAxReport` under the directory lock → `.ax-feedback/{repoName}.json`) and "AX feedback read and lifecycle" (Synthesis, Curator → list, update, delete).
   - `constraints-storage.md`: new "AX Feedback Store Constraints" section — repository-level dot-directory, keyed by derived repository name, project slug as provenance; never touches project files; lock scope; report-and-stop on an invalid file; strict input / permissive storage; missing file = empty log, no migration; update and delete ownership is a persona convention; not part of the workflow specification.
   - `mcp-server/changelog.md`: open `## v2.15.0 - **WIP; UNRELEASED**` with house-style bullets (e.g. "Tools: Added `ledger_add_ax_feedback`, `ledger_list_ax_feedback`, `ledger_update_ax_feedback` and `ledger_delete_ax_feedback` to persist agent AX feedback per repository."), then run `npm run sync-version` in `mcp-server/`.
8. **Specify the sink and ignore it** (new file `docs/references/ax-feedback-sink-reference.md`; modify `.gitignore` and `docs/references/gitignore-template.txt`).
   - The reference (v1.0, with a changelog line) holds: purpose (transient inbox, not a store), the fixed path `docs/agents/ax-feedback.jsonl`, the key table of Approach section 4, the `category: none` convention, writer rules (append only, create when absent, one line per bullet, never rewrite, failure non-blocking, no lock), consumer rules (lenient: skip unparsable lines, never fail on them) and the statement that only the AX Curator (MS02) empties the file.
   - Add `/docs/agents/ax-feedback.jsonl*` (the wildcard covers any rename-aside copy a consumer makes) to the repository's `.gitignore` beside the insight patterns, and the same line to `docs/references/gitignore-template.txt`.
   - New `scripts/tests/ax-sink-path.test.js` pins the path (see Test Plan).
9. **Rework the shared partial** `personas/shared/partials/ax-feedback.md` (descriptive prose; imperatives only in its new `#### Constraints`).
   - Add the `Recorded:` line as the last line of the chat format block.
   - Add "Recording the Report": the `{{#if ax_ledger}}` branch with the `ledger_add_ax_feedback` call shape (agent `{{ax_agent}}`, `agent_version` `{{version}}`, `entries`, `[]` for no friction, the persona's usual `cwd_path` or `project_path`) and the `Recorded: ledger report {report_id}` / `Not recorded: {error}` outcomes; the `{{else}}` branch with the sink path, the line mapping of Approach section 4, a complete rendered example line, the `category: none` line and the `Recorded: docs/agents/ax-feedback.jsonl` / `Not recorded: {reason}` outcomes. Both branches state that recording is optional.
   - Add the sub-agent paragraph with the relay rule as confirmed under Human Actions (proposal in Approach section 6).
   - Add `#### Constraints`: record before emitting the block; one call or one append per bullet at the AX step, never mid-task; never let a failed record block the handoff; never route a verdict-affecting finding through AX; never rewrite or truncate the sink.
   - Keep the six category bullets in their current backticked form (the parity test of step 6 reads them).
10. **Configure the ten includers.**
    - Ledger `personas/ledger/src/meta/3-developer.yaml`: `ax_agent: Developer`, `ax_ledger: true`, `mcp_tools` row `ledger_add_ax_feedback` ("Record this session's AX feedback report").
    - Ledger `personas/ledger/src/meta/9-synthesis.yaml`: `ax_agent: Synthesis`, `ax_ledger: true`, `mcp_tools` rows `ledger_list_ax_feedback` ("Read this workflow's AX feedback reports for the synthesis") and `ledger_add_ax_feedback`.
    - Standalone `personas/standalone/src/meta/developer.yaml` (`ax_agent: Developer`, equal to its `insight_agent`), `web-gui-specialist.yaml` (`Web GUI Specialist`), `dependency-curator.yaml` (`Dependency Curator`), `unit-test-auditor.yaml` (`Unit Test Auditor`), `documentation-curator.yaml` (`Documentation Curator`), `comms-curator.yaml` (`Communications Curator`), `readme-curator.yaml` (`README Curator`), `changelog-curator.yaml` (`Changelog Curator`).
    - Each of the ten gets a new changelog entry at the next minor version, dated the implementation day, stating that AX feedback is now recorded (ledger tool or sink) and, for the two ledger personas, which `mcp_tools` rows were added and why (personas `constraints.md` L232).
11. **Add the AX build check** (new file `scripts/lib/ax-validation.js`) and wire it.
    - `validateAxFields(yamlText, contentText, filename)` (content passed through the build's `stripComments` seam) errors when: the content includes `{{> ax-feedback}}` without `ax_agent`; `ax_agent` is declared without the include; an includer with `role` has `ax_agent` ≠ `role` or lacks `ax_ledger: true`; `ax_ledger: true` is set without `role`; an `ax_ledger` persona has no `ledger_add_ax_feedback` entry in `mcp_tools`; `ax_agent` ≠ `insight_agent` where both exist.
    - `validateAxFieldsInDirs(suites)` iterates the `ledger`, `standalone` and `ledger-support` meta/content pairs (content file = YAML basename + `.md`; `_`-prefixed YAML skipped), using `parseYamlScalars` / `extractYamlSequence` from `scripts/lib/yaml-utils.js`.
    - `checkRenderedAxBranches(results)`: for every rendered persona × target whose output contains `## AX Feedback`, `ledger_add_ax_feedback` appears if and only if the persona is an `ax_ledger` persona, the sink path text `docs/agents/ax-feedback.jsonl` appears if and only if it is not, and no literal `{{ax_agent}}` or `{{version}}` remains. Across every rendered persona × target, `ledger_update_ax_feedback` and `ledger_delete_ax_feedback` do not appear at all; this milestone carries no allowlist, and MS02 adds the exemption for the AX Curator.
    - In `scripts/build-personas.js`, add descriptors `ax-fields` and `ax-rendered` (severity `error`). `ax-rendered` performs its own in-memory `libraryModule.build({ ...config, check: true })`, following the `subagent-refs` descriptor; the existing descriptors are left as they are (no shared or memoised build — see Structural Improvements).
12. **Add the Synthesis AX section** in `personas/ledger/src/content/9-synthesis.md`.
    - Inputs: item 3 — AX feedback reports via `ledger_list_ax_feedback` (`scope: project`, `status: all`).
    - New descriptive section `## AX Feedback Summary` after Task Reconciliation, describing the coverage line, by-category view, recurring friction (by meaning, two or more agents or sessions), automation suggestions (input and output kept), and that reports recorded after the synthesis stay in the ledger and standalone AX waits in the sink for the Curator.
    - Output Format: new `**AX Feedback:**` bullet between Code Insights and Deferred & Follow-Up Items, always present, with the one-line form when there are no reports.
    - Workflow: extend the existing step 4 "Read All Work Packages" so that, after the work packages, it calls `ledger_list_ax_feedback` (`scope: project`, `status: all`) to load this workflow's AX reports as the third ledger input (the step title may become "Read All Work Packages and AX Feedback"); and name the `### AX Feedback` section in step 6 "Generate Report", which already writes from "the ledger data gathered in steps 3–5". No step is inserted or renumbered, so every existing cross-reference ("Steps 3–9 below", "skip to Step 12", "Step 9", "Step 10") stays valid.
    - The YAML side (tools, flag, changelog) is in step 10.
13. **Update the personas manifest and changelog.**
    - `personas/docs/agents/project-manifest/api-surface.md`: `ax_agent` / `ax_ledger` rows in both per-persona YAML tables; an AX column (or note) in Feature Flags by Agent; `ledger_add_ax_feedback` and `ledger_list_ax_feedback` rows in the MCP Tool Allocation Matrix and the Developer / Synthesis rationale (update and delete noted as unassigned); the `ax-feedback.md` partial inventory row (variables `{{ax_agent}}`, `{{version}}`, flag `ax_ledger`); new unconditional build checks `ax-fields` and `ax-rendered` in the Build System list.
    - `personas/docs/agents/project-manifest/constraints.md`: a new constraint beside C57/C58 stating the `ax-feedback` parameterisation and the pairing rules the build check enforces, including the adoption recipe.
    - `personas/changelog.md`: open a new `## v3.43.0 - **WIP; UNRELEASED**` entry above the released v3.42.0 (shipped with v2.18.0), with one Shared bullet ("AX Feedback is now recorded in the ledger, or in a local sink for standalone personas, not only in the chat."), one Ledger bullet ("Synthesis summarises the workflow's AX feedback in `synthesis.md`."), one Build bullet ("The persona build validates AX fields and rendered AX branches.").
14. **Update the hub documents.**
    - `docs/agents/project-manifest/cross-system-dependencies.md`: new rows "AX feedback tools" (`mcp-server/src/tools/ax-feedback.ts` ↔ `personas/shared/partials/ax-feedback.md` ↔ `mcp_tools` of `3-developer.yaml` / `9-synthesis.yaml` ↔ `9-synthesis.md` AX section ↔ `scripts/lib/ax-validation.js`), "AX categories" (`AX_CATEGORIES` ↔ partial category bullets ↔ sink reference key table; checked by `ax-feedback-category-parity.test.ts`), "AX sink path" (`docs/agents/ax-feedback.jsonl` ↔ partial ↔ sink reference ↔ `.gitignore` ↔ `gitignore-template.txt`; checked by `ax-sink-path.test.js`), "`ax_agent` / `ax_ledger` coupling" (YAML ↔ `role` / `insight_agent` ↔ partial; checked by `ax-fields` / `ax-rendered`; the same row notes that `ax-rendered` bans the update and delete tools from every rendered persona until the AX Curator exists); the "AX mutation ownership" row arrives with MS02, when there is an owner to name; rewrite the stale "Knowledge Collection (Synthesis persona)" row so it names the Knowledge Archiver dispatch and drops the non-existent partial and tool grant; add the two new build checks to Validation Scripts.
    - `docs/agents/project-manifest/live-workspace.md`: the Ledger storage row names `.ax-feedback/{repoName}.json` as live per-repository data written by `ledger_add_ax_feedback`.
    - `docs/references/multi-store-guide.md`: add `.ax-feedback/` to the store's dot-directory list (L15) and one sentence on it beside the `.tasks/` description (L193).
    - `docs/agents/project-manifest/root-tooling.md` and the root `README.md`: `scripts/lib/ax-validation.js` entry mirroring the `insight-validation.js` row.
15. **Run the verification set** (Testing Strategy), regenerate `.context/` with `node scripts/cli.js ctx-generate` after the manifest edits (then `--check`), and record every result, including any check that could not run, in the work package completion notes.

## Dependencies

- Step 3 depends on step 1; step 4 on steps 2 and 3; steps 5 and 6 on step 4; step 7 on steps 4–6.
- Step 6's parity test depends on step 9 (it reads the reworked partial's category bullets).
- Step 9 depends on step 8 (the sink path and format it renders).
- Step 10 depends on step 9 (the fields the partial reads).
- Step 11 depends on steps 9 and 10 (the check fails the build until every includer carries its fields).
- Step 12 depends on steps 4 (tool name and response shape) and 9.
- Steps 13 and 14 depend on steps 1–12; step 15 depends on every other step.
- The tool names, schema and sink encoding are fixed by this plan, so the MCP track (steps 1–7) and the persona track (steps 8–12) can proceed in parallel up to the parity test.

## Required Components

- New: `mcp-server/src/schema/ax-feedback.ts`, `mcp-server/src/storage/ax-feedback-store.ts`, `mcp-server/src/tools/ax-feedback.ts`
- New: `mcp-server/tests/schema/ax-feedback.test.ts`, `mcp-server/tests/storage/ax-feedback-store.test.ts`, `mcp-server/tests/tools/ax-feedback.test.ts`, `mcp-server/tests/tools/ax-feedback-category-parity.test.ts`
- New: `scripts/lib/ax-validation.js`, `scripts/tests/ax-validation.test.js`, `scripts/tests/ax-sink-path.test.js`
- New: `docs/references/ax-feedback-sink-reference.md`
- Modified: `mcp-server/src/tools/registry.ts`, `mcp-server/src/tools/help-content.ts`, `mcp-server/src/utils/ledger-root.ts`, `mcp-server/src/tools/repository-context.ts`, `mcp-server/tests/utils/derive-repo-name.test.ts`
- Modified: `personas/shared/partials/ax-feedback.md`, `personas/ledger/src/content/9-synthesis.md`
- Modified YAML: `personas/ledger/src/meta/3-developer.yaml`, `personas/ledger/src/meta/9-synthesis.yaml`, `personas/standalone/src/meta/{developer,web-gui-specialist,dependency-curator,unit-test-auditor,documentation-curator,comms-curator,readme-curator,changelog-curator}.yaml`
- Modified: `scripts/build-personas.js`, `.gitignore`, `docs/references/gitignore-template.txt`
- Docs: `mcp-server/docs/agents/project-manifest/{api-surface,file-tree,data-flows,constraints-storage}.md`; `personas/docs/agents/project-manifest/{api-surface,constraints}.md`; `docs/agents/project-manifest/{cross-system-dependencies,live-workspace,root-tooling}.md`; `docs/references/multi-store-guide.md`; root `README.md`
- Changelogs: `mcp-server/changelog.md` (+ `mcp-server/package.json` via `npm run sync-version`), `personas/changelog.md`
- Runtime (unchanged code, picks up the tools automatically): `orchestrator/src/mcp_client.py`

## Assumptions

- Session 1's changes (personas v3.42.0, released with v2.18.0; the reworked `ax-feedback.md` with its category bullets) are present on the working branch, which includes v2.18.0 from main. This milestone's persona bullets therefore go into a new v3.43.0 WIP entry.
- `{{version}}` resolves in content templates as it does in the frontmatter templates (`personas/persona-build.config.js` L50–L66). The `ax-rendered` check of step 11 fails the build if it does not, and the fallback is to drop `agent_version` from the partial while keeping the optional tool field and sink key.
- The user confirms the relay rule of Approach section 6 before the run (Human Actions). Step 9 is written for the proposal; another answer changes only the sub-agent paragraph of the partial.
- The plan runs in a DEV workspace checkout, so rebuilding `mcp-server/dist/` and the personas does not change the live server mid-run.
- A repository's AX key is its derived folder name, the same key the knowledge store and the project namespaces use; repository-registry aliases for a repository checked out under several folder names are not consulted.
- Every includer runs with the repository root as its workspace root, so the sink's repository-relative path resolves; a `cwd_path` passed to the tools is that same root.

## Constraints

- No git write operations; changed files are reported for the Git Committer.
- Never edit generated persona output; change sources and rebuild.
- Never write to `stdout` from the MCP server; the store logs to `stderr`.
- Tests use temporary directories, never `mcp-server/storage/ledger/`.
- Scripts and tests work on Windows, macOS and Linux (`path.join`, `os.tmpdir()`, Node APIs only).
- Persona prose follows `personas/docs/persona-design-guide.md`: descriptive content sections, imperatives only in constraints, partial includes at column 0.
- One WIP changelog entry per changelog; no root changelog entry (written at release).
- `shared/workflow-manifest.json` and the workflow specification stay unchanged (`spec_version` 2.9.0).
- Recording AX never fails or blocks an agent's work, and no run is required to produce an entry.

## Out of Scope

- The AX Curator persona: import and deduplication of the sink, resetting it, and entry maintenance by an agent — MS02 (`ax-feedback-ms02-ax-curator`); this milestone only provides the store, the lifecycle tools and the sink format it will use.
- Content edits through `ledger_update_ax_feedback` (category, severity, evidence, improvement, loc) — no consumer exists yet; MS02 adds them as optional parameters if the Curator's deduplication edits entries rather than merging through delete and re-add (design review, Decision 3).
- An allowlist of personas permitted to hold the update and delete tools, and the "AX mutation ownership" cross-system row — MS02, together with the Curator they would name; until then the build check bans both tools outright.
- The AX Remediation planning mode and the reconciliation table in plans — MS03 (`ax-feedback-ms03-remediation-mode`).
- AX for Release Engineer, Git Committer, QA, Security Auditor, Reviewer, ledger Documentation and Workspace Architect, and user-facing AX documentation — MS04 (`ax-feedback-ms04-ax-adoption`); this milestone only makes their adoption a configuration change.
- Showing and maintaining AX in the MCP server GUI — MS05 (`ax-feedback-ms05-gui`); the data is reachable through the tools meanwhile, and the GUI owns a separate manifest and verification path.
- A global or cross-repository AX namespace — AX is repository-specific by design (user decision).
- Mapping repository-registry aliases onto the AX key — an accepted limitation (user decision): the knowledge store makes the same choice, so a repository checked out under several folder names splits its AX in the same way it splits its insights.
- Tracking the sink in git or sharing it between checkouts — the sink is local and transient by design (user decision).
- A root changelog entry and any release — release preparation beyond module changelogs happens when the user releases.
- Changing the response shapes of `ledger_add_project_comment` or `ledger_get_project_status` — existing behaviour other callers rely on (see Structural Improvements).
- Changes to `insights.jsonl`, its reference, `insight-compilation.md`, the Knowledge Archiver and the Git Committer — AX no longer shares that file, so nothing there changes.

## Human Actions

| # | Action | When | Why an agent cannot do it |
|---|--------|------|---------------------------|
| 1 | Confirm the sub-agent AX rule of Approach section 6 (pointer line; word for word only when a block was not recorded), or name the alternative (verbatim or summary relay) | Before the run | It is the open decision the user reserved; agents implement it unattended. |
| 2 | Open the plan in a DEV workspace checkout rather than the STABLE one that hosts the live Ledger server | Before the run | Choosing and preparing a workspace checkout is the owner's practice, not an agent action. |
| 3 | Start new sessions (or restart clients) on the rebuilt MCP server, then deploy the personas with `node scripts/sync-personas.js` — in that order | After the run | Deployment to `~/.copilot/agents/` and `~/.claude/agents/` changes every live agent and is a separate decision; personas deployed first would call a tool the running server lacks. |
| 4 | Add `/docs/agents/ax-feedback.jsonl*` to the `.gitignore` of every other repository that uses these personas (the updated `docs/references/gitignore-template.txt` carries the line) | After the run | The Planner and agents change this repository only; other repositories are the owner's. An unignored sink is never committed (the Git Committer leaves unclaimed untracked files out) but is listed on every commit review. |
| 5 | Release: finalize the `mcp-server` v2.15.0 and personas v3.43.0 entries and write the root changelog entry | After the run | Releases belong to the user. |
| 6 | Finalize MS02 with the Planner, passing this plan's `synthesis.md` | After the run | Starting a new Planner session is a person's step. |

## Acceptance Criteria

- AC-01: `ledger_add_ax_feedback` records one report (`agent`, optional `agent_version`, 0–3 entries of `category`, `severity`, `evidence`, optional `improvement`, `loc`) in `{store}/.ax-feedback/{repoName}.json`, assigns the report and every entry an id, stamps `project` when a project is resolvable, and returns `{ report_id, entry_ids, recorded_at, entry_count, total_reports }`.
- AC-02: Recording, updating and deleting never create or modify a file in any project directory: `project-ledger.json`, `.meta.json` and WP files stay byte-for-byte unchanged, including for a COMPLETE project; the tools work for a repository that has no ledger project.
- AC-03: `ledger_add_ax_feedback` rejects an unknown category or severity, more than three entries, an empty or over-long `agent` / `evidence`, an underivable repository name (`unknown`), and in multi-store mode a repository no store owns; it accepts any call without a project or WP reference.
- AC-04: A missing store file lists as zero reports; an unparsable or schema-invalid store file makes every tool fail with an error naming the path and leaves the file's bytes unchanged.
- AC-05: `ledger_list_ax_feedback` returns reports in recording order with `total_reports`, `reports_without_friction`, `total_entries`, `by_category` (six known keys always present), `by_severity`, `by_status` and `by_agent`; `scope: project` limits the view to reports stamped with the resolved project and errors when no project resolves; the `status` filter works as specified.
- AC-06: `ledger_update_ax_feedback` requires `status` and changes it for a batch of entries (stamping and clearing `resolved_at`, clearing `resolution` on reopen), accepts `resolution` only with a closing status, leaves entry content untouched, and reports unknown ids in `not_found`; `ledger_delete_ax_feedback` removes entries in batches, removes a report whose last entry is deleted, and reports unknown ids.
- AC-07: All four tools are registered in `TOOL_MODULES`, listed in the `ledger_help` overview table and documented in `TOOL_HELP`; the registry, help-coverage and schema-integrity suites pass.
- AC-08: `AX_CATEGORIES` matches the category bullets of `personas/shared/partials/ax-feedback.md`, enforced by a test.
- AC-09: `deriveRepoNameFromWorkspaceRoot` is tested, and `ledger_get_repository_context` behaves identically after adopting it (its existing tests pass unchanged).
- AC-10: The rendered ledger Developer and Synthesis personas instruct one `ledger_add_ax_feedback` call with `agent` equal to their role; every rendered standalone includer instructs appending lines with its `ax_agent` to `docs/agents/ax-feedback.jsonl`; no rendered persona carries the other branch, an unresolved AX variable, or the update and delete tools.
- AC-11: The chat block remains and ends with a `Recorded:` or `Not recorded:` line; a session without friction can be persisted (`entries: []` or a `category: none` line); the partial states that recording is optional and that a failed record never blocks the handoff.
- AC-12: The partial states the sub-agent AX rule confirmed before the run.
- AC-13: The persona build fails on each AX coupling violation listed in step 11, and passes for the ten configured includers.
- AC-14: The ledger Synthesis persona lists AX reports as an input and reads this project's reports in its existing data-gathering step 4, its `synthesis.md` template carries an always-present `### AX Feedback` section (coverage line, by category, recurring friction, automation suggestions, one-line absence form) that step 6 writes, its `mcp_tools` lists both AX tools, and its workflow keeps its existing step numbers and cross-references.
- AC-15: `docs/references/ax-feedback-sink-reference.md` specifies the sink; the sink path is ignored in the repository `.gitignore` and in `docs/references/gitignore-template.txt`; `insights.jsonl`, its reference and its consumers are unchanged.
- AC-16: The MCP manifest, personas manifest and hub documents named in steps 7, 13 and 14 are updated, including the corrected "Knowledge Collection (Synthesis persona)" row.
- AC-17: `mcp-server/changelog.md` has a `v2.15.0 - **WIP; UNRELEASED**` entry and `mcp-server/package.json` carries 2.15.0; `personas/changelog.md` has a `v3.43.0 - **WIP; UNRELEASED**` entry with the AX persistence bullets, above the released v3.42.0; every touched persona has a new changelog entry with a version bump.
- AC-18: The workflow specification and `shared/workflow-manifest.json` are unchanged, and `node scripts/validate-workflow-manifest.js` passes.
- AC-19: Every check of the Testing Strategy passes.

## Testing Strategy

Unit and tool-level tests in Vitest cover the schema bounds, the store's file lifecycle (missing, append, update, delete, invalid file on read and write, project files untouched) and all four tools end to end on temporary ledger roots. A parity test pins the category list across the MCP server and the partial. Root-level Vitest tests cover the new build check's source and rendered rules with fixture YAML, content and synthetic render results, and pin the sink path across the partial, the reference, `.gitignore` and the ignore template. The full persona build exercises the rendered check against the real ten includers. Verification commands, from `docs/agents/project-manifest/development-commands.md` → Verification by Change Type:

- `mcp-server/`: `npm run build`, `npx tsc --noEmit`, `npm test`
- Workspace root: `node scripts/build-personas.js` (real build), then `node scripts/build-personas.js --check`, then `npm test`
- Workspace root: `node scripts/check-version-sync.js`, `node scripts/validate-workflow-manifest.js`
- Workspace root: `node scripts/cli.js ctx-generate`, then `node scripts/cli.js ctx-generate --check`
- Manual spot check of the generated output: `personas/ledger/claude-code/9-synthesis.md` (MCP branch, AX section, AX read in workflow step 4) and `personas/standalone/claude-code/changelog-curator.md` (sink branch with `docs/agents/ax-feedback.jsonl`).

## Test Plan

- `mcp-server/tests/schema/ax-feedback.test.ts` — input schema accepts 0–3 valid entries, rejects four entries, unknown category / severity / status, empty and over-long strings; status-update schema requires `status` and bounds `resolution`; storage schema accepts an unknown stored category and status and defaults a missing status to `open` — AC-03, AC-04, AC-06
- `mcp-server/tests/storage/ax-feedback-store.test.ts` — missing file reads empty; append creates `.ax-feedback/{repoName}.json` with `version: 1`, stamps `last_updated`; two appends keep order; update stamps and clears `resolved_at`; delete removes a report with its last entry; unparsable and schema-invalid files make read, append, update and delete throw `AxFeedbackFileInvalidError` and leave the bytes unchanged; an `unknown` or traversal repository name is rejected; no file in a project directory is created or modified; `LedgerStore.listAllProjectDirs()` still returns only project directories with `.ax-feedback/` present — AC-01, AC-02, AC-04, AC-06
- `mcp-server/tests/tools/ax-feedback.test.ts` (add) — records a report with and without entries; response shape; `project` stamp from `project_path` and from a detectable `cwd_path`, no stamp (and no failure) when detection fails; repository resolution precedence (`repository_name` > `project_path` > `cwd_path`); works with no ledger project; project files byte-identical on an IN_PROGRESS and a COMPLETE project; multi-store unregistered repository rejected — AC-01, AC-02, AC-03, AC-11
- `mcp-server/tests/tools/ax-feedback.test.ts` (list) — empty store; aggregates over mixed reports including a no-friction report and an unknown stored category; recording order; `scope: project` filtering and its error without a project; each `status` filter; invalid-file error naming the path — AC-04, AC-05
- `mcp-server/tests/tools/ax-feedback.test.ts` (update, delete) — batch resolve with `resolution`; reopen clears fields; `resolution` without a closing status rejected; a call without `status` rejected; entry content (category, severity, evidence, improvement, loc) unchanged after a status update; unknown ids land in `not_found`; delete reports `reports_removed`; batch limit of 50 enforced — AC-06
- `mcp-server/tests/tools/ax-feedback-category-parity.test.ts` — partial category bullets equal `AX_CATEGORIES` in order — AC-08
- `mcp-server/tests/utils/derive-repo-name.test.ts` (extend) — `deriveRepoNameFromWorkspaceRoot` for POSIX, Windows and mixed paths, uppercase input, an empty string and an unsafe name — AC-09
- `mcp-server/tests/tools/repository-context.test.ts` (existing) — unchanged and passing after the refactor — AC-09
- `mcp-server/tests/tools/registry.test.ts`, `help-content-coverage.test.ts`, `schema-integrity.test.ts` (existing, derived) — four tools registered, documented and schema-valid — AC-07
- `scripts/tests/ax-validation.test.js` (source rules) — one failing fixture per rule of step 11 and a passing ledger and standalone fixture; comment-wrapped include ignored — AC-13
- `scripts/tests/ax-validation.test.js` (rendered rules) — synthetic render results: ledger branch in a sink persona fails, sink branch in a ledger persona fails, unresolved `{{ax_agent}}` fails, an update or delete tool name in any rendered persona fails, correct pair passes — AC-10, AC-13
- `scripts/tests/ax-sink-path.test.js` — the string `docs/agents/ax-feedback.jsonl` appears in the partial and the sink reference, and an ignore line covering it appears in `.gitignore` and `docs/references/gitignore-template.txt` — AC-15
- `node scripts/build-personas.js --check` (existing command) — `ax-fields` and `ax-rendered` pass for the ten includers; `{{version}}` resolves — AC-10, AC-13, AC-19
- Generated-output spot check (Testing Strategy) — Synthesis AX input, AX read in step 4, AX section named in step 6, step numbers and references unchanged; standalone sink branch; `Recorded:` line; sub-agent paragraph — AC-11, AC-12, AC-14
- `node scripts/check-version-sync.js` — `mcp-server/package.json` matches v2.15.0; persona versions derived from changelogs — AC-17
- `node scripts/validate-workflow-manifest.js` plus `git diff --stat` (read-only) on `mcp-server/docs/agents/workflow-specification/` and `shared/workflow-manifest.json` — unchanged — AC-18
- `node scripts/cli.js ctx-generate --check` — `.context/` fresh after the manifest edits — AC-16
- Documentation review against steps 7, 13 and 14 — every listed document updated, stale row corrected — AC-16

## Documentation Updates

- `mcp-server/docs/agents/project-manifest/api-surface.md` — new AX Feedback Tools section, store functions, the new derivation helper
- `mcp-server/docs/agents/project-manifest/file-tree.md` — three source files, four test files
- `mcp-server/docs/agents/project-manifest/data-flows.md` — AX record, read and lifecycle flows
- `mcp-server/docs/agents/project-manifest/constraints-storage.md` — AX Feedback Store Constraints
- `mcp-server/changelog.md` — v2.15.0 WIP entry (and `mcp-server/package.json` via `npm run sync-version`)
- `docs/references/ax-feedback-sink-reference.md` — new: the sink format and writer and consumer rules
- `docs/references/gitignore-template.txt`, `.gitignore` — the sink ignore line
- `docs/references/multi-store-guide.md` — `.ax-feedback/` in the store layout
- `personas/docs/agents/project-manifest/api-surface.md` — YAML fields, feature flags, tool matrix and rationale, partial inventory, build checks
- `personas/docs/agents/project-manifest/constraints.md` — AX partial parameterisation and pairing constraint
- `personas/changelog.md` — new v3.43.0 WIP entry with the AX persistence bullets (v3.42.0 is released); per-persona YAML changelog entries (ten personas)
- `docs/agents/project-manifest/cross-system-dependencies.md` — four new rows, corrected Knowledge Collection row, Validation Scripts
- `docs/agents/project-manifest/live-workspace.md` — `.ax-feedback/` as live data
- `docs/agents/project-manifest/root-tooling.md` and root `README.md` — `scripts/lib/ax-validation.js`
- `.context/` — regenerated with `node scripts/cli.js ctx-generate` after the manifest edits

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| **Rebuilding `mcp-server/dist/` or the personas in the live workspace changes the running workflow** | Run in a DEV checkout (Human Action 2); deploy only after the server restart (Human Action 3). |
| **Personas deployed before the server restart call a tool the server lacks** | The partial's `Not recorded:` outcome keeps the chat block as the copy; Human Action 3 fixes the order. |
| **Agents write malformed JSONL when the evidence contains quotes** | Flat, string-only schema; consumers skip unparsable lines; the example line in the partial is complete and valid. |
| **Parallel standalone appends lose a line** | Accepted: the sink is advisory, writers append single lines, ledger personas (where parallelism occurs) use the locked tool. Documented in the sink reference. |
| **The sink shows up untracked in a consuming repository without the ignore rule** | The template carries the line (step 8), Human Action 4 covers existing repositories, and the Git Committer already leaves unclaimed untracked files out of commits. |
| **An invalid store file blocks every AX call for a repository** | By design: the error names the path, agents report `Not recorded:` and carry on, and the user repairs one small file. |
| **Category drift between the partial and the server** | Parity test (step 6) and the strict enum's error message listing valid values. |
| **`{{version}}` does not resolve in content templates** | `ax-rendered` fails the build; fallback documented under Assumptions. |
| **Synthesis skips the AX read because it has no step of its own** | The read sits in the gathering step every synthesis already runs, AX reports are listed under Inputs, and the `### AX Feedback` section is always present in the Output Format, with a one-line form when nothing was read; the generated-output spot check reads all three. |
| **The second in-memory build of `ax-rendered` slows `--check` noticeably** | Accepted for now; the memoised shared build stays a recorded, rejected improvement (Structural Improvements) to revisit once the timing is measured. |
| **`cwd_path` is a subdirectory of the repository, so the derived repository name is wrong** | The tools document `cwd_path` as the workspace root (as `ledger_get_repository_context` does); `project_path` and `repository_name` give exact alternatives. |
| **A new store-root directory confuses a project-directory scan** | The scans skip dot-prefixed entries (`LedgerStore.listAllProjectDirs`); the store test asserts enumeration ignores `.ax-feedback/`. |

## Recommended Workflow
- **Workflow:** ledger
- **Rationale:** The work spans the MCP server, the persona sources, the build tooling and the hub documents, adds cross-system sync points, and benefits from formal QA and review on both the new tools and the persona prose.
