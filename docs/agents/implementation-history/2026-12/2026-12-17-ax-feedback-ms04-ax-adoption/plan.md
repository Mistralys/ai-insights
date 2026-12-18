# Plan — AX Feedback MS04: AX Adoption

## Plan Audit Cycles
- Audits: 1 (Sonnet 5.5 ×1) — Plan Auditor v1.15.0
- Architectural Reviews: 1 (Sonnet 5.5 ×1) — Plan Architect Reviewer v2.7.0

## Prior Project Context

- **Strategic alignment:** the mid-term vision asks for better end-user documentation now that the repository is public. The launch guide in step 8 serves that directly. The long-term "Personas First" goal is served by giving every repository-working persona the same friction channel.
- **MS01–MS03 outcomes:** MS01 shipped the store, the sink, the partial and the `ax-fields`/`ax-rendered` checks; MS02 the Ledger AX Curator and `ledger_import_ax_feedback`; MS03 the Planner's AX Remediation mode, the list-tool filters, paging, sink status and `resolved_by`. All three exit gates were green.
- **MS03 sequencing lesson:** changes to the build check go first so intermediate builds stay green. Step 1 applies it.
- **MS03 synthesis:** this plan carries the actionable items of `ax-feedback-ms03-remediation-mode`'s `synthesis.md` (see steps 1, 7 and 9, and Deferred Items).
- **Insight 660d8039** (partial includes at column 0) is followed by every new include.
- **CTX is fully retired** in this project, so this plan has no CTX step. Insights 53454e24 and a7adbb64, which described the removed `ctx-generate` command, were deleted by the Ledger Knowledge Curator on 2026-12-17 at the user's request.

## Milestones

| Milestone | Plan | Delivers |
|-----------|------|----------|
| MS01 | `ax-feedback-ms01-persistence` | Repository-level AX store in the ledger with add, list, update and delete tools; the transient standalone sink; the reworked AX partial; the Synthesis AX section; the build check |
| MS02 | `ax-feedback-ms02-ax-curator` | A new AX Curator persona: imports and deduplicates the sink into the ledger store, then resets the sink; maintains entries (resolve, dismiss, delete) |
| MS03 | `ax-feedback-ms03-remediation-mode` | A thin AX Remediation mode for the Planner: plans fixes for curated open entries and emits a reconciliation table the AX Curator executes |
| MS04 | `ax-feedback-ms04-ax-adoption` (this plan) | The official AX launch: AX for the personas that do not carry it yet (Release Engineer, Git Committer, QA, Security Auditor, Reviewer, ledger Documentation, Workspace Architect) and user-facing documentation |
| MS05 | `ax-feedback-ms05-gui` | AX in the MCP server GUI: browse and maintain a repository's entries |

## Summary

AX started as a trial in ten personas and has proven its value. This milestone is the official launch. It extends AX to seven more personas: the five remaining ledger pipeline roles (QA, Security Auditor, Reviewer, Release Engineer, Documentation), which record through `ledger_add_ax_feedback`, and the Git Committer and Workspace Architect, which append to the standalone sink. It adds a build check that every includer's workflow actually points at the AX section, and it publishes a user guide to AX. Gate roles keep verdict findings strictly in their own reports; AX carries only friction. The plan also carries the actionable follow-ups of the `ax-feedback-ms03-remediation-mode` synthesis: a CRLF-tolerant heading trigger, small MCP server test and JSDoc gaps, and a verification pass over the manifest mentions of the list tool.

## Architectural Context

- **Shared partial** `personas/shared/partials/ax-feedback.md` emits `## AX Feedback`, branches on `ax_ledger` (ledger tool vs. sink `docs/agents/ax-feedback.jsonl`), and already contains the `### Sub-agent AX Blocks` relay rule and the "never record a verdict-affecting finding" constraint.
- **Build checks** in `scripts/lib/ax-validation.js`, registered in `scripts/build-personas.js` as `ax-fields` and `ax-rendered`. `validateAxFieldsInDirs()` discovers includers itself by scanning the `ledger`, `standalone` and `ledger-support` meta/content pairs, so adding a persona needs no list edit. `AX_HEADING_RE = /^## AX Feedback[ \t]*$/m` (L43) gates the rendered-branch check.
- **Adoption recipe** (`personas/docs/agents/project-manifest/constraints.md` rule 39): include `{{> ax-feedback}}`, set `ax_agent`; for a ledger role also `ax_ledger: true` and a `ledger_add_ax_feedback` row in `mcp_tools`; point a workflow step at the section.
- **Reference includers:** `personas/ledger/src/content/3-developer.md` (include at L127 before `## Strict Constraints`; step 6 `**AX Feedback:**` after the Repeat loop, before the handoff) and `personas/standalone/src/content/documentation-curator.md` (one AX step per mode workflow).
- **Server side:** the AX schema's `agent` is a free string (`mcp-server/src/schema/ax-feedback.ts` L94) and the orchestrator holds no per-role tool list, so no server or orchestrator code changes are needed for the new reporters.
- **Persona versions** come from the top changelog line in each meta YAML; `node scripts/check-version-sync.js` validates them. The personas module collects changes under `## v3.43.0 - **WIP; UNRELEASED**` in `personas/changelog.md`.

## Approach / Architecture

