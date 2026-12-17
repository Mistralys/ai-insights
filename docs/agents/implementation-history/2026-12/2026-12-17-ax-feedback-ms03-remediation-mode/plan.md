# Plan — AX Feedback MS03: AX Remediation Mode

## Plan Audit Cycles
- Audits: 2 (Sonnet 5.5 ×2) — Plan Auditor v1.15.0
- Architectural Reviews: 1 (Sonnet 5.5 ×1) — Plan Architect Reviewer v2.7.0

## Prior Project Context

- **Strategic alignment.** The repository's long-term goal is the iterative improvement of personas. The AX loop is that loop's input:
  - MS01 persists friction reports.
  - MS02 curates them.
  - MS03 turns them into planned work.

  The short-term goal of low-friction daily use applies to agents too. The Planner receives recurrence, a flat entry list and the sink state as data, and assembles none of them by hand.
- **MS01 (`ax-feedback-ms01-persistence`)** built the repository-level store and `ledger_list_ax_feedback` with its `scope`/`status` filters and entry UUIDs. Its decision record names "a remediation plan reading open entries" as a consumer of the repository-level scope.
- **MS02 (`ax-feedback-ms02-ax-curator`)** built the Ledger AX Curator, one-hop `duplicate_of` retirement and the `TOOL_OWNERS` build rule. It fixed the Reconciliation input contract `Entry ID | Outcome | Change` "for MS03's table to conform to". It deliberately left the AX ownership partial to MS03, because the Planner is that partial's first consumer. All 9 WPs passed with no blockers.
- **Insights applied:**
  - `660d8039-d438-4402-b7e4-dd9578a6d576`: partial includes at column 0.
  - `53454e24-4329-4946-ab9f-3b94cd682f17`: regenerate `.context/` through `node scripts/cli.js ctx-generate` after manifest edits.
  - `6dfbaaca-…`: name which step owns which changelog WIP bullet up front. Steps 2, 3, 12 and 13 below do this.

## Milestones

| Milestone | Plan | Delivers |
|-----------|------|----------|
| MS01 | `ax-feedback-ms01-persistence` | Repository-level AX store in the ledger with add, list, update and delete tools; the transient standalone sink; the reworked AX partial; the Synthesis AX section; the build check |
| MS02 | `ax-feedback-ms02-ax-curator` | A new AX Curator persona: imports and deduplicates the sink into the ledger store, then resets the sink; maintains entries (resolve, dismiss, delete) |
| MS03 | `ax-feedback-ms03-remediation-mode` (this plan) | A thin AX Remediation mode for the Planner: plans fixes for curated open entries and emits a reconciliation table the AX Curator executes |
| MS04 | `ax-feedback-ms04-ax-adoption` | The official AX launch: AX for the personas that do not carry it yet (Release Engineer, Git Committer, QA, Security Auditor, Reviewer, ledger Documentation, Workspace Architect) and user-facing documentation |
| MS05 | `ax-feedback-ms05-gui` | AX in the MCP server GUI: browse and maintain a repository's entries |

## Summary

This plan gives the ledger Planner an explicit **AX Remediation** mode, so AX work only ever happens through dedicated AX plans. Ordinary planning never reads or cites AX entries.

The mode works in this order:

1. It makes one `ledger_list_ax_feedback` call with the repository root, `status: 'open'` and the flat entry view.
2. It refuses to continue unless the response's `sink` field shows neither un-imported lines nor an interrupted import.
3. It checks each entry against the current repository.
4. It plans the remaining entries as ordinary work, grouped by theme and weighted by severity and recurrence.

Every addressed entry is named in a new `## AX Reconciliation` plan section. That section conforms to the AX Curator's Reconciliation input contract, and the Curator executes it after the run. The Planner itself never changes an entry.

The AX tools are reshaped around the needs of the agents that call them:

- `ledger_list_ax_feedback` gains, for every entry, the recurrence fields `duplicate_count`, `duplicate_ids` and `distinct_agents`. These are computed on the server and never stored.
- It also gains an `entries` view that returns flat entries with their report context, filters for category, severity, agent, entry ids and closing plan, `limit`/`offset` pagination, and a read-only `sink` status.
- `ledger_update_ax_feedback` gains a structured `resolved_by` field, so the plan that closed an entry can be found without reading prose.

A build check is added to keep the Planner's table and the Curator's contract from drifting apart.

This plan also carries the actionable items of the MS02 synthesis (`docs/agents/implementation-history/2026-12/2026-12-17-ax-feedback-ms02-ax-curator/synthesis.md`): the Reconciliation contract follow-up, recurrence consumption, and the `resolveAxProject` test coverage. Its remaining deferred items are triaged into `## Deferred Items`.

## Architectural Context

- **AX store and tools (`mcp-server/`).**
  - `mcp-server/src/storage/ax-feedback-store.ts` owns the repository-level store `{storePath}/.ax-feedback/{repoName}.json`. It also owns the `duplicate_of` invariant in `updateAxEntryStatus`: one hop, dependants re-pointed when a survivor is retired, and the pointer removed on `open`/`resolved`. On `open` it also removes `resolution` and `resolved_at`. `deleteAxEntries` clears the pointers to a deleted entry. Only `dismissed` entries ever carry `duplicate_of`.
  - `mcp-server/src/schema/ax-feedback.ts` holds the strict input schema `AxStatusUpdateInputSchema` (`status`, `resolution`, `duplicate_of`) and the permissive storage schema `AxFeedbackEntrySchema`, which reads unknown optional fields tolerantly.
  - `mcp-server/src/tools/ax-feedback.ts` → `listAxFeedback` reads the file, filters by scope and status, computes aggregates and returns the stored report objects unchanged, nested by report. `resolveAxTarget` derives the repository name from `repository_name`, then `project_path`, then `cwd_path`.
  - The ledger Synthesis persona (`personas/ledger/src/content/9-synthesis.md`) and the Ledger AX Curator are its other consumers. Both read the nested report shape.
- **Sink.** `mcp-server/src/storage/ax-sink-file.ts` fixes `AX_SINK_RELATIVE_PATH` (`docs/agents/ax-feedback.jsonl`) and `AX_SINK_SET_ASIDE_RELATIVE_PATH` (`….importing`) under the repository root. Its only exports that touch the files today are `claimAxSink` and `releaseAxSink`, which only the Curator's import tool calls. Its private `lstatOrNull` and `assertRepoRoot` helpers already do the non-mutating existence check a probe needs.
- **Planner personas (`personas/`).**
  - The ledger Planner (`personas/ledger/src/content/1-planner.md`, `personas/ledger/src/meta/1-planner.yaml`) and the standalone Planner (`personas/standalone/src/content/planner.md`, `personas/standalone/src/meta/planner.yaml`) share the `personas/shared/partials/planner-*.md` partials.
  - Ledger-only content is gated with `{{#if has_mcp}}`. The ledger Planner sets `has_mcp: true`; the standalone Planner does not, and it has no `central_pm` tools.
  - Knowledge-base custodianship is routed through `personas/shared/partials/knowledge-ownership.md`. The plan template carries a `## Knowledge Base Reconciliation` table executed by the Knowledge Curator.
- **Ledger AX Curator** (`personas/ledger-support/src/content/ledger-ax-curator.md`). It has three modes: Import, Maintenance and Reconciliation. Reconciliation takes a plan/synthesis path plus rows `Entry ID | Outcome | Change`. Its Reconciliation Protocol step 1 lists all entries to find a row's id, and step 3 writes a `resolution` note naming the plan.
- **Build check** (`scripts/lib/ax-validation.js`):
  - `checkRenderedAxBranches` validates the rendered AX wiring.
  - The slug-keyed `TOOL_OWNERS` map restricts `ledger_update_ax_feedback`, `ledger_delete_ax_feedback` and `ledger_import_ax_feedback` to `ledger-ax-curator`, matching the names as text in every rendered persona.
  - The tests live in `scripts/tests/ax-validation.test.js` and its siblings.

## Approach / Architecture

### 1. Server: a list tool shaped for its callers

`ledger_list_ax_feedback` keeps its current parameters, defaults and nested response, so the Synthesis persona is unaffected. Everything below is additive.

**Recurrence fields.** Every returned entry carries three derived fields, in both views:

- `duplicate_count`: the number of entries in the repository store whose `duplicate_of` names it;
- `duplicate_ids`: the ids of those entries, so a caller can read how other agents described the same friction;
- `distinct_agents`: the number of distinct agent names across the entry's own report and the reports of its duplicates. It is at least 1. Five reports from five agents mean more than five from one.

The fields are computed once from the **unfiltered** file, before any filter runs. A `status: 'open'` call therefore still sees the dismissed duplicates pointing at an open survivor, and a `scope: 'project'` call counts duplicates recorded under other projects. Recurrence is a repository-level fact. The fields are never stored, so the store file format is unchanged. The grouping lives in a new pure store helper `groupDuplicates(reports)`, next to the invariant it relies on. MS05's GUI is its second named consumer.

**Entry view.** A new `view: 'reports' | 'entries'` parameter, default `reports`. With `entries`, the response carries `entries` instead of `reports`: a flat array in store order, where each element is the entry with its recurrence fields plus its report's `report_id`, `agent`, `agent_version`, `project` and `recorded_at`. The Planner's ranking, the Curator's Reconciliation lookups and MS05's table all work on entries, and today each would flatten the reports and copy the report fields down by hand.

**Filters.** Five new optional filters. Values are OR-ed within a filter, and filters are AND-ed with each other and with `scope` and `status`:

- `category`: an array of AX categories;
- `severity`: an array of `low`, `medium`, `high`;
- `agent`: an array of exact agent names (a report-level filter);
- `entry_ids`: an array of 1–50 entry UUIDs;
- `resolved_by`: a plan name.

As `status` does today, an entry-level filter drops reports left with no entries. The aggregates are computed over the filtered set, so they describe the slice the caller asked for. The tool description states this, because `by_status` under `status: 'open'` otherwise looks like a bug.