1. **Build check first.** Make the heading trigger CRLF-tolerant and add a new `ax-step` rule to the `ax-fields` check: every includer's content must contain at least one numbered workflow step `**AX Feedback:**`. Every current includer already satisfies both, so the build stays green, and every persona added afterwards is checked from its first commit. The rule deliberately checks presence, not per-mode coverage: a multi-mode persona with a step in only one mode still passes, and per-mode coverage for the Workspace Architect is pinned by the adoption test instead (see Considered Alternatives and Risks). The includer discovery `validateAxFieldsInDirs()` performs is extracted into an exported `discoverAxIncluders()`, so the adoption test can reuse it for a manifest drift guard.
2. **Ledger roles** take the recipe unchanged. For each, the AX step goes after the "Repeat … until WAIT" step and before the handoff, so one report covers the whole session, as for the Developer. For the three gate roles, the AX step adds one role-specific sentence that sends verdict findings back to the role's own reporting channel (pipeline comments / observations) and keeps AX for friction only. The include sits before `## Strict Constraints` where the persona has one, and before `## Workflow` otherwise (QA, Documentation), matching the Synthesis precedent.
3. **Standalone roles** take the sink branch. The Git Committer gets two constraint changes: a carve-out allowing the sink append, and an explicit rule never to stage the sink, which protects repositories that lack the ignore rule. The Workspace Architect gets an AX step in each of its three mode workflows (not in Session Entry, which has no handoff) and relays its sub-agents' AX lines under the partial's existing rule; three of its dispatched owners (Documentation Curator, README Curator, Changelog Curator) are includers.
4. **Bookkeeping** in one pass: per-persona changelog lines and version bumps, the personas WIP changelog bullets, and the manifest tables that enumerate includers. The includer row in `api-surface.md` states its count, and the adoption test asserts that count against the discovered includer set, so the next adopter who forgets the row fails a test instead of leaving the manifest stale.
5. **User guide** `docs/references/ax-feedback-guide.md` (new) explains the full loop — report, store or sink, Curator import and curation, Planner remediation, Curator reconciliation — and how a consumer repository enables the sink ignore rule. It links to the existing sink reference instead of restating its format.
6. **MS03 follow-ups** are small, in the blast radius of the AX feature, and ride along as two steps.

## Rationale

- **Seven personas, no more, at launch.** These are the personas that work in a repository and finish with a handoff, which is where friction is observed. The remaining candidates (Planner, Project Manager, Claude Coordinator, ledger-support personas, the other standalone personas) each have a reason to wait, recorded in Deferred Items, and adopting any of them later is one recipe application that the new `ax-step` rule will check.
- **No opt-out switch.** Recording is already optional per session, and the block costs one MCP call or one line. A persona-level or server-side switch would add a configuration surface with no current consumer; it is recorded under Considered Alternatives.
- **AX step after the Repeat loop** keeps one report per session for agents that process several WPs, the shape the Synthesis AX section and the Curator's deduplication already assume.
- **The `ax-step` rule** is justified by the current growth: the includer count goes from 10 to 17 in this plan, and an include without a workflow step renders a section nobody reaches. The partial's text alone cannot enforce it.
- **Presence, not per-mode coverage, in the `ax-step` rule.** The real failure the rule targets is an include with no step at all, which renders a section nobody reaches. A per-mode count would need parsing of three different mode-heading styles for a gap that only multi-mode personas have; for those, the gap is accepted and stated, and the adoption test pins the one multi-mode persona this plan adds. The existing multi-mode includers (Documentation Curator, Changelog Curator, Dependency Curator) already carry one step per mode and are not re-pinned here.
- **A count-based drift guard** for the includer row. A generator would add a tracked generated artefact for one table cell. Matching prose names against `ax_agent` values cannot work, since `ax_agent` is not unique (`Developer` appears in both suites) and the row uses display names. The count is the one name-independent invariant, and its consumer is the next adoption, which the Deferred Items already anticipate.
- **A dedicated guide** rather than README text keeps the README a landing page; the README links to the guide from its Learn More table, where every other guide sits.

## Considered Alternatives

| Decision | Chosen Shape | Alternatives Considered | Trade-Off Summary |
|----------|--------------|-------------------------|-------------------|
| Launch boundary | The seven named personas | All personas at once; the seven plus Planner and PM | All-at-once includes personas whose sessions are planning or routing dialogue where friction is mostly already visible to the user; the seven cover every persona that changes or verifies repository content, and later additions are cheap. |
| Opt-out | None; recording stays optional per session | Persona-level `ax_enabled` flag; server-side off switch in config | Both switches need a consumer and documentation, and nobody has asked to turn AX off; the optional record already avoids noise. |
| AX placement in gate roles | After the Repeat loop, once per session, with a findings-vs-friction sentence | Inside each verification pass, before `ledger_complete_pipeline` | Per-pass reporting would multiply reports per session and invite mixing findings into AX, which the partial forbids. |
| Workflow-step enforcement | New `ax-step` rule in the existing `ax-fields` check: at least one numbered step | A per-mode count check; an ordering assertion that the step precedes the handoff; no check | A per-mode check needs workflow parsing for three different heading styles; an ordering assertion depends on handoff formats that differ between ledger (`AGENT:`/`STATUS:` block inside `{{#if}}` branches) and standalone personas. "At least one step" catches the real failure (no step at all). Accepted gap: a multi-mode persona passes with a step in one mode only; the Workspace Architect's per-mode coverage is pinned by the adoption test, and a generic per-mode check is a Deferred Item. |
| Includer list in manifest prose | Hand-edited row that states its count, guarded by an adoption-test count assertion | Hand edit without a guard; a generated includer table; a name-matching test | Unguarded prose drifts on the next adoption; a generator adds a tracked artefact for one cell; name matching fails because `ax_agent` is not unique and the row uses display names. The count assertion is one test reusing the build check's own discovery. |
| Sink in Git Committer repositories | Explicit "never stage the sink" rule | Rely on the gitignore rule | Consumer repositories may lack the rule; the committer is the one agent that could leak the sink into history. |
| User docs location | New guide in `docs/references/`, linked from README | A README section; extending the sink reference | The sink reference is a format spec for a single file; the README is a landing page; the guide is the only place the whole loop fits. |
| CRLF tolerance | `\r?` before `$` in `AX_HEADING_RE` | Normalising line endings before the check | Normalising touches every rendered text; the regex change is local and covers Windows builds (cross-platform goal). |

## Pattern Alignment

- Follows the adoption recipe in `personas/docs/agents/project-manifest/constraints.md` rule 39 for all seven personas.
- Follows `personas/ledger/src/content/3-developer.md` for include position and the post-Repeat AX step; follows `personas/ledger/src/content/9-synthesis.md` for including before `## Workflow` where there is no constraints section.
- Follows `personas/standalone/src/content/documentation-curator.md` for one AX step per mode workflow.
- Follows the slug-free, discovery-based design of `scripts/lib/ax-validation.js`; the new rule reuses `validateAxFields()`'s inputs and adds no persona list, and the extracted `discoverAxIncluders()` keeps one discovery routine for both the build check and the drift guard.
- Follows the real-fixture pattern of `mcp-server/tests/utils/project-resolver.test.ts` (L169–L232) for the cwd_path resolution test in step 7.
- Follows the changelog-line wording of `personas/standalone/src/meta/developer.yaml` (sink) and `personas/ledger/src/meta/3-developer.yaml` (ledger).
- Follows the `docs/references/` guide pattern with a README Learn More link.
- Departure: the gate roles' AX step carries one extra sentence beyond the standard wording. Justified because only those roles produce verdict findings, and the partial's generic constraint does not name where their findings go.

## Structural Improvements

| Structure | Observation | Decision | Reason |
|-----------|-------------|----------|--------|
| `scripts/lib/ax-validation.js` `AX_HEADING_RE` | `$` with `/m` leaves a trailing `\r` on CRLF output, so the branch check would silently skip a persona | Promoted to step 1 | One-character fix on a check this plan relies on for seven new personas; matches the cross-platform goal. |
| `scripts/lib/ax-validation.js` `validateAxFields()` | Nothing verifies that an includer's workflow points at the AX section | Promoted to step 1 | The includer count grows from 10 to 17 here; the rule prevents a silently unreachable section. |
| `personas/standalone/src/content/git-committer.md` Strict Constraints | "No code modifications" forbids the sink append; no rule keeps the sink out of commits in repositories without the ignore rule | Promoted to step 4 | Both are prerequisites for the committer to carry AX safely. |
| Gate-role workflows (QA, Security Auditor, Reviewer) | No role-specific statement separating verdict findings from AX friction | Promoted to step 2 | The AX step is the narrowest place to state it. |
| `scripts/lib/ax-validation.js` `validateAxFieldsInDirs()` | Discovers includers internally but returns only errors, so no other caller can reuse the discovery | Promoted to step 1 | The drift guard in step 6 needs the discovered set; extracting `discoverAxIncluders()` keeps a single discovery routine instead of a second scan in the test. |
| `personas/docs/agents/project-manifest/api-surface.md` L662 | Includer list maintained in prose; L542, L581 and L592–L604 name subsets, and nothing detects a missed edit | Promoted to steps 6 and 1 (updated, kept as prose, row states its count, count guarded by the adoption test) | A generator would add a tracked generated artefact for one table cell and is rejected as disproportionate. A count assertion is a name-independent guard for the full row; the subset mentions stay hand-kept, since they differ in kind (ledger-only, per-agent) and have no single invariant to assert. |
| `mcp-server/tests/tools/ax-feedback.test.ts` L120 | One-shot `resolveProjectPath` stub bypasses the real resolver | Promoted to step 7 | MS03 follow-up; the pass-through spy already allows a real fixture without changing the mock. |
| `mcp-server/tests` project `.meta.json` writers | Three local copies of a meta writer (`tests/utils/project-resolver.test.ts` L170, `tests/tools/project-lifecycle-multi-store.test.ts` L38, `tests/gui/run-log-server.test.ts` L109); step 7 would add a fourth | Rejected | Extracting a shared helper would edit three test files this plan otherwise does not touch, outside its blast radius. Step 7 writes its fixture locally, following the project-resolver pattern; the extraction is a Deferred Item. |
| `mcp-server/src/storage/ax-sink-file.ts` `probeAxSink` JSDoc | Does not state that `pending`/`set_aside` are true for any existing path | Promoted to step 7 | MS03 follow-up; the guide in step 8 describes sink status, so the source comment must match. |
| `mcp-server` `listAxFeedback` (about 140 lines) | Candidate for filter/aggregate/paging helper extraction | Rejected | Growth-triggered; MS05 (GUI) is the milestone that would grow it. Carried in Deferred Items for the MS05 finalization. |

## Detailed Steps