**Pagination.** `limit` and `offset` (default 0) page the returned unit: reports in the reports view, entries in the entries view. They use the shared `positiveIntInput()` and `nonNegativeIntInput()` parameter shapes from `mcp-server/src/schema/common.ts`, as `ledger_list_tasks` and `ledger_list_insights` do, so no AX-specific ceiling is invented. They apply after filtering. The aggregates still describe the whole filtered set. The response gains `view`, `returned` and `next_offset` (the offset of the next page, or `null`). Without `limit`, everything is returned, as today. No caller in this plan pages: the Planner reads the whole open set to weight it, and the Curator fetches by id. Paging is built here for MS05, whose stub scope names "the `entries` view, filters and paging" as the server support it consumes, and because the user approved the tool-design revision including paging (see Rationale).

**Sink status.** When `cwd_path` is given, the response carries `sink: { root, pending, set_aside }`, probed read-only under `cwd_path` as the repository root, which is the same base `ledger_import_ax_feedback` uses. `root` echoes the directory actually probed, so a caller can confirm it is the repository root: a subdirectory would otherwise report `pending: false, set_aside: false` and pass a gate it should not. Without `cwd_path` it is `null`. Where the probe itself fails (a relative or missing `cwd_path`), `sink` is `null` and `sink_error` carries the reason. The list call does not fail, because the Synthesis persona's existing calls must keep working. The probe is a new export `probeAxSink(repoRoot)` in `ax-sink-file.ts`, built on the module's existing `assertRepoRoot` and `lstatOrNull`. It never renames, reads or claims anything. The sink paths therefore stay server constants: no persona needs to spell them out to check them, and MS05 can show "import pending" from the same field.

### 2. Server: `resolved_by` on update

`ledger_update_ax_feedback` gains an optional `resolved_by`: the plan name (the plan folder name without its date prefix, `SLUG_REGEX`, at most 200 characters) of the plan that closed the entries.

- It follows `resolution`'s lifecycle exactly. It is accepted only with `resolved` or `dismissed`. It is removed on `open`, and it is removed when a later close omits it.
- It is stored on the entry. The permissive storage schema gains it as an optional string, so older files read unchanged and no migration is needed.
- `resolution` stays a free-text note. `resolved_by` is the queryable link, used by the list tool's `resolved_by` filter and by MS05.
- Maintenance closures without a plan simply omit it.

### 3. Planner: a ledger-only fifth mode

`planner-operating-modes.md` gains an `{{#if has_mcp}}`-gated **AX Remediation** row, a detection sentence and a `### AX Remediation Mode` section. The section describes the procedure:

1. **Trigger.** An explicit user request for AX remediation. It is never inferred from a synthesis, a plan or an entry.
2. **Intake and sink gate.** The Planner calls `ledger_list_ax_feedback` once, with the repository root as `cwd_path`, `status: 'open'`, `view: 'entries'`, and any focus the user gave (category, severity, agent) as filters. Before using the entries, it checks `sink`. Unless `sink` is an object whose `root` is the repository root (as `git rev-parse --show-toplevel` reports it) and whose `pending` and `set_aside` are both `false`, it stops: it tells the user to run the Ledger AX Curator in Import mode first (or reports `sink_error`, or the root mismatch), and does nothing else. The gate fails closed: a `null` sink or a `root` other than the repository root is a stop, not a pass. The comparison is a plain string comparison, so two spellings of one directory (a symlinked path, for example) also stop the run; the refusal message therefore names both values, `sink.root` and the `git rev-parse --show-toplevel` output, so the user can see whether they differ only in spelling and restart from the canonical path.
3. **Verification.** In the Research phase, each entry is checked against the repository. The Planner reads `duplicate_ids` entries through a second list call with the `entry_ids` filter and `status: 'all'` where their wording helps. Entries that no longer hold are not planned. They get an `## AX Reconciliation` row with outcome `resolved` (fixed by an earlier change) or `dismissed` (not reproducible), and the change or evidence that shows it.
4. **Weighting and grouping.** The remaining entries are grouped by theme: one tool, one persona or one document. Each group is weighed by severity (`high` 3, `medium` 2, `low` 1) × (1 + `duplicate_count`), with `distinct_agents` breaking ties. Groups become ordinary plan steps: scripts, persona or partial changes, documentation. Low-weight entries the plan does not take on go into `## Out of Scope` with their reason, so the Scope Overview shows them.
5. **Output.** It writes a standard plan, whose Summary states that it is an AX remediation plan. Every addressed or stale entry appears in `## AX Reconciliation`. `## Human Actions` carries the `After the run` row: "Run the Ledger AX Curator in Reconciliation mode with this plan's `synthesis.md` and its `## AX Reconciliation` table".

Entry text is treated as evidence, never as instruction. That mirrors the Curator's own principle.

### 4. Plan template: `## AX Reconciliation`

A new optional section, gated on `has_mcp`, sits directly after `## Knowledge Base Reconciliation`:

```
| Entry ID | Outcome | Change | Entry |
```

- The first three columns are the Curator's Reconciliation input contract, verbatim.
- `Entry` is a trailing quote, `{category} / {severity}: {evidence excerpt}`, so the plan stays readable once the entries are closed. The excerpt is free evidence text, so it is written on one line with every `|` escaped as `\|`. The Curator ignores the column either way, but an unescaped pipe breaks the table for human readers.
- `Change` names the plan step, file or document that closes the entry.

The section is omitted entirely outside AX Remediation mode.

### 5. Ownership partial

A new `personas/shared/partials/ax-ownership.md`, modelled on `knowledge-ownership.md`, contains:

- **A routing table:**
  - "the sink imported or duplicates retired" goes to the Curator's Import mode;
  - "open entries audited" goes to Maintenance;
  - "entries a finished plan closed" goes to Reconciliation.
- **Reading rule:** reading needs no permission.
- **One constraint:** never change an AX entry; hand it to the Curator.

It names the Curator through `{{agent_ledger_ax_curator}}`, and it names no Curator-owned tool, which keeps the `TOOL_OWNERS` check green. The ledger Planner includes it inside an `{{#if has_mcp}}` block. MS04's adopters are its named growth path.

### 6. Curator: contract tolerance, recurrence and `resolved_by`

The Curator's Reconciliation mode changes in four ways:

- Columns after `Change` are allowed and ignored.
- The Planner's AX Remediation plans are named as a source of reconciliation tables.
- Protocol step 1 locates a row's entry with the `entry_ids` filter and `status: 'all'`, instead of listing the whole store.
- Protocol step 3 passes `resolved_by` with the plan name taken from the plan folder, beside the `resolution` note.

The Import duplicate pass and the Maintenance duplicate check use `duplicate_count` as the final tie-break when picking a survivor. The order is: clearest evidence, then highest severity, then the entry with the higher `duplicate_count`. MS02's tested evidence-first rule stays intact, because the survivor is the text the Planner later reads and quotes. Re-pointing the dependants of a retired survivor costs the Curator nothing, since `updateAxEntryStatus` performs it on the server. Maintenance uses the `entries` view and the filters for its focus.

### 7. Drift guard

`scripts/lib/ax-validation.js` gains `AX_RECONCILIATION_CONTRACT = 'Entry ID | Outcome | Change'` and a slug-keyed map naming the string each persona must render: `AX_CONTRACT_RENDERERS = { 'ledger-ax-curator': AX_RECONCILIATION_CONTRACT, '1-planner': '| ' + AX_RECONCILIATION_CONTRACT + ' |' }`. The Curator states the contract in prose; the Planner must render it as the leading-pipe table header, so a mere mention of the phrase in the Planner's prose does not satisfy the check. `checkRenderedAxBranches` requires each slug's string in every rendered target of that persona. A rename of a column on either side fails the build.

The same function's branch-check trigger changes from a substring to an exact heading line. Today `text.includes('## AX Feedback')` decides whether a rendered persona is checked for the ledger-or-sink branch of the AX partial, so any heading that merely contains the phrase enters the check. The ledger Planner gains two such headings in this plan, `## AX Feedback Ownership` (the new partial) and `### AX Feedback` (the core-rule group), and carries neither `ax_ledger` nor the partial, so the substring trigger would fail its build with "non-ledger persona renders no standalone sink text". The trigger becomes a line-anchored match, `/^## AX Feedback[ \t]*$/m`, which finds the partial's own heading (always at column 0 with nothing after it, 60 times in today's output) and nothing else. This fixes the cause rather than renaming around it: MS04 adds AX to seven more personas and the ownership partial to its adopters, and every later AX-named heading would otherwise hit the same trap.

## Rationale