1. **Harden the AX build check (from the MS03 synthesis, WP-009 Reviewer).**
   - In `scripts/lib/ax-validation.js`, change `AX_HEADING_RE` to `/^## AX Feedback[ \t]*\r?$/m` and update the header comment (L17).
   - Add a new rule to `validateAxFields()`: when the content includes `{{> ax-feedback}}`, it must contain at least one line matching `^\s*\d+\.\s+\*\*AX Feedback:\*\*` (comments stripped first, as for the include). Report it under the `ax-fields` check with a message naming the persona and the expected step. State in the function's JSDoc that the rule checks presence only, and that per-mode coverage in multi-mode personas is not enforced.
   - Extract the suite walk of `validateAxFieldsInDirs()` (L118–L136) into a new exported `discoverAxIncluders(suites, options)` that returns one record per persona whose comment-stripped content includes `{{> ax-feedback}}`: `{ yamlFile, metaPath, contentPath, yamlText, contentText }`. `validateAxFieldsInDirs()` keeps its signature and behaviour: it still validates every meta/content pair (non-includers too, since a stray `ax_agent` without the include is an error), so the extraction shares the directory walk through a private pair iterator and `discoverAxIncluders()` filters that walk by the include.
   - Extend `scripts/tests/ax-validation.test.js` (see Test Plan).
   - Run the persona build and `--check`; every existing includer must pass unchanged.
2. **AX for the ledger gate roles: QA, Security Auditor, Reviewer.** Depends on 1.
   - Meta (`personas/ledger/src/meta/4-qa.yaml`, `5-security-auditor.yaml`, `6-reviewer.yaml`): `ax_agent` equal to `role` (`QA`, `Security Auditor`, `Reviewer`), `ax_ledger: true`, and an `mcp_tools` row `- tool: ledger_add_ax_feedback` / `purpose: "Record this session's AX Feedback report once, at the AX Feedback step."`.
   - Content: include `{{> ax-feedback}}` at column 0 — before `## Workflow` in `4-qa.md` (no constraints section), before `## Strict Constraints` in `5-security-auditor.md` and `6-reviewer.md`.
   - Workflow: insert `**AX Feedback:**` after the Repeat step and renumber the handoff step (QA 7→8 and its three target variants; Security Auditor 7→8; Reviewer 8→9). The step text is the standard sentence plus: "Verdict findings and observations stay in the pipeline record (see **Decision Logic**); AX covers only friction with your own tools, instructions, inputs and environment."
3. **AX for the ledger Release Engineer and Documentation.** Depends on 1.
   - Meta (`7-release-engineer.yaml`, `8-documentation.yaml`): `ax_agent: Release Engineer` / `ax_agent: Documentation`, `ax_ledger: true`, the `mcp_tools` row as in step 2.
   - Content: include before `## Strict Constraints` in `7-release-engineer.md`, before `## Workflow` in `8-documentation.md`.
   - Workflow: AX step after the Repeat step (Release Engineer 9→10 handoff, Documentation 8→9), standard sentence. The Release Engineer's Changelog Curator dispatch (step 5) is covered by the partial's Sub-agent AX Blocks rule; no extra text.
4. **AX for the Git Committer (sink).** Depends on 1.
   - Meta `personas/standalone/src/meta/git-committer.yaml`: `ax_agent: Git Committer`.
   - Content `personas/standalone/src/content/git-committer.md`: include before `## Strict Constraints`; AX step between step 10 (Confirm) and the Handoff (11→12).
   - Strict Constraints: amend **No code modifications** to permit appending to `docs/agents/ax-feedback.jsonl` at the AX step; add **Never stage the AX sink** — `docs/agents/ax-feedback.jsonl*` is never added to a commit, even where the repository lacks the ignore rule, and is listed as excluded in the presentation when it shows up untracked.
   - Pre-Execution Checklist: add an item that no AX sink file is staged.
5. **AX for the Workspace Architect (sink).** Depends on 1.
   - Meta `personas/standalone/src/meta/workspace-architect.yaml`: `ax_agent: Workspace Architect`.
   - Content `personas/standalone/src/content/workspace-architect.md`: include before `## Strict Constraints`; an AX step between Summary and Handoff in each of Onboard (7→8), Upgrade (9→10) and Amend (12→13). Session Entry gets none.
   - The step text adds: "Relay your sub-agents' AX lines as the **Sub-agent AX Blocks** subsection describes."