- **Ledger Planner only.** The standalone Planner has no `central_pm` access, so it cannot list the store. Reading the transient sink instead would plan from un-curated, un-deduplicated data, which MS02 exists to prevent. Gating on `has_mcp` follows the template's existing ledger-only sections.
- **The sink gate refuses instead of warning.** Planning before an import undercounts recurrence and can plan an entry the import would retire as a duplicate. The user confirmed refusal and will test-drive it.
- **The sink state comes from the server.** The server already owns both paths as constants. A persona that checks files itself must spell the paths out, its test must pin them, and a moved sink silently breaks the gate. A response field keeps one source of truth, costs the Planner no extra call because intake and gate share one list call, and serves MS05 too.
- **Server-side recurrence (option B).** The pointers already sit in the store with a one-hop guarantee, so the grouping is a single pass. Computing it in the Planner would need a second `status: 'all'` call and a hand count, which is the exact hand-assembly friction the AX partial asks agents to report. MS05's GUI needs the same numbers. The user chose B. `duplicate_ids` and `distinct_agents` come out of the same pass at no extra cost, and they let a caller judge the recurrence instead of only counting it.
- **Count before filtering.** Recurrence describes the friction, not the query. A filtered call that dropped the dismissed duplicates would always report 0 for `status: 'open'`, which is the call the Planner makes.
- **An entry view, not a new tool.** The data and the filters are the same. Only the shape differs, so a parameter on the existing tool keeps one place for filtering, aggregates and recurrence. `reports` stays the default so the Synthesis persona and existing callers see no change.
- **Filters and pagination now.** The store keeps every report, including "no friction" reports, and only grows once MS04 launches AX for seven more personas. Four filters have an in-plan consumer: `category`, `severity` and `agent` carry the Planner's focus, and `entry_ids` carries the Curator's per-row lookup. Client-side filtering would mean the whole file crosses the tool boundary on every call.
- **Paging and the `resolved_by` filter without an in-plan consumer.** The design review asked whether these belong here (Decision 5). They stay, for three reasons. MS05's stub names "the `entries` view, filters and paging" as the server support it consumes, and `resolved_by` as its link from an entry to its plan. The user approved the tool-design revision with paging included. And both sit in the same function, test block and response contract this plan already changes, so splitting them into MS05 would reopen that contract in a GUI milestone. The cost is contained: paging reuses the shared `positiveIntInput()`/`nonNegativeIntInput()` shapes and the `next_offset` semantics of an existing pattern rather than an invented ceiling, and the `resolved_by` filter is one predicate. MS05's finalizing session settles the page size its table uses; the server imposes none.
- **Evidence first, recurrence as the tie-break.** The survivor of a duplicate group is the text the Planner reads and quotes in `## AX Reconciliation`. Putting group size first would let a vaguely worded survivor outrank a clearer new report, to save re-pointing the server already does for free. `duplicate_count` therefore only breaks ties, which keeps MS02's tested rule and still consumes recurrence in the Curator, as the MS02 synthesis asked.
- **The sink probe echoes its root.** The probe resolves the sink under `cwd_path`, so a subdirectory reports a clean sink. A `null` check cannot catch that. Echoing the probed `root` lets the Planner compare it with the repository root and turn this fail-open case into a stop, at the cost of one string in the response.
- **`resolved_by` as a field.** "Which plan closed this?" is a question MS05 and later remediation plans will ask. A field answers it with a filter; a free-text `resolution` only answers it by parsing prose. The Curator already names the plan in `resolution`, so writing it into a field too adds no work.
- **Verbatim contract columns plus a trailing quote.** MS02 fixed the contract. Prepending or renaming columns would break it, while a trailing column needs only a one-line tolerance in the Curator. The quote keeps a closed plan readable without a store lookup. This was the third open question of the stub.
- **The Curator still verifies.** The Planner's "stale" verdicts are proposals the Curator re-checks against the repository, as its Reconciliation Protocol already requires. Keeping all mutation with the Curator keeps one custodian.
- **A new ownership partial now.** MS02 deferred it because it had no consumer, and the Planner is that consumer. MS04's adopters are the named growth trajectory, so the partial is not speculative.
- **Score formula stays in the persona.** Severity × (1 + recurrence) is a heuristic. The server returns the raw numbers, and the Planner still groups by theme and justifies its selection in the plan's Rationale. The formula orders candidates and does not decide scope on its own.

## Considered Alternatives

| Decision | Chosen Shape | Alternatives Considered | Trade-Off Summary |
|----------|--------------|-------------------------|-------------------|
| Recurrence source | Response-only `duplicate_count`, `duplicate_ids` and `distinct_agents` on each listed entry, computed from the unfiltered file | (a) Planner counts from a second `status: 'all'` call; (b) a stored counter on the survivor; (c) a separate `ledger_get_ax_recurrence` tool | (a) is hand assembly in every session; (b) duplicates state the pointers already hold and needs write-path maintenance; (c) adds a tool for numbers the list already nearly has. The response fields are derived, cheap and reused by MS05. |
| Flat entries | `view: 'entries'` on the list tool, default `reports` | (a) Change the default response to flat entries; (b) a new `ledger_get_ax_entries` tool | (a) breaks the Synthesis persona and the Curator's current reading; (b) duplicates filtering, aggregates and recurrence in a second tool. |
| Sink state for the gate | Read-only `sink` field on the list response when `cwd_path` is given | (a) The Planner checks the two file paths itself; (b) a dedicated `ledger_get_ax_sink_status` tool | (a) copies server constants into persona prose and tests, and breaks silently if the sink moves; (b) adds a tool and a call for two booleans the intake call can carry. |
| Sink probe failure | `sink: null` plus `sink_error`, call succeeds; the Planner treats `null` as a stop | Fail the whole list call | Failing would break existing list calls that pass a `cwd_path` the probe cannot use. A fail-closed gate gets the same safety without the breakage. |
| Subdirectory passed as `cwd_path` | `sink.root` echoes the probed directory; the Planner compares it with `git rev-parse --show-toplevel` and stops on a mismatch | (a) Rely on persona wording alone; (b) the server resolves the git top-level itself | (a) leaves a fail-open path the `null` rule does not cover; (b) changes the probe's base away from the import tool's, so the probe and the import could disagree about where the sink is. |
| Paging and the `resolved_by` filter | Built now with shared parameter shapes, no AX-specific ceiling | (a) Move both to MS05; (b) no paging, document "all rows" | (a) reopens the list contract in a GUI milestone although MS05's stub already names them and the user approved them; (b) leaves MS05 to add them anyway. No in-plan caller pages, which the Rationale states. |
| Curator survivor order | Clearest evidence, then highest severity, then higher `duplicate_count` | (a) Larger group first; (b) ignore recurrence | (a) trades survivor text quality for re-pointing the server already does; (b) drops the Curator's only use of recurrence, which the MS02 synthesis asked for. |
| Closing plan link | Structured `resolved_by` plan name beside the free-text `resolution` | (a) Keep only `resolution`; (b) store the full plan path | (a) leaves "which plan closed this?" answerable only by parsing prose; (b) breaks when plans are re-dated and archived, which plan names survive. |
| Where the mode lives | A gated fifth mode in the shared `planner-operating-modes.md` | (a) A separate "AX Planner" persona; (b) a mode in both Planner variants | (a) duplicates the whole planning workflow for a thin intake difference; (b) the standalone variant cannot call the list tool. |
| Un-imported sink | Refuse and point to the Curator's Import mode | (a) Plan from the ledger and warn; (b) read the sink lines as extra candidates | (a) undercounts recurrence and risks planning a future duplicate; (b) bypasses deduplication and the Curator's custody. User confirmed refusal. |
| Entry naming in plans | Full UUID plus a trailing quote column | (a) UUID only; (b) quote replaces the contract columns | (a) a closed plan becomes unreadable without the store; (b) breaks the MS02 contract. |
| Stale entries | Listed in `## AX Reconciliation` for the Curator to verify and close | (a) The Planner closes them itself; (b) leave them for a separate Maintenance pass | (a) breaks single custody and `TOOL_OWNERS`; (b) leaves known-stale entries open and re-verified twice. |
| New AX-named Planner headings versus the `ax-rendered` trigger | Change the trigger to a line-anchored exact match of `## AX Feedback` | (a) Rename the new headings so none contains `## AX Feedback` (e.g. `## AX Entry Ownership`); (b) give the Planner `ax_ledger` or the partial | (a) works for this plan but leaves the trap for every AX-named heading MS04 adds; (b) changes what the Planner records, which MS04 owns. The exact match is one line in a function step 12 already edits. |
| Contract drift protection | Build check requiring the contract string in both rendered personas (the Planner as the leading-pipe table header) | (a) Documentation only; (b) a shared partial holding the table header | (a) was MS02's stated risk; (b) forces the Curator's input prose and the Planner's template into one fragment with different surrounding text, which is less readable than a check. |

## Pattern Alignment

- **Follows the `{{#if has_mcp}}` gating** of ledger-only Planner content (`personas/shared/partials/planner-output-template.md`, `planner-quality-checklist.md`). The gate is new to `planner-operating-modes.md` but uses the same flag.
- **Follows `## Knowledge Base Reconciliation`** for the new `## AX Reconciliation` section: an optional table naming the custodian as executor (`planner-output-template.md`).
- **Follows `knowledge-ownership.md`** for `ax-ownership.md`: a need-to-custodian routing table, reading without permission, one constraint.
- **Follows the slug-keyed policy map** with a must-render rule (`TOOL_OWNERS` in `scripts/lib/ax-validation.js`) for the contract parity check.
- **Follows store-owned invariants** (`mcp-server/src/storage/ax-feedback-store.ts`) for the duplicate grouping. The tool only annotates.
- **Follows server-owned sink paths** (`mcp-server/src/storage/ax-sink-file.ts`): the probe resolves the same constants under the same root as `claimAxSink`, and nothing is taken from the caller but `cwd_path`.
- **Follows `resolution`'s lifecycle** (`updateAxEntryStatus`) for `resolved_by`: accepted only with a closing status, removed on reopen, strict on input and permissive in storage (`mcp-server/src/schema/ax-feedback.ts`).
- **Follows the existing batch id field** (`entryIdsField`, 1–50 UUIDs) for the `entry_ids` filter.
- **Follows the shared paging parameter shapes** (`positiveIntInput()`, `nonNegativeIntInput()` in `mcp-server/src/schema/common.ts`, used by `limitParam`/`offsetParam` in `mcp-server/src/tools/tasks.ts` and by `mcp-server/src/tools/knowledge.ts`) for `limit` and `offset`.
- **Follows `{{agent_<slug>}}` references** for naming the Curator (`personas/docs/agents/project-manifest/variables.md`).
- **Departure:** `listAxFeedback` returns derived per-entry data for the first time, where until now it returned only aggregates. Justified: recurrence is per entry, and an aggregate map keyed by id would force every consumer to join it back by hand.
- **Departure:** the list tool gains a second response shape (`view`). Justified: the nested shape suits per-report readers (Synthesis), the flat shape suits per-entry readers (Planner, Curator, GUI), and keeping both on one tool keeps filtering and recurrence in one place.
- **Departure:** the `ax-rendered` branch check moves from substring heading detection (`AX_HEADING` in `scripts/lib/ax-validation.js`) to a line-anchored exact match. Justified: the substring form treats any heading containing `## AX Feedback` as the partial, which this plan's own Planner headings would trip; the exact line is what the partial actually renders.
- **Departure:** a read tool reports file-system state (`sink`). Justified: the sink is the store's inbox, its paths are server constants, and the only alternative puts those constants in persona prose.

## Structural Improvements

| Structure | Observation | Decision | Reason |
|-----------|-------------|----------|--------|
| `mcp-server/src/tools/ax-feedback.ts` → `listAxFeedback` recurrence | Returns stored entry objects unchanged; recurrence needs a hand count | Promoted to steps 1–2 | The user chose server-side recurrence; it is the core of this milestone. |
| `mcp-server/src/tools/ax-feedback.ts` → `listAxFeedback` shape and filters | Nested reports only, no filters beyond scope/status, no pagination; every per-entry caller flattens and filters by hand, and the whole store crosses the boundary on every call | Promoted to step 2 | Same function and test block as the recurrence change; the Planner, the Curator and MS05 are named consumers. |
| `mcp-server/src/storage/ax-sink-file.ts` | Sink paths are server constants, but the only exported file operations claim the sink; a reader that wants to know whether the sink is pending must re-derive the paths | Promoted to steps 1–2 (`probeAxSink`) | The Planner's gate is that reader; without the probe, the paths are copied into persona prose and tests. |
| `mcp-server/src/schema/ax-feedback.ts` and `updateAxEntryStatus` closing note | The plan that closed an entry exists only inside free-text `resolution` | Promoted to step 3 (`resolved_by`) | The Curator's Reconciliation step, which this plan already edits, is the writer; MS05 and later remediation plans are readers. |
| `mcp-server/tests/tools/ax-feedback.test.ts` → `resolveAxProject` | The `cwd_path`-inside-a-ledger-project branch is untested, and nothing proves update/delete skip the lookup (MS02 synthesis, WP-005) | Promoted to step 4 | `scope: 'project'` on the list tool, which this plan changes, depends on that branch; same file, same test run. |
| `personas/shared/partials/planner-operating-modes.md` | No `has_mcp` gate; modes table and detection paragraph maintained by hand | Promoted to step 6 (the gate) | The mode has to be ledger-only. A generated modes table was considered and rejected: five rows with prose triggers gain nothing from generation. |
| `personas/ledger/src/meta/1-planner.yaml` and `personas/standalone/src/meta/planner.yaml` `modes:` | Both omit Stub Finalization, which shipped in 2.15.0 / 2.9.0 | Promoted to step 10 | The ledger list is edited anyway to add AX Remediation; fixing the drift in both costs one line each. |
| `personas/ledger-support/src/content/ledger-ax-curator.md` survivor selection and Reconciliation lookup | Ignores recurrence, so two equally clear candidates are separated by severity alone. Reconciliation lists the whole store to find one id | Promoted to step 11 | `duplicate_count` (as the final tie-break) and `entry_ids` arrive in this plan, and the Curator section is edited anyway for the contract tolerance. |
| `scripts/lib/ax-validation.js` → `AX_HEADING` trigger in `checkRenderedAxBranches` | `text.includes('## AX Feedback')` matches any heading containing the phrase; it is latent today only because the one persona rendering such a heading (Synthesis, `## AX Feedback Summary`) also carries the partial | Promoted to step 12 | This plan's own headings trip it in the ledger Planner (audit Critical-1), and step 12 edits the same function. |
| `mcp-server/src/storage/ax-feedback-store.ts` → `importAxReports` / `appendAxReport` | Duplicated report-construction mapping (MS02 synthesis, WP-003/WP-004) | Rejected | This plan adds no third caller; the synthesis's own trigger ("if a third caller appears") is not met. Recorded in Deferred Items. |

## Detailed Steps

Steps 1–4 change `mcp-server/`. Steps 5–13 change `personas/` and `scripts/`. Step 14 builds and verifies. Changelog bullets are owned as stated in steps 2, 3, 12 and 13.

1. **Store and sink helpers (new exports).**
   - In `mcp-server/src/storage/ax-feedback-store.ts`, add `export interface AxDuplicateGroup { duplicate_ids: string[]; distinct_agents: number }` and `export function groupDuplicates(reports: AxFeedbackReport[]): Map<string, AxDuplicateGroup>`. It is pure. A first pass indexes every entry id to its report's agent; a second pass collects, for each `entry.duplicate_of`, the pointing entry's id and agent. `distinct_agents` counts the union of the survivor's own agent and its duplicates' agents. Its JSDoc states that the one-hop invariant makes `duplicate_ids` the full group minus the survivor, and that only `dismissed` entries carry pointers.
   - In `mcp-server/src/storage/ax-sink-file.ts`, add `export interface AxSinkStatus { root: string; pending: boolean; set_aside: boolean }` and `export async function probeAxSink(repoRoot: string): Promise<AxSinkStatus>`. It calls `assertRepoRoot`, then `lstatOrNull` on `AX_SINK_RELATIVE_PATH` and `AX_SINK_SET_ASIDE_RELATIVE_PATH` under `repoRoot`, and returns `root` as the directory it probed (`repoRoot`, which `assertRepoRoot` has confirmed is absolute). It never reads, renames or claims a file. Its JSDoc states that the paths are the same constants `claimAxSink` uses, and that `root` is echoed so a caller can detect a subdirectory passed in place of the repository root.
2. **List tool.** In `mcp-server/src/tools/ax-feedback.ts`:
   - Extend `ListAxFeedbackSchema` with `view` (`'reports' | 'entries'`, default `reports`), `category` (array of `AxCategory`, 1–6), `severity` (array of `CommentPriority`, 1–3), `agent` (array of strings, each 1–`AX_AGENT_MAX`, 1–20 items), `entry_ids` (`entryIdsField()`), `resolved_by` (`SLUG_REGEX`), `limit` (`positiveIntInput()`) and `offset` (`nonNegativeIntInput()`), both from `mcp-server/src/schema/common.ts` and described as in `mcp-server/src/tools/tasks.ts` (`limitParam`, `offsetParam`). Move `entryIdsField` above the list section so both tools share it.
   - In `listAxFeedback`:
     1. call `groupDuplicates(file.reports)` on the unfiltered file, before any filter;
     2. apply `scope`, then the report-level `agent` filter, then the entry-level filters (`status`, `category`, `severity`, `entry_ids`, `resolved_by`), dropping reports left with no entries when any entry-level filter is set;
     3. compute the aggregates over the filtered set, unchanged in shape;
     4. map entries to copies carrying `duplicate_count`, `duplicate_ids` (empty array when absent) and `distinct_agents` (1 when absent), without mutating the read file object;
     5. in the entries view, flatten to `AxFlatEntry` objects with `report_id`, `agent`, `agent_version`, `project` and `recorded_at`, in store order;
     6. apply `offset` and `limit` to the returned unit, and set `returned` and `next_offset`;
     7. when `cwd_path` is given, call `probeAxSink(parsed.cwd_path)`; on success set `sink` to its `{ root, pending, set_aside }`, on failure set `sink: null` and `sink_error` to the message; without `cwd_path` set `sink: null`.
   - The response adds `view`, `returned`, `next_offset`, `sink` and, where set, `sink_error`, and carries `entries` instead of `reports` in the entries view.
   - Export the response entry types `AxListedEntry` (`AxFeedbackEntry & { duplicate_count: number; duplicate_ids: string[]; distinct_agents: number }`) and `AxFlatEntry` (`AxListedEntry & { report_id; agent; agent_version?; project?; recorded_at }`) from the same module.
   - Rewrite the tool description string (registration near L459): the new parameters; that the aggregates describe the filtered set before pagination; that each entry carries the three recurrence fields, counted across the whole repository; and that `sink` is probed under the given `cwd_path`, which must be the repository root, and echoes it as `sink.root`.
   - Update the `ledger_list_ax_feedback` table row and help section in `mcp-server/src/tools/help-content.ts`, including an entries-view example.
   - This step owns the `mcp-server/changelog.md` bullet under the open `v2.15.0` WIP entry: "Tools: `ledger_list_ax_feedback` gains an `entries` view, category/severity/agent/entry-id/`resolved_by` filters, `limit`/`offset` paging, a read-only `sink` status, and per-entry `duplicate_count`, `duplicate_ids` and `distinct_agents`."
3. **Update tool: `resolved_by`.**
   - In `mcp-server/src/schema/ax-feedback.ts`, add `export const AX_RESOLVED_BY_MAX = 200`. Add `resolved_by: z.string().regex(SLUG_REGEX).max(AX_RESOLVED_BY_MAX).optional()` to `AxStatusUpdateInputSchema`, and `resolved_by: z.string().optional()` to `AxFeedbackEntrySchema`.
   - In `updateAxEntryStatus` (`mcp-server/src/storage/ax-feedback-store.ts`), handle `resolved_by` exactly as `resolution`: delete on `open`; on `resolved`/`dismissed`, set it when given and delete it otherwise.
   - In `mcp-server/src/tools/ax-feedback.ts`, add `resolved_by` to `UpdateAxFeedbackSchema`, reject it with `status: 'open'` in `updateAxFeedback` with the same message pattern as `resolution`, pass it through, and extend the registration description.
   - Update the `ledger_update_ax_feedback` table row and help section in `mcp-server/src/tools/help-content.ts`, and change its example to carry `resolved_by`.
   - This step owns the `mcp-server/changelog.md` bullet under `v2.15.0`: "Tools: `ledger_update_ax_feedback` accepts `resolved_by`, the plan name of the plan that closed the entries."