6. **Persona bookkeeping.** Depends on 2–5.
   - Changelog line and minor version bump in each of the seven meta files: QA 3.12.0, Security Auditor 3.12.0, Reviewer 3.13.0, Release Engineer 3.12.0, Documentation 3.14.0, Git Committer 1.12.0, Workspace Architect 1.10.0 — dated on the day of implementation, worded like the MS01 lines for `3-developer.yaml` (ledger) and `developer.yaml` (sink).
   - `personas/changelog.md` WIP `v3.43.0`: bullets for the ledger roles, the Git Committer, the Workspace Architect and the build check (CRLF trigger, `ax-step` rule). Add one sentence to the entry's lead paragraph saying AX now covers every repository-working persona.
   - `personas/docs/agents/project-manifest/api-surface.md`: `ax-fields` description gains the `ax-step` rule and `ax-rendered` the CRLF note (L43–L46); the AX note at L542 names agents 3–9; the `ledger_add_ax_feedback` tool-matrix row (L581) gains agents 4–8; the per-agent notes for agents 4–8 each gain the `ledger_add_ax_feedback` sentence; the includer row (L662) opens its Used By cell with `17 personas:` followed by all 17 includers, and states the post-Repeat placement for looping ledger roles and that the count is asserted by `scripts/tests/ax-adoption.test.js`.
   - `personas/docs/agents/project-manifest/constraints.md` rule 39: add the `ax-step` rule to the enforced list, note that it checks presence (one step per mode in multi-mode personas stays a convention), and add to the recipe that an adopter updates the count in the api-surface includer row.
   - `docs/agents/project-manifest/root-tooling.md` L49 (`scripts/lib/ax-validation.js` row): add the `ax-step` rule, the CRLF-tolerant heading trigger, the exported `discoverAxIncluders()` and the new adoption test.
   - Create `scripts/tests/ax-adoption.test.js` (new) with every adoption case of the Test Plan. It reads the persona meta and content sources as text, following `scripts/tests/ax-build-wiring.test.js`, and is written here, after steps 2–5, because it pins the text those steps produce:
     - Ledger roles (QA, Security Auditor, Reviewer, Release Engineer, Documentation): meta has `ax_agent` equal to `role`, `ax_ledger: true` and the `ledger_add_ax_feedback` `mcp_tools` row; content includes the partial exactly once; in each `{{#if}}` target branch the `**AX Feedback:**` step follows the Repeat step and directly precedes the handoff step (AC-03, AC-04).
     - Gate roles (QA, Security Auditor, Reviewer): the AX step contains the verdict-findings sentence from step 2 (AC-05).
     - Git Committer: `ax_agent: Git Committer`, the sink-append carve-out in **No code modifications**, the **Never stage the AX sink** rule naming `docs/agents/ax-feedback.jsonl`, and the Pre-Execution Checklist item (AC-06).
     - Workspace Architect: exactly one AX step in each of the Onboard, Upgrade and Amend workflow sections and none in Session Entry (AC-07).
     - Includer-count drift guard: read the `ax-feedback.md` row of `personas/docs/agents/project-manifest/api-surface.md`, parse the leading `{N} personas:` of its Used By cell, and assert `N` equals `discoverAxIncluders()` over the same three suites the build check scans (`ledger`, `standalone`, `ledger-support`); the failure message names the row and both numbers (AC-16).
   - `personas/docs/agents/project-manifest/data-flows.md` gets no adoption edit. Its only AX content is section 7, the Ledger AX Curator flow (L434–L446), which names no per-role handoffs, and the document describes no Git Committer flow. The includer set lives in the `api-surface.md` row above. The file's `ledger_list_ax_feedback` mentions are still verified in step 9.
7. **MCP server AX test and JSDoc follow-ups (from the MS03 synthesis, WP-001, WP-002 and WP-004).** Independent.
   - `mcp-server/src/storage/ax-sink-file.ts`: `probeAxSink` JSDoc states the presence-only semantics.
   - `mcp-server/tests/storage/ax-sink-file.test.ts`: a directory and a symlink at the sink path each report `pending: true`.
   - `mcp-server/tests/tools/ax-feedback.test.ts`: `entry_ids` on the list tool combined with another filter (OR within `entry_ids`, AND across filters); an explicit last-page `next_offset: null` case in the `entries` view if the existing L298–L344 cases do not already cover it; replace the one-shot `resolveProjectPath` stub (L120) with a test that resolves a real fixture ledger project from `cwd_path`. The fixture follows `mcp-server/tests/utils/project-resolver.test.ts` L169–L232: a `mkdtemp` store directory, a minimal `.meta.json` (`slug`, `plan_path`, `status`, `date_created`, `last_updated`) written under `{store}/{repoName}/{slug}/` by a local helper in the test file, then `setStoreContext(new StoreRouter(config), new MultiStoreManager(router))` with a one-store config pointing at the temp directory; `afterEach` restores the legacy context and removes the directory. The existing pass-through spy (L14–L19) stays, so the test drops `mockResolvedValueOnce` and asserts both the returned slug and that the spy was called with the `cwd_path`. No shared helper is added (see Structural Improvements).
8. **User guide and launch documentation.** Depends on 2–5 (it names the AX-carrying personas).
   - New `docs/references/ax-feedback-guide.md`: what AX is and why; which personas carry it and how each records (ledger store vs. sink); where entries live (`{store}/.ax-feedback/{repoName}.json`, linking `multi-store-guide.md`); importing and curating with the Ledger AX Curator (Import, Maintenance, Reconciliation); planning fixes with the Planner's AX Remediation mode; seeing AX in a project's `synthesis.md`; enabling the sink ignore rule in another repository from `docs/references/gitignore-template.txt`; that recording is optional and that verdict findings never go into AX. Link the sink reference for the line format rather than restating it.
   - `README.md` Learn More table: a row for the guide.
   - `docs/references/workflow-and-ledger.md`: link the guide from the Ledger AX Curator row (L400) or the nearest AX mention.
   - `docs/references/ax-feedback-sink-reference.md`: a "See also" link to the guide.
9. **Manifest verification of the list and update tools (from the MS03 synthesis, WP-002 and WP-003 Documentation).** Independent.
   - Verify every `ledger_list_ax_feedback` mention in `personas/docs/agents/project-manifest/api-surface.md` and `data-flows.md` against the tool's current contract (`view`, filters, paging, `sink`), and correct any that disagree.
   - Verify the `updateAxEntryStatus()` lines in `mcp-server/docs/agents/project-manifest/data-flows.md` (L2590 already names `resolved_by`); correct only if another line still describes the older stamping.