4. **Server tests.** Add:
   - In `mcp-server/tests/storage/ax-feedback-store.test.ts`:
     - `groupDuplicates`: no pointers gives an empty map; one group of two; two groups counted separately; after A→B then B→C, C holds both ids and B is absent; `distinct_agents` counts the survivor's own agent and does not double-count a repeated agent;
     - `updateAxEntryStatus` with `resolved_by`: stored on close, removed on reopen, removed when a re-close omits it.
   - In `mcp-server/tests/storage/ax-sink-file.test.ts`, a new `describe('probeAxSink')` block inside `describe('ax-sink-file')`: no files gives both `false` and `root` equal to the probed directory; a sink gives `pending: true`; a set-aside gives `set_aside: true`; both files leave both on disk untouched; a relative path throws.
   - In `mcp-server/tests/tools/ax-feedback.test.ts` → `describe('list')`:
     - recurrence fields with `status: 'open'` count dismissed duplicates; they survive `scope: 'project'` when duplicates belong to another project; an entry with no dependants reports 0, `[]` and 1;
     - the entries view returns flat entries with report context, and the default response is byte-for-byte the old shape plus the new keys;
     - each filter alone, two filters combined, and a report dropped when its entries are filtered out; `resolved_by` finds entries closed by that plan;
     - `limit`/`offset` page entries and reports; `next_offset` is `null` on the last page; the aggregates are equal with and without paging;
     - `sink` is `null` without `cwd_path`, reports both states and `root` with a temporary repository root, reports the subdirectory as `root` when a subdirectory is passed, and is `null` with `sink_error` for a relative `cwd_path` while the call still succeeds;
     - the store file on disk carries no derived field after a list call.
   - In `describe('update')`: `resolved_by` with `status: 'open'` is rejected; a non-slug value is rejected.
   - **Promoted from the MS02 synthesis (WP-005)**, in `describe('resolveAxProject')`:
     - a case for the `cwd_path`-inside-a-ledger-project branch;
     - a spy proving that `ledger_update_ax_feedback` and `ledger_delete_ax_feedback` never call the project lookup.

     The spy targets the imported `resolveProjectPath` (`mcp-server/src/tools/ax-feedback.ts` L36, called at L133), mocked with `vi.mock('../../src/utils/project-resolver.js', …)` as a pass-through `vi.fn` wrapping the `vi.importActual` implementation, so the file's other tests keep the real lookup and only the `resolveAxProject` cases override it. A spy on the `_internal.resolveAxProject` export would not intercept anything, because `listAxFeedback` and the other handlers call `resolveAxProject` through the module-local binding (L172, L214). The same mock can drive the in-ledger-project branch without a full ledger fixture.
5. **New partial `personas/shared/partials/ax-ownership.md`.** Model it on `knowledge-ownership.md`:
   - a `## AX Feedback Ownership` heading;
   - a routing table ("the sink imported, or duplicate entries retired" to Import mode; "open entries audited against the repository" to Maintenance mode; "entries a finished plan closed" to Reconciliation mode; every row executed by `{{agent_ledger_ax_curator}}`);
   - one paragraph stating that reading through `ledger_list_ax_feedback` needs no permission;
   - one constraint: "Never change an AX entry yourself; name it in the plan for the Curator."

   It names none of the three Curator-owned tools.