10. **Exit gate.** Depends on 1–9.
    - `node scripts/build-personas.js`, then `node scripts/build-personas.js --check` (0 errors); `node scripts/check-version-sync.js`; workspace-root `npm test`; in `mcp-server/`: `npm run build`, `npx tsc --noEmit`, `npm test`.
    - Confirm all 17 includers render the correct branch (covered by `ax-rendered`) and list them with their branch in the pipeline summary.
    - Generated persona output stays out of feature-branch commits per the standing decision; record any failure baseline against the branch base if a command fails.

## Dependencies

- Step 1 before steps 2–5 (build-check-first ordering from the MS03 lesson).
- Steps 2, 3, 4 and 5 are independent of each other.
- Step 6 after steps 2–5. Step 8 after steps 2–5.
- Steps 7 and 9 have no dependencies.
- Step 10 after all others.
- MS01–MS03 are complete; the live server's tool contracts from MS03 are only needed for the guide's accuracy, not for any step to run.

## Required Components

- `scripts/lib/ax-validation.js`, `scripts/tests/ax-validation.test.js`
- `personas/ledger/src/meta/4-qa.yaml`, `5-security-auditor.yaml`, `6-reviewer.yaml`, `7-release-engineer.yaml`, `8-documentation.yaml`
- `personas/ledger/src/content/4-qa.md`, `5-security-auditor.md`, `6-reviewer.md`, `7-release-engineer.md`, `8-documentation.md`
- `personas/standalone/src/meta/git-committer.yaml`, `workspace-architect.yaml`
- `personas/standalone/src/content/git-committer.md`, `workspace-architect.md`
- `personas/changelog.md`
- `personas/docs/agents/project-manifest/api-surface.md`, `constraints.md`
- `personas/docs/agents/project-manifest/data-flows.md` (step 9 verification; edited only if a list-tool mention disagrees with the contract)
- `mcp-server/src/storage/ax-sink-file.ts`, `mcp-server/tests/storage/ax-sink-file.test.ts`, `mcp-server/tests/tools/ax-feedback.test.ts`
- `mcp-server/docs/agents/project-manifest/data-flows.md` (verification only)
- New: `docs/references/ax-feedback-guide.md`
- `README.md`, `docs/references/workflow-and-ledger.md`, `docs/references/ax-feedback-sink-reference.md`
- New test file: `scripts/tests/ax-adoption.test.js`

## Assumptions

- The live MCP server runs a build that includes MS01's `ledger_add_ax_feedback` (it does since MS01); the MS03 contracts are active once the user rebuilds and restarts it (Human Actions).
- The persona-builder renders `{{> ax-feedback}}` identically in all three targets for the newly adopting personas, as it does for the existing ten.
- CTX is fully retired in this project: no `context.yaml` or `.context/` exists and no regeneration step applies. The CTX delegation steps in the Release Engineer and Documentation personas stay, because those personas serve other projects that use CTX.

## Constraints

- No persona other than `ledger-ax-curator` may name `ledger_update_ax_feedback`, `ledger_delete_ax_feedback` or `ledger_import_ax_feedback`, even in prose; the new step texts refer to the Ledger AX Curator instead.
- For ledger includers `ax_agent` equals `role` exactly.
- Partial includes at column 0.
- Generated persona output stays out of feature-branch commits.
- No git write operations by any agent in this run.

## Out of Scope

- AX in the MCP server GUI — MS05 covers it.
- Changes to how entries are stored, imported or curated — MS01 and MS02 settled them, and the launch needs no contract change.
- AX for personas beyond the seven — each has a recorded reason in Deferred Items, and adoption later is one recipe application.
- The stale `ctx-generate` wording in the archived MS03 `plan.md` and WP text — archived plans are not edited, and CTX is retired, so the text is historical only.
- Rebasing the `mcp-server` module changelog against the repo-wide tag 2.18.0 — release work that belongs to the user after the run.

## Human Actions

| # | Action | When | Why an agent cannot do it |
|---|--------|------|---------------------------|
| 1 | Rebuild and restart the live MCP server so the MS03 list and update tool contracts are active | Before the run | Restarting the server that hosts the running ledger session is the user's decision and would cut off the agents' own MCP connection |
| 2 | Rebase the `mcp-server` changelog version against the repo-wide 2.18.0 tag and release the personas and server WIP entries when ready | After the run | Releases and tagging belong to the user |
| 3 | Finalize MS05 with the Planner, passing this plan's `synthesis.md` | After the run | Finalizing is a new Planner session that a person starts |

## Acceptance Criteria