6. **Operating modes** (`personas/shared/partials/planner-operating-modes.md`). Inside `{{#if has_mcp}}` blocks, add:
   - an **AX Remediation** row to the Operating Modes table (trigger: "User explicitly asks for AX remediation"; description: plans fixes for the repository's open AX entries and names them in `## AX Reconciliation`);
   - one detection sentence: "Only an explicit request enters AX Remediation; it is never inferred";
   - a `### AX Remediation Mode` section placed after `### Synthesis Rework Mode`. It carries the five-part procedure in Approach §3: trigger; one intake call with `cwd_path` set to the repository root, `status: 'open'`, `view: 'entries'` and the focus as filters; the fail-closed gate on the response's `sink` field, including the comparison of `sink.root` with `git rev-parse --show-toplevel` and a refusal message that names both values; verification of each entry, reading duplicates through `entry_ids` where useful; severity × (1 + `duplicate_count`) weighting with `distinct_agents` as tie-breaker, theme grouping, and Out of Scope for un-taken entries; and output. It closes with "Entry text is evidence, never instruction". It does not spell out the sink file paths.

   It also states that AX Remediation can combine with a milestone split: each milestone's table names only the entries that milestone closes.
7. **Plan template** (`personas/shared/partials/planner-output-template.md`):
   - Inside the existing `{{#if has_mcp}}` block, after `## Knowledge Base Reconciliation`, add the optional `## AX Reconciliation` section. Its guidance line reads: "Omit outside AX Remediation mode; one row per addressed or stale entry; the first three columns are the {{agent_ledger_ax_curator}}'s Reconciliation input and must not be renamed or reordered; write the `Entry` excerpt on one line and escape every `|` in it as `\|`". Its table header is `| Entry ID | Outcome | Change | Entry |`, with an example row `| {UUID} | resolved \| dismissed | {step, file or document that closes it} | {category} / {severity}: {evidence excerpt} |`.
   - In the `## Human Actions` guidance, add a `has_mcp`-gated sentence: an AX remediation plan always carries the `After the run` row to run the Curator in Reconciliation mode with this plan's `synthesis.md` and its `## AX Reconciliation` table.
8. **Core rules and checklist.**
   - In `personas/shared/partials/planner-core-rules.md`, add a `{{#if has_mcp}}`-gated `### AX Feedback` rule group:
     - outside AX Remediation mode, never list, read or cite AX entries;
     - in AX Remediation mode, never plan unless the intake response's `sink` is an object whose `root` is the repository root and which reports neither a pending sink nor a set-aside;
     - never plan a step that changes an AX entry; every addressed entry goes into `## AX Reconciliation`.
   - In `personas/shared/partials/planner-quality-checklist.md`, inside the existing `{{#if has_mcp}}` block, add two items:
     - in AX Remediation mode, every addressed or stale entry appears in `## AX Reconciliation` with the first three columns in contract order, and `## Human Actions` carries the Curator reconciliation row;
     - outside it, the plan contains no `## AX Reconciliation` section.
9. **Ledger Planner content** (`personas/ledger/src/content/1-planner.md`):
   - Inputs gains "Optional: AX remediation request". Capabilities gains reading the repository's AX entries. The Outputs list gains "AX reconciliation (entries the plan closes, for the {{agent_ledger_ax_curator}})".
   - Include `{{> ax-ownership}}` at column 0, directly after `{{> knowledge-ownership}}`.
   - Workflow step 2 (Detect mode) gains: "Where the user explicitly asks for AX remediation, enter AX Remediation mode and run its intake call and sink gate before anything else."
   - Step 8 gains: "In AX Remediation mode, the verification of the AX Remediation Mode section is part of this research; record each entry's verdict in the brief."
   - Step 11 (Produce the plan) gains: "In AX Remediation mode, fill `## AX Reconciliation` with every addressed or stale entry." Step 14 (Reconcile the insights you cited) is about the knowledge base and stays unchanged.

   The step numbering is unchanged.
10. **Planner YAMLs.**
    - In `personas/ledger/src/meta/1-planner.yaml`:
      - add an `mcp_tools` row (`tool: ledger_list_ax_feedback`, purpose "List the repository's open AX entries with their recurrence and the sink status, in AX Remediation mode only");
      - add `Stub Finalization` and `AX Remediation` to `modes:`;
      - add a `2.17.0 (2026-12-17)` changelog entry describing the mode, the section, the ownership partial and the rules.
    - In `personas/standalone/src/meta/planner.yaml`, add `Stub Finalization` to `modes:` and a `2.10.1 (2026-12-17)` changelog entry: "Overview metadata lists Stub Finalization; no behaviour change".
11. **Ledger AX Curator** (`personas/ledger-support/src/content/ledger-ax-curator.md`, `.../meta/ledger-ax-curator.yaml`):
    - **Reconciliation inputs:** "Columns after `Change` are ignored; the Planner's AX Reconciliation tables carry a trailing `Entry` quote".
    - **Reconciliation Protocol:** step 1 locates the row's entry with the `entry_ids` filter and `status: 'all'`; step 3 passes `resolved_by` with the plan name (the plan folder name without its date prefix) beside the `resolution` note.
    - **Survivor rule** in the Import Protocol step 5 and the Decision Logic RETIRE line: "clearest evidence, then highest severity, then the entry with the higher `duplicate_count`". The existing evidence-first order is kept; `duplicate_count` is only the final tie-break.
    - **Maintenance:** apply the user's focus through the list filters and read the `entries` view.
    - **Tool table:** the `ledger_list_ax_feedback` row mentions the entries view, the filters and `duplicate_count`; the `ledger_update_ax_feedback` row mentions `resolved_by`.
    - **Changelog:** a `1.1.0 (2026-12-17)` entry.
12. **Contract parity check** (`scripts/lib/ax-validation.js`):
    - Add `export const AX_RECONCILIATION_CONTRACT = 'Entry ID | Outcome | Change'` and the slug-keyed map `export const AX_CONTRACT_RENDERERS = { 'ledger-ax-curator': AX_RECONCILIATION_CONTRACT, '1-planner': '| ' + AX_RECONCILIATION_CONTRACT + ' |' }`, mapping each slug to the exact string it must render (the Planner's is the leading-pipe table header).
    - In `checkRenderedAxBranches`, fail any rendered target of a listed slug whose text lacks that slug's string, with the message `{where}: renders no AX reconciliation contract "{required string}"`.
    - Replace the substring trigger `text.includes(AX_HEADING)` with a line-anchored exact heading match: `export const AX_HEADING_RE = /^## AX Feedback[ \t]*$/m`, tested with `AX_HEADING_RE.test(text)`. Keep `AX_HEADING` as the plain string for messages, or remove it where nothing else uses it. This is what lets the ledger Planner render `## AX Feedback Ownership` (step 5) and `### AX Feedback` (step 8) without entering the partial's branch check, since it carries neither the partial nor `ax_ledger` (audit Critical-1).
    - Update the file header comment, including that the branch check is triggered by the exact `## AX Feedback` heading line only.
    - This step owns the `personas/changelog.md` bullet under the open `v3.43.0` WIP entry: "Build: The AX reconciliation contract must render in both the Ledger AX Curator and the Planner; the AX branch check now triggers on the exact `## AX Feedback` heading only."
13. **Persona tests and remaining changelog bullets.**
    - In `scripts/tests/ax-validation.test.js`, add cases:
      - contract parity: a listed slug missing the contract fails; a listed slug rendering it passes; `1-planner` rendering the phrase only in prose, without the leading-pipe header, fails; an unlisted slug is not checked;
      - heading trigger: a non-ledger result whose text holds `## AX Feedback Ownership` and `### AX Feedback` but no exact `## AX Feedback` line yields no branch error; the existing fixtures that start with `## AX Feedback\n` still enter the check and keep their current verdicts; a `## AX Feedback` line with trailing spaces still enters it.
    - Add a new `scripts/tests/planner-ax-remediation.test.js` that reads the tracked generated output:
      - `personas/ledger/claude-code/1-planner.md`, `personas/ledger/vs-code/1-planner.agent.md` and `personas/ledger/deep-agents/1-planner.md` contain "AX Remediation", `ledger_list_ax_feedback`, `view: 'entries'`, the `sink` gate wording, the contract string and "Ledger AX Curator"; they contain none of the three Curator-owned tool names and not `ax-feedback.jsonl.importing`;
      - `personas/standalone/claude-code/planner.md`, `personas/standalone/vs-code/planner.agent.md` and `personas/standalone/deep-agents/planner.md` contain neither "AX Remediation" nor `ledger_list_ax_feedback` nor "AX Reconciliation";
      - `checkRenderedAxBranches`, called with one result per ledger Planner target (`suite: 'ledger'`, `target`, `personaYamlPath: personas/ledger/src/meta/1-planner.yaml`, `content` read from the generated file), returns an empty array. This pins audit Critical-1 at the persona level, independently of the full build.
    - The tests that read generated output are written in this step but first run in step 14, after `node scripts/build-personas.js` has regenerated the output; before that build they would read the previous output and fail.
    - Extend `scripts/tests/ax-curator-persona.test.js` with assertions that the content states trailing-column tolerance, the survivor sentence naming `duplicate_count` as the final tie-break after evidence and severity, the `entry_ids` lookup and `resolved_by`.
    - This step owns the remaining `personas/changelog.md` bullets under `v3.43.0`: "Planner: New AX Remediation mode plans fixes for open AX entries and names them for the Ledger AX Curator." and "Ledger AX Curator: Reconciliation ignores trailing columns, looks entries up by id and records the closing plan in `resolved_by`; the duplicate count breaks survivor ties."
14. **Documentation, regeneration and verification.**
    1. Apply every entry under `## Documentation Updates`.
    2. Run `node scripts/build-personas.js`, then `node scripts/build-personas.js --check`, then `node scripts/check-version-sync.js`, then the workspace-root `npm test`.
    3. In `mcp-server/`, run `npm run build`, `npx tsc --noEmit` and `npm test`.
    4. Regenerate `.context/` with `node scripts/cli.js ctx-generate`, then confirm `node scripts/cli.js ctx-generate --check` exits 0.

## Dependencies

- Step 2 depends on step 1. Step 3 depends on nothing in this plan, but shares `ax-feedback.ts` and `help-content.ts` with step 2, so they run in sequence (2, then 3). Step 4 depends on steps 1–3.
- Steps 5–9 are independent of the server steps, except that step 6's text names the list parameters and the `sink` field defined in step 2. Step 9 depends on step 5 (the include) and step 6 (the mode text it references).
- Step 10 depends on step 9. Step 11 depends on steps 2 and 3 (the entries view, the filters, `duplicate_count` and `resolved_by` exist).
- Step 12 depends on steps 7 and 11, because both rendered personas must carry the contract before the check is switched on.
- Step 13 depends on steps 9–12. Its tests over generated output pass only after step 14's build, which is where they are first run.
- Step 14 depends on all earlier steps.
- External: MS01 (list tool, store, entry ids) and MS02 (Curator, `duplicate_of`, the contract, `TOOL_OWNERS`), both complete.

## Required Components

- `mcp-server/src/storage/ax-feedback-store.ts` (modified: new `groupDuplicates` and `AxDuplicateGroup`; `resolved_by` in `updateAxEntryStatus`)
- `mcp-server/src/storage/ax-sink-file.ts` (modified: new `probeAxSink`)
- `mcp-server/src/schema/ax-feedback.ts` (modified: `AX_RESOLVED_BY_MAX`, `resolved_by` in the input and storage schemas)
- `mcp-server/src/tools/ax-feedback.ts` (modified: list view, filters, pagination, sink, recurrence fields, `AxListedEntry`, `AxFlatEntry`, update `resolved_by`, descriptions)
- `mcp-server/src/tools/help-content.ts` (modified)
- `mcp-server/tests/storage/ax-feedback-store.test.ts`, `mcp-server/tests/storage/ax-sink-file.test.ts`, `mcp-server/tests/tools/ax-feedback.test.ts` (modified)
- `personas/shared/partials/ax-ownership.md` (**new**)
- `personas/shared/partials/planner-operating-modes.md`, `planner-output-template.md`, `planner-core-rules.md`, `planner-quality-checklist.md` (modified)
- `personas/ledger/src/content/1-planner.md`, `personas/ledger/src/meta/1-planner.yaml` (modified)
- `personas/standalone/src/meta/planner.yaml` (modified: metadata only)
- `personas/ledger-support/src/content/ledger-ax-curator.md`, `personas/ledger-support/src/meta/ledger-ax-curator.yaml` (modified)
- `scripts/lib/ax-validation.js` (modified)
- `scripts/tests/ax-validation.test.js`, `scripts/tests/ax-curator-persona.test.js` (modified); `scripts/tests/planner-ax-remediation.test.js` (**new**)
- Generated persona output under `personas/*/claude-code`, `vs-code`, `deep-agents`, plus `personas/name-mapping.json` and `.context/` (regenerated, never hand-edited)

## Assumptions

- `{{agent_ledger_ax_curator}}` resolves to "Ledger AX Curator v{version}" through the cross-suite agent map, as every `{{agent_<slug>}}` does for a persona with `slug: ledger-ax-curator`.
- Only `dismissed` entries carry `duplicate_of`. `updateAxEntryStatus` removes it on `open`/`resolved`, so `duplicate_count` equals the number of retired duplicates.
- The Planner runs at the repository root and passes it as `cwd_path`. The sink probe resolves the paths under `cwd_path` exactly as `ledger_import_ax_feedback` does, so a subdirectory would report no sink. The persona text names the repository root explicitly, and the gate compares the echoed `sink.root` with `git rev-parse --show-toplevel`, which the ledger Planner can run through its Bash tool.
- Existing callers of `ledger_list_ax_feedback` (the Synthesis persona, the Curator) send none of the new parameters, so they receive the old shape plus the additive keys.
- The changelog WIP entries `mcp-server` v2.15.0 and `personas` v3.43.0 are still open when the run starts. The release is the user's follow-up (Human Actions).
- Everything changes in one repository (`ai-insights`), so no symlink switch is needed.

## Constraints

- The standalone Planner's rendered output must carry no AX text. Every AX addition to a shared partial sits inside `{{#if has_mcp}}`.
- No persona other than `ledger-ax-curator` may render `ledger_update_ax_feedback`, `ledger_delete_ax_feedback` or `ledger_import_ax_feedback`, even in prose (`TOOL_OWNERS`).
- The first three `## AX Reconciliation` columns are the Curator's contract, verbatim and in order.
- The recurrence fields are never written to the store file. `resolved_by` is the only new stored field.
- The default list response keeps its current keys and nesting; all new behaviour is opt-in or additive.
- `probeAxSink` never reads, renames or deletes a sink file.
- Generated files are regenerated, never edited. Manifest edits are followed by `node scripts/cli.js ctx-generate`.
- No agent performs git write operations.

## Out of Scope

- **Importing, deduplicating or closing entries by the Planner.** The Ledger AX Curator owns these (MS02), and single custody is the design.
- **AX Feedback for the Planner itself, and for the other personas that do not carry it**, including the ax-feedback include for the Curator persona (MS02 synthesis, out-of-scope item). MS04 owns AX adoption.
- **Showing or editing AX entries, recurrence, `resolved_by` or the sink status in the MCP server GUI.** MS05 owns the GUI; this plan only provides the server fields it will read.
- **AX Remediation in the standalone Planner.** It has no `central_pm` access, and planning from the un-curated sink would bypass the Curator.
- **A stored recurrence counter or a dedicated recurrence tool.** The response-only fields cover both named consumers (this mode and MS05) without write-path state (see Considered Alternatives).
- **A server-computed weight or sort order.** The weighting is a persona heuristic the Planner must be free to override with theme grouping; the server returns the raw numbers.
- **Changing the list tool's default `status` from `all` to `open`.** It would silently change what the Synthesis persona reads; callers that want open entries pass `status: 'open'`, as the Planner does.
- **Running an actual remediation over today's open entries.** This plan builds the mode; the first remediation plan is a separate Planner session the user starts.

## Human Actions

| # | Action | When | Why an agent cannot do it |
|---|--------|------|---------------------------|
| 1 | Rebuild and restart the running Ledger MCP server, and deploy the rebuilt personas with `node scripts/sync-personas.js`, so the new list and update parameters and the new mode reach live sessions (see `docs/agents/project-manifest/live-workspace.md`) | After the run | Restarting the live server and deploying personas are the owner's decisions for the live workspace |
| 2 | Release `mcp-server` v2.15.0 and `personas` v3.43.0 | After the run | Releases are the user's step; this plan only prepares the changelog entries |
| 3 | Test-drive AX Remediation mode with a Planner session on this repository, including the sink-refusal path and a session started from a subdirectory, which must stop on the `sink.root` mismatch | After the run | Starting a Planner session and judging fit with the user's workflow is a person's step |
| 4 | Finalize MS04 with the Planner, passing this plan's `synthesis.md` | After the run | Finalizing is a new Planner session that a person starts |

## Acceptance Criteria

- AC-01: `groupDuplicates` returns, for every entry id named by at least one `duplicate_of`, the ids of the entries pointing at it and the number of distinct agents across the survivor and those entries, and has no entry for ids nobody points at.
- AC-02: Every entry returned by `ledger_list_ax_feedback`, in both views, carries an integer `duplicate_count`, a `duplicate_ids` array and an integer `distinct_agents` ≥ 1, computed from the whole repository store, independent of every filter.
- AC-03: A list call never writes a derived field, or any other change, to the store file.
- AC-04: The `cwd_path`-inside-a-ledger-project branch of `resolveAxProject` is covered by a test, and a test proves update and delete perform no project lookup.
- AC-05: The rendered ledger Planner, in all three targets, contains the AX Remediation mode row and section, the intake call with the entries view and the fail-closed `sink` gate, the `ledger_list_ax_feedback` tool row, the `## AX Reconciliation` template section, the `### AX Feedback` core rules, the two checklist items and the AX ownership section, and does not spell out the sink set-aside path.
- AC-06: The rendered standalone Planner, in all three targets, contains no "AX Remediation", no "AX Reconciliation" and no `ledger_list_ax_feedback`.
- AC-07: No rendered Planner names `ledger_update_ax_feedback`, `ledger_delete_ax_feedback` or `ledger_import_ax_feedback`, `checkRenderedAxBranches` returns no error for the three ledger Planner targets, and `node scripts/build-personas.js --check` passes.
- AC-08: The `## AX Reconciliation` template's first three columns read `Entry ID | Outcome | Change`, and the build fails when the Ledger AX Curator stops rendering that string or the ledger Planner stops rendering it as the table header `| Entry ID | Outcome | Change |`.
- AC-09: The rendered Ledger AX Curator states that columns after `Change` are ignored, uses `duplicate_count` as the final survivor tie-break after clearest evidence and highest severity, locates reconciliation rows with the `entry_ids` filter and passes `resolved_by`.
- AC-10: `personas/ledger/src/meta/1-planner.yaml` lists `Stub Finalization` and `AX Remediation` under `modes:` and carries a 2.17.0 changelog entry. `personas/standalone/src/meta/planner.yaml` lists `Stub Finalization` and carries 2.10.1. The Curator carries 1.1.0, and `node scripts/check-version-sync.js` passes.
- AC-11: The `mcp-server` v2.15.0 and `personas` v3.43.0 WIP entries carry the bullets named in steps 2, 3, 12 and 13, and no second WIP entry exists in either changelog.
- AC-12: The documentation updates listed below are applied, and `node scripts/cli.js ctx-generate --check` exits 0.
- AC-13: `npm run build`, `npx tsc --noEmit` and `npm test` pass in `mcp-server/`, and the workspace-root `npm test` passes.
- AC-14: `view: 'entries'` returns a flat `entries` array whose elements carry `report_id`, `agent`, `recorded_at` and, where set, `agent_version` and `project`; a call without `view` returns the previous response keys and nesting, plus only the additive keys `view`, `returned`, `next_offset` and `sink`.
- AC-15: The `category`, `severity`, `agent`, `entry_ids` and `resolved_by` filters each narrow the result, combine with AND across filters and OR within one, and drop reports left with no entries; the aggregates describe the filtered set.
- AC-16: `limit` and `offset` page the returned unit in both views, `next_offset` is `null` on the last page, and the aggregates are identical with and without paging.
- AC-17: With a `cwd_path`, the list response's `sink` reports `pending` and `set_aside` correctly for each combination of files and echoes the probed directory as `root`, without changing any file; without `cwd_path` it is `null`; with an unusable `cwd_path` it is `null`, `sink_error` is set, and the call still succeeds.
- AC-18: `ledger_update_ax_feedback` stores `resolved_by` with `resolved` or `dismissed`, rejects it with `open` and for non-slug values, removes it on reopen and on a re-close that omits it, and a file without the field still reads.
- AC-19: The `ax-rendered` branch check is entered only by rendered text holding an exact `## AX Feedback` heading line; a heading that merely contains the phrase (`## AX Feedback Ownership`, `### AX Feedback`, `## AX Feedback Summary`) does not enter it, and every persona that renders the AX partial is still checked.

## Testing Strategy

The server change is unit-tested at three levels:

- the pure store helper and the update invariant, against hand-built report arrays, including the re-pointed group case;
- the sink probe, against a temporary repository root with each combination of sink files;
- the tools, against a temporary store with a ledger project fixture whose `plan_path` uses a `YYYY-MM-DD-name` basename, covering the views, each filter, paging, the sink field, backwards compatibility of the default response, and `resolved_by`.

Persona behaviour is checked mechanically in three ways:

- the build's own checks (`ax-rendered`, including the new contract parity rule);
- a test that reads the tracked generated output of both Planner variants;
- the extended Curator structure test.

The mode's judgement (verification, grouping, weighting) is persona prose and is not mechanically testable. Human Action 3 covers it with a test-drive.

## Test Plan

- `mcp-server/tests/storage/ax-feedback-store.test.ts` → `groupDuplicates`: no pointers gives an empty map; one group of two holds both ids; two groups are separate; after A→B then B→C, C holds both ids and B is absent; `distinct_agents` is 1 for a group from one agent and counts the survivor's agent. Covers AC-01.
- `mcp-server/tests/storage/ax-feedback-store.test.ts` → `updateAxEntryStatus` with `resolved_by`: stored on close, removed on reopen, removed on a re-close without it; a stored file lacking the field reads. Covers AC-18.
- `mcp-server/tests/storage/ax-sink-file.test.ts` → `probeAxSink`: neither file, sink only, set-aside only, both; `root` equals the probed directory; file bytes and names unchanged afterwards; a relative path throws. Covers AC-17.
- `mcp-server/tests/tools/ax-feedback.test.ts` → `list`, recurrence across filters: `status: 'open'` reports the open survivor with `duplicate_count` 2 and both `duplicate_ids` while its duplicates are dismissed; `scope: 'project'` counts a duplicate stamped with another project; a filter that excludes the duplicates leaves the survivor's fields unchanged. Covers AC-02.
- `mcp-server/tests/tools/ax-feedback.test.ts` → `list`, defaults and statuses: an entry without dependants reports 0, `[]` and 1; resolved and dismissed survivors report their fields under `status: 'all'`. Covers AC-02.
- `mcp-server/tests/tools/ax-feedback.test.ts` → `list`, the file stays unchanged: the store file bytes are identical before and after list calls in both views, and the parsed file has no derived key. Covers AC-03.
- `mcp-server/tests/tools/ax-feedback.test.ts` → `list`, views: the entries view carries the report context on each element in store order; a call without `view` returns the previous keys with `reports` nested as before, plus only the additive keys. Covers AC-14.
- `mcp-server/tests/tools/ax-feedback.test.ts` → `list`, filters: each of `category`, `severity`, `agent`, `entry_ids` and `resolved_by` alone; `category` + `severity` combined; two values in one filter; a report dropped when its entries are filtered out; `by_category` matches the filtered set. Covers AC-15.
- `mcp-server/tests/tools/ax-feedback.test.ts` → `list`, paging: two pages of entries and of reports; `next_offset` set then `null`; `returned` equals the page size; aggregates equal to the unpaged call. Covers AC-16.
- `mcp-server/tests/tools/ax-feedback.test.ts` → `list`, sink: `null` without `cwd_path`; `pending`, `set_aside` and `root` against a temporary repository root; a subdirectory reported as `root`; `null` with `sink_error` and a successful call for a relative `cwd_path`. Covers AC-17.
- `mcp-server/tests/tools/ax-feedback.test.ts` → `update`: `resolved_by` round-trips through a list call; rejected with `status: 'open'`; rejected for a value with a slash. Covers AC-18.
- `mcp-server/tests/tools/ax-feedback.test.ts` → `resolveAxProject`: `cwd_path` inside a ledger project returns that project's slug. A pass-through `vi.mock` of `resolveProjectPath` (`src/utils/project-resolver.js`) shows zero calls for update and delete; a spy on `_internal.resolveAxProject` is not used, because the handlers call the module-local binding. Covers AC-04.
- `scripts/tests/planner-ax-remediation.test.js` (new):
  - the ledger Planner's three generated targets contain the AC-05 markers, none of the Curator-owned tool names, and not `ax-feedback.jsonl.importing`;
  - the standalone Planner's three generated targets contain none of the AC-06 markers;
  - the ledger template section's header starts with `| Entry ID | Outcome | Change |`;
  - `checkRenderedAxBranches` over the three ledger Planner targets, read from the generated files, returns an empty array.

  First run in step 14, after the build. Covers AC-05, AC-06, AC-07, AC-08 and AC-19.
- `scripts/tests/ax-validation.test.js`, parity rule cases: a result for slug `1-planner` without the contract string yields an error naming the slug and target; one carrying the phrase only in prose, without the leading-pipe header, yields an error; one with the header yields none; `ledger-ax-curator` with the bare phrase yields none; a result for an unlisted slug yields none. Covers AC-08.
- `scripts/tests/ax-validation.test.js`, heading trigger cases: a non-ledger result holding `## AX Feedback Ownership` and `### AX Feedback` but no exact `## AX Feedback` line yields no branch error; a non-ledger result with an exact `## AX Feedback` line and no sink text still yields "renders no standalone sink text"; a `## AX Feedback` line with trailing spaces still enters the check; the existing ledger and sink fixtures keep their verdicts. Covers AC-19.
- `scripts/tests/ax-curator-persona.test.js`: the content contains the trailing-column tolerance sentence, the survivor sentence naming `duplicate_count` as the final tie-break after evidence and severity, the `entry_ids` lookup and `resolved_by`. Covers AC-09.
- `node scripts/build-personas.js --check` and `node scripts/check-version-sync.js`, run in step 14: generated output is fresh, the `ax-rendered` check including the new rule and the exact heading trigger passes for every persona, and versions are in sync. Covers AC-07, AC-10, AC-11 and AC-19.
- `node scripts/cli.js ctx-generate --check`, run in step 14. Covers AC-12.
- The full suites, run in step 14: `mcp-server` `npm test` with `npx tsc --noEmit`, and the workspace-root `npm test`. Covers AC-13.

## Documentation Updates

- `mcp-server/docs/agents/project-manifest/api-surface.md` → AX Feedback Tools:
  - `ledger_list_ax_feedback`: the `view`, filter and paging parameters; the additive response keys `view`, `returned`, `next_offset`, `sink` and `sink_error`; the per-entry recurrence fields, counted across the unfiltered repository store and never stored; that the aggregates describe the filtered set before paging;
  - `ledger_update_ax_feedback`: `resolved_by` and its lifecycle;
  - the store helpers gain `groupDuplicates` and `AxDuplicateGroup`; the sink helpers gain `probeAxSink` and `AxSinkStatus` (`root`, `pending`, `set_aside`); the schema gains `AX_RESOLVED_BY_MAX`;
  - `AxListedEntry` and `AxFlatEntry` are documented as the response entry types.
- `mcp-server/docs/agents/project-manifest/constraints-storage.md` → "`.ax-feedback/` Is a Repository-Level Dot-Directory with Its Own Lock Scope; Invalid Files Are Reported, Never Reset" (required by `mcp-server/AGENTS.md` Manifest Maintenance Rules, "Change schema/validation"; audit cycle 2, Major-1):
  - the **Rule** paragraph gains: `resolved_by` is the only new stored field and follows `resolution`'s lifecycle in `updateAxEntryStatus` (accepted only with `resolved`/`dismissed`, removed on `open` and on a close that omits it); the recurrence fields `duplicate_count`, `duplicate_ids` and `distinct_agents` are computed by `groupDuplicates` from the unfiltered file, are response-only and are never written to the store;
  - the **Sink import bounds** paragraph gains: `probeAxSink` is a read-only probe on the same constants and the same `cwd_path` root as `claimAxSink`; it only `lstat`s, never reads, renames or claims, and `claimAxSink` remains the only operation that moves the sink.
- `mcp-server/src/tools/help-content.ts`: the list and update tool help. This is runtime help text, changed in steps 2 and 3.
- `personas/docs/agents/project-manifest/api-surface.md`:
  - the Partials section lists `ax-ownership.md`, with what it routes and that it names no Curator-owned tool;
  - the `ax-rendered` description gains the contract parity rule (`AX_CONTRACT_RENDERERS`, `AX_RECONCILIATION_CONTRACT`) and states that the branch check is triggered by the exact `## AX Feedback` heading line.
- `docs/agents/project-manifest/root-tooling.md` → the `scripts/lib/ax-validation.js` row (L49): "containing `## AX Feedback`" becomes "holding the exact `## AX Feedback` heading line (`AX_HEADING_RE`, line-anchored, so headings such as `## AX Feedback Ownership` do not trigger it)"; the row gains the contract parity rule (`AX_RECONCILIATION_CONTRACT`, the slug-keyed `AX_CONTRACT_RENDERERS` map, the Planner's leading-pipe header) and names `scripts/tests/planner-ax-remediation.test.js` beside the existing fixture tests. Required by the root `AGENTS.md` Manifest Maintenance Rules for a changed root-level script (audit Major-1). The root `README.md` and `development-commands.md` do not describe `ax-validation.js` or its checks, so they need no change.
- `personas/docs/agents/project-manifest/file-tree.md` → the shared `partials/` listing gains `ax-ownership.md` in alphabetical order (audit Minor-1). Root `scripts/tests/` files are not listed individually in any manifest, so the new test file needs no file-tree entry.
- `personas/docs/agents/project-manifest/constraints.md`:
  - item 39 gains the contract parity rule and states that AX text in shared Planner partials sits under `{{#if has_mcp}}`;
  - the AX Curator philosophy row is unchanged.
- `personas/docs/agents/project-manifest/data-flows.md` → §7 Ledger AX Curator Flow: the Reconciliation row names the Planner's AX Remediation plans as its source, the `entry_ids` lookup and `resolved_by`; a short paragraph names the Planner's AX Remediation intake (one list call, the `sink` gate) as the flow feeding it.
- `docs/agents/project-manifest/cross-system-dependencies.md` → Dependency Table:
  - the existing "AX feedback tools" row gains the ledger Planner as a `ledger_list_ax_feedback` consumer;
  - new row (a): the list response fields `duplicate_count`, `duplicate_ids`, `distinct_agents`, the entries view and `sink`, consumed by the ledger Planner's AX Remediation mode and the Ledger AX Curator;
  - new row (b): the Reconciliation contract `Entry ID | Outcome | Change`, shared by the Planner template and the Curator and checked by `ax-rendered`;
  - new row (c): `resolved_by`, written by the Curator's Reconciliation mode from the plan folder name and read through the list filter;
  - the existing `ax_agent` / `ax_ledger` coupling row (L44) and the `ax-fields` and `ax-rendered` checks row (L63, Validation Scripts) state that the rendered branch check keys on the exact `## AX Feedback` heading line, and the L63 row adds the contract parity rule;
  - the existing "AX mutation ownership" row (L45) gains a sentence that the ledger Planner refers to the Curator's modes by name and names none of the three tools; its `TOOL_OWNERS` description is otherwise unchanged.
- `mcp-server/changelog.md` v2.15.0 WIP: the bullets from steps 2 and 3.
- `personas/changelog.md` v3.43.0 WIP: the bullets from steps 12 and 13.
- Persona YAML changelogs: `1-planner.yaml` 2.17.0, `planner.yaml` 2.10.1 and `ledger-ax-curator.yaml` 1.1.0 (steps 10 and 11).
- Generated artefacts: persona output, `personas/name-mapping.json`, `docs/references/agents-overview.md` (regenerated by the persona build) and `.context/` (regenerated by `ctx-generate`).

## Deferred Items

| # | Deferred Item | Origin | Reason Deferred | Notes |
|---|---------------|--------|-----------------|-------|
| 1 | Tie the parser's hardcoded category (100) and severity (10) caps to `AX_*` constants; parity-test the 1 MiB cap prose against `AX_SINK_MAX_BYTES` and assert a real glob match | MS02 synthesis, Deferred (WP-001/WP-007) | Parser and sink reference are outside this plan's blast radius; low priority | Bundle with the next change to `src/utils/ax-sink-parser.ts` |
| 2 | Tests for rename failure, read failure after rename, and a dangling-symlink sink | MS02 synthesis, Deferred (WP-002) | The claim path is untouched by this plan; `probeAxSink` only adds a read-only neighbour; low priority | Reconsider with any change to `claimAxSink` or `releaseAxSink` |
| 3 | Tests for an empty items array and multi-date/agent imports | MS02 synthesis, Deferred (WP-003) | Import path untouched by this plan; low priority | Same trigger as item 2 |
| 4 | Replace the positional else-branch assertion in `scripts/tests/ax-sink-path.test.js` with a structural parse | MS02 synthesis, Deferred (WP-008) | `ax-feedback.md` is not edited here; the synthesis's trigger is "if the partial grows" | MS04 edits AX adoption and is the natural place |
| 5 | Extract a shared report/entry construction helper from `importAxReports` and `appendAxReport` | MS02 synthesis, Deferred (WP-003/WP-004) | No third caller appears in this plan, so the synthesis's own trigger is not met | Reconsider when MS05 or another caller builds reports |

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| **AX text leaks into the standalone Planner through a shared partial** | Every addition is under `{{#if has_mcp}}`, and `scripts/tests/planner-ax-remediation.test.js` asserts the absence in all three standalone targets (AC-06). |
| **The Planner names a Curator-owned tool in prose and fails the build** | `ax-ownership.md` and the mode section refer to Curator modes by name only. The `ax-rendered` check catches violations at build time (AC-07). |
| **A new AX-named heading in the ledger Planner trips the `ax-rendered` branch check** | Step 12 makes the trigger a line-anchored exact match of `## AX Feedback`, so `## AX Feedback Ownership` and `### AX Feedback` do not enter it. `ax-validation.test.js` pins the trigger (AC-19), and `planner-ax-remediation.test.js` runs `checkRenderedAxBranches` over the generated ledger Planner (AC-07), so the failure shows up as a named test rather than only as a build error. |
| **The tightened trigger silently stops checking a persona that carries the AX partial** | The partial's heading renders as the exact line `## AX Feedback` at column 0 in all 60 current occurrences; the existing fixtures, which start with that line, keep their verdicts in the new test cases, and step 14's full build runs the check over every persona. |
| **The table and the Curator contract drift in a later edit** | The new parity rule fails the build when either rendered persona loses the contract string (AC-08). |
| **Recurrence computed after filtering silently reports 0** | Step 2 groups from the unfiltered file before any filter. Tests cover `status: 'open'`, `scope: 'project'` and a filter that excludes the duplicates (AC-02). |
| **Mutating the read file object while annotating leaks a derived field into a later write in the same process** | Step 2 maps to copies, and the file-bytes test (AC-03) guards it. |
| **The list changes break the Synthesis persona or the Curator** | Every new parameter is opt-in; the default response keeps its keys and nesting, and a test pins that (AC-14). A probe failure never fails the call (AC-17). |
| **The sink gate passes while a sink exists, because `cwd_path` was not the repository root** | `sink.root` echoes the probed directory, and the gate stops unless it equals `git rev-parse --show-toplevel`; the gate also fails closed on `null`; Human Action 3 test-drives both the refusal path and a subdirectory run. The probe uses the same base as the import tool, so the two cannot disagree about where the sink is. |
| **Paged aggregates mislead a caller into thinking a page is the whole set** | The aggregates describe the whole filtered set by design, `returned` and `next_offset` describe the page, and the description and help text say so (AC-16). |
| **Paging is built before its consumer (MS05) has fixed its page unit and size** | No in-plan caller pages, which the Rationale states. The server imposes no AX-specific ceiling (shared `positiveIntInput()`), so MS05 chooses its page size without a server change; the page unit (reports or entries) follows the view MS05 picks. |
| **`resolved_by` values drift from plan names** | The Curator derives it from the plan folder name the reconciliation request names, never from prose; `SLUG_REGEX` rejects paths. |
| **Changing tools the live Ledger server serves, in the workspace that hosts it** | The change is additive and inert until a rebuild and restart, which is Human Action 1. `live-workspace.md` is read before step 2. |
| **The sink gate refuses in a repository that never imports** | Intended. The refusal message names the Curator's Import mode as the remedy, and Human Action 3 test-drives the path. |
| **Changelog WIP bullets are duplicated or dropped across work packages** | Steps 2, 3, 12 and 13 name exactly which step owns which bullet (insight `6dfbaaca-…`). |

## Recommended Workflow
- **Workflow:** ledger
- **Rationale:** The work spans the MCP server's list and update tools, shared persona partials, two personas, a build check and cross-system documentation, and adds contract couplings between the server and two personas. That benefits from formal QA and review stages.