- AC-01: `AX_HEADING_RE` matches an `## AX Feedback` line followed by `\r\n`, and the rendered-branch check runs for CRLF text.
- AC-02: The `ax-fields` check fails for a persona that includes `{{> ax-feedback}}` without a numbered `**AX Feedback:**` workflow step, and passes for all 17 includers after this plan.
- AC-03: QA, Security Auditor, Reviewer, Release Engineer and Documentation each declare `ax_agent` equal to their `role`, `ax_ledger: true` and a `ledger_add_ax_feedback` `mcp_tools` row, include the partial once, and render the ledger branch in every target.
- AC-04: In each of those five personas the AX step follows the Repeat step and directly precedes the handoff step, and the handoff numbering is consistent across the three target variants.
- AC-05: The AX steps of QA, Security Auditor and Reviewer state that verdict findings and observations stay in the pipeline record.
- AC-06: The Git Committer declares `ax_agent: Git Committer`, renders the sink branch, permits the sink append in its constraints, forbids staging `docs/agents/ax-feedback.jsonl*`, and lists that check in its Pre-Execution Checklist.
- AC-07: The Workspace Architect declares `ax_agent: Workspace Architect`, renders the sink branch, and has an AX step before the handoff in each of its Onboard, Upgrade and Amend workflows.
- AC-08: Each of the seven personas carries a new changelog line with a minor version bump, and `check-version-sync.js` passes.
- AC-09: `personas/changelog.md` WIP v3.43.0 lists the seven adoptions and the build-check changes; `api-surface.md` and `constraints.md` rule 39 reflect the 17 includers and the `ax-step` rule.
- AC-10: `docs/references/ax-feedback-guide.md` exists, covers the full loop and the consumer ignore rule, and is linked from `README.md`, `workflow-and-ledger.md` and the sink reference.
- AC-11: `probeAxSink`'s JSDoc states the presence-only semantics, and tests cover a directory and a symlink at the sink path.
- AC-12: The list tool has tests for `entry_ids` combined with another filter and for a last-page `next_offset: null` in the `entries` view, and the cwd_path-in-project test resolves a real fixture project instead of a one-shot stub.
- AC-13: Every `ledger_list_ax_feedback` and `updateAxEntryStatus` mention in the personas and MCP server manifests matches the current contract.
- AC-14: The exit gate passes: persona build and `--check` with 0 errors, `check-version-sync.js`, root `npm test`, and `npm run build`, `npx tsc --noEmit` and `npm test` in `mcp-server/`.
- AC-15: `scripts/lib/ax-validation.js` exports `discoverAxIncluders()`, which returns exactly the personas whose comment-stripped content includes `{{> ax-feedback}}`; `validateAxFieldsInDirs()` keeps its signature and reports the same errors as before; the JSDoc of `validateAxFields()` states that the `ax-step` rule checks presence, not per-mode coverage.
- AC-16: The `ax-feedback.md` row of `personas/docs/agents/project-manifest/api-surface.md` opens with `17 personas:`, and `scripts/tests/ax-adoption.test.js` fails when that count differs from the number of discovered includers.

## Testing Strategy

The build checks carry most of the verification: `ax-fields` validates every includer's metadata and now its workflow step, and `ax-rendered` validates the branch each target renders. Unit tests prove the two check changes with fixtures, and a new adoption test pins the launch set's persona-specific obligations (gate-role sentence, Git Committer constraints, Workspace Architect per-mode steps) and the manifest includer count by reading source files as text, the same precedent as `scripts/tests/ax-build-wiring.test.js`. The MCP server follow-ups are plain Vitest additions. The exit gate runs every suite.

## Test Plan

- `scripts/tests/ax-validation.test.js` — `AX_HEADING_RE` matches `## AX Feedback\r\n` and still rejects `## AX Feedback Ownership` and `### AX Feedback` — AC-01
- `scripts/tests/ax-validation.test.js` — `checkRenderedAxBranches()` flags a ledger-branch error in a CRLF-rendered fixture — AC-01
- `scripts/tests/ax-validation.test.js` — `validateAxFields()` reports the `ax-step` error for an includer fixture with no `**AX Feedback:**` step, ignores a step inside a template comment, and passes a fixture with one — AC-02
- `scripts/tests/ax-validation.test.js` — `discoverAxIncluders()` over a temp suite fixture returns the includer and skips a non-includer, an `_`-prefixed YAML and an include inside a template comment; `validateAxFieldsInDirs()` still reports a stray `ax_agent` on a non-includer — AC-15
- `scripts/tests/ax-adoption.test.js` — the api-surface includer row's leading count equals `discoverAxIncluders()` over the real suites (17) — AC-16
- `scripts/tests/ax-adoption.test.js` (new) — for each of the five ledger personas: meta has `ax_agent` = `role`, `ax_ledger: true` and the tool row; content includes the partial once; the AX step sits between the Repeat step and the handoff step in each target branch — AC-03, AC-04
- `scripts/tests/ax-adoption.test.js` — QA, Security Auditor and Reviewer AX steps contain the verdict-findings sentence — AC-05
- `scripts/tests/ax-adoption.test.js` — Git Committer meta and content: `ax_agent`, sink-append carve-out, never-stage rule naming `docs/agents/ax-feedback.jsonl`, checklist item — AC-06
- `scripts/tests/ax-adoption.test.js` — Workspace Architect: one AX step in each of the Onboard, Upgrade and Amend workflow sections, none in Session Entry — AC-07
- `node scripts/build-personas.js --check` (`ax-fields`, `ax-rendered`) — all 17 includers pass, branches correct — AC-02, AC-03, AC-06, AC-07
- `node scripts/check-version-sync.js` — the seven bumped versions are consistent — AC-08
- `mcp-server/tests/storage/ax-sink-file.test.ts` — `probeAxSink` reports `pending: true` for a directory and for a symlink at the sink path (symlink case skipped where the platform cannot create one) — AC-11
- `mcp-server/tests/tools/ax-feedback.test.ts` — `entry_ids` OR within, AND across with `category`; last-page `next_offset: null` in the `entries` view; cwd_path resolves a real fixture project through a temp multi-store context (no `mockResolvedValueOnce`), and the store context is restored afterwards — AC-12
- Exit gate commands of step 10 — AC-14
- Documentation review in the documentation stage — guide content and links (AC-10), manifest updates (AC-09), manifest contract mentions (AC-13)

## Documentation Updates

- `docs/references/ax-feedback-guide.md` (new) — the AX user guide.
- `README.md` — Learn More row for the guide.
- `docs/references/workflow-and-ledger.md` — link to the guide.
- `docs/references/ax-feedback-sink-reference.md` — See-also link to the guide.
- `docs/references/agents-overview.md` — regenerated by the persona build (no hand edit).
- `personas/changelog.md` — WIP v3.43.0 bullets.
- `personas/docs/agents/project-manifest/api-surface.md` — check descriptions, AX note, tool matrix, agent notes, includer row (with its `17 personas:` count and the note that the adoption test asserts it).
- `personas/docs/agents/project-manifest/constraints.md` — rule 39 gains the `ax-step` rule, its presence-only scope, and the recipe step to update the includer-row count.
- `personas/docs/agents/project-manifest/data-flows.md` — `ledger_list_ax_feedback` mentions verified (step 9); no adoption edit, since the document describes no per-role handoffs (step 6).
- `mcp-server/docs/agents/project-manifest/data-flows.md` — `updateAxEntryStatus` lines verified.
- `docs/agents/project-manifest/root-tooling.md` — the `scripts/lib/ax-validation.js` row (L49) gains the `ax-step` rule, the CRLF-tolerant `AX_HEADING_RE`, the exported `discoverAxIncluders()`, and `scripts/tests/ax-adoption.test.js` among its fixture tests.
- Seven persona meta changelog blocks — one line each.

## Deferred Items

| # | Deferred Item | Origin | Reason Deferred | Notes |
|---|---------------|--------|-----------------|-------|
| 1 | Extract `listAxFeedback` filter, aggregate and paging helpers | MS03 synthesis, WP-002 Reviewer | Growth-triggered; MS05's GUI is what would grow the function | Bring into the MS05 finalization |
| 2 | AX for the ledger Planner and Project Manager | MS04 stub, Open Questions | Their sessions are planning and decomposition dialogues where friction surfaces to the user directly; adoption is cheap once the launch has run | Reconsider after one synthesis cycle with the seven new reporters |
| 3 | AX for the Claude Coordinator | MS04 stub, Open Questions | It dispatches agents that already record AX; its own friction is mostly dispatch failures already logged as incidents | Reconsider if dispatch friction recurs in synthesis AX sections |
| 4 | AX for the remaining ledger-support personas, the AX Curator included | MS04 stub, Open Questions | Mostly short, user-invoked ledger maintenance sessions; the Curator reporting on itself needs a self-reference rule first | Reconsider per persona |
| 5 | AX for the remaining standalone personas (Planner, plan reviewers, Persona Curator and others) | MS04 stub, Open Questions | Read-heavy or review personas with low tool friction; each would add sink traffic without a demonstrated gap | Reconsider per persona once Curator imports show the sink volume |
| 6 | `AX_HEADING_RE` CRLF hardening beyond the heading (e.g. other line-anchored build checks) | MS03 synthesis, WP-009 Reviewer (extension) | Only the AX trigger is in this plan's blast radius | Candidate for a cross-platform hardening plan |
| 7 | Generic per-mode `ax-step` check (one AX step per mode workflow in multi-mode personas) | MS04 design review, decision 1 | Needs parsing of three mode-heading styles; the gap is accepted and stated, and the one multi-mode persona this plan adds is pinned by the adoption test | Reconsider if a multi-mode includer ships with a mode lacking its step, or once mode headings are unified |
| 8 | Shared `mcp-server/tests/helpers` writer for a project `.meta.json`, replacing the local copies | MS04 design review, decision 11 (fixture detail) | The three existing copies sit in test files outside this plan's blast radius | Pick up in the next plan that touches any of those test files |

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| **Gate roles record verdict findings as AX** | Partial constraint plus the role-specific sentence in the AX step; the adoption test pins the sentence. |
| **Git Committer commits the sink in a consumer repository** | Explicit never-stage rule and checklist item; the guide tells users to add the ignore rule. |
| **Handoff renumbering breaks a target variant** | Every handoff appears in three `{{#if}}` branches; the adoption test checks ordering in each, and `--check` renders all targets. |
| **New `ax-step` rule breaks an existing includer** | Step 1 runs the build before any persona change; all ten current includers already carry the step. |
| **A multi-mode includer misses the AX step in one mode** | Accepted gap of the presence-only `ax-step` rule, stated in its JSDoc and in constraints rule 39; the Workspace Architect is pinned per mode by the adoption test; a generic check is Deferred Item 7. |
| **The next adopter forgets the manifest includer row** | The row states its count and the adoption test compares it with `discoverAxIncluders()`; the subset mentions (L542, L581, L592–L604) remain a documented recipe step in rule 39. |
| **The real-fixture test leaks store context into other tests** | `afterEach` restores the legacy store context and removes the temp directory, as `project-resolver.test.ts` does. |
| **AX volume rises with seven new reporters** | Recording stays optional; the Curator's duplicate retirement and recurrence counts absorb repetition. |
| **Guide drifts from tool contracts** | It links the sink reference and the Curator persona instead of restating formats. |

## Recommended Workflow
- **Workflow:** ledger
- **Rationale:** The plan spans the build check, seven personas in two suites, MCP server tests and user documentation, and its persona-specific rules benefit from separate QA and review stages.
