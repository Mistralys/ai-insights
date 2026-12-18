# Synthesis: AX Feedback MS04 AX Adoption

### Outcome Summary

AX (agent experience feedback) was launched officially: it now covers 17 personas (7 ledger, 10 standalone) after adopting QA, Security Auditor, Reviewer, Release Engineer, Documentation, Git Committer and Workspace Architect. The build check was hardened with a CRLF-tolerant heading trigger, a presence-only ax-step rule and an exported discoverAxIncluders(), and an adoption test with an includer-count drift guard now pins the launch set. A user guide to AX was published and linked from the README, workflow reference and sink reference. MCP server test and JSDoc follow-ups landed and manifest tool mentions were verified without needing corrections. The per-mode ax-step check and several AX extensions to further personas remain deferred.

### Metrics

- Work packages: 9 of 9 COMPLETE, all pipeline stages PASS (0 missing stages).
- Root vitest suite: 838 passed (812 passed, 5 skipped at WP-001 QA); ax-adoption.test.js adds 26 tests; ax-validation tests 45 passed.
- mcp-server: 5324 tests passed, 0 failed (206 files); build and tsc --noEmit clean.
- `build-personas.js` and `--check`: 0 errors, 0 warnings. `check-version-sync.js` passes.
- Exit gate (WP-009): no new failures versus the baseline at merge-base 0bf8c00b. All 17 includers render the correct branch (ax-rendered).
  - Ledger branch: Developer, QA, Security Auditor, Reviewer, Release Engineer, Documentation, Synthesis.
  - Sink branch: Standalone Developer, Web GUI Specialist, Documentation Curator, README Curator, Changelog Curator, Communications Curator, Dependency Curator, Unit Test Auditor, Git Committer, Workspace Architect.
- Code review: 0 blocking issues across all WPs; 1 fix-forward applied (comment rewrap, WP-001).
- Drift guard mutation-verified: changing the includer row to "16 personas:" fails the test with a message naming the row and both numbers.
- Persona versions: QA 3.12.0, Security Auditor 3.12.0, Reviewer 3.13.0, Release Engineer 3.12.0, Documentation 3.14.0, Git Committer 1.12.0, Workspace Architect 1.10.0. Personas changelog WIP v3.43.0.

No failed metrics, blockers or security concerns were recorded.

### Strategic Recommendations

- **Shared discovery routine.** The private `iterateAxPairs` generator, with the exported `discoverAxIncluders()`, gives the build check and the drift guards one persona walk. Reuse it for other persona-walk checks.
- **Derive expected counts from the build's own data.** The adoption drift guard compares the manifest's includer count with `discoverAxIncluders()` instead of a hard-coded name list. This is name-independent (`ax_agent` is not unique) and reusable for other manifest counts.
- **Land build-check changes before adoptions.** Hardening the check first (WP-001) kept every intermediate build green, which is the MS03 lesson applied.
- **Gate roles need an explicit sentence.** The verdict-findings sentence in each gate role's AX step keeps verdict findings in the pipeline record. The adoption test pins it.
- **Sink protection must not rely on gitignore alone.** The Git Committer now has an explicit never-stage rule for `docs/agents/ax-feedback.jsonl*`, because consumer repositories may lack the ignore rule.

### Code Insights

**Developer**
- WP-001: Private generator `iterateAxPairs` shared by `validateAxFieldsInDirs` and `discoverAxIncluders`; discovery filters on the comment-stripped include test.
- WP-002: The last-page `next_offset: null` case was already covered by an existing paging test, so no duplicate was added. The fixture `.meta.json` writer is duplicated from the project-resolver tests (Deferred Item 8).
- WP-004: `check-version-sync` skips personas while an UNRELEASED changelog entry exists, so those bumps are not verified by the script.
- WP-005: The persona build regenerated `docs/references/agents-overview.md` (it was stale).
- WP-008: The guide's persona list was derived from the files that include the partial, not from the WP text. It is hand-maintained and can drift.
- WP-009: Placement is asserted as the Repeat line, the AX line, then `{{#if target_vscode}}` with the handoff lines in order. This is stricter than "in each branch", by design.

**QA**
- WP-001: The header comment line for `AX_HEADING_RE` was over-long (cosmetic; fixed by the Reviewer).
- WP-004: `check-version-sync` skipped personas, so the 3.12.0, 3.12.0 and 3.13.0 bumps were verified manually.
- WP-008: The hand-maintained persona table in the guide has no build check against the includers (coverage gap).
- WP-009: Scripts tests run under vitest, not `node --test`.

**Reviewer**
- WP-001 (gold-nugget): The shared pair iterator is reusable.
- WP-008: The persona table needs a build check against the includers to prevent drift.
- WP-009 (gold-nugget): The drift guard derives its count from `discoverAxIncluders()`. The strict placement test needs updating if the shared handoff branches are restructured.

**Release Engineer**
- WP-004: Minor bumps for QA, Security Auditor and Reviewer. `docs/references/agents-overview.md` was stale against the new tool rows; the build regenerated it (WP-005).
- WP-005 to WP-007: Joined the existing WIP v3.43.0 (already minor-level); no version raise needed.
- WP-009: Release state verified. Last tag is 2.18.0 and the last released personas entry is v3.42.0. The marker is left as WIP, with no tagging or publishing.

**Documentation**
- WP-004: `agents-overview.md` is stale against the new tool rows; regenerate at release time (resolved by the build in WP-005).
- WP-008: The hand-maintained persona table in the guide can drift.

### Deferred & Follow-Up Items

Items from the plan's Deferred Items table, plus items surfaced in the pipelines.

| # | Source | Agent | Description | Status / Rationale |
|---|---|---|---|---|
| 1 | Plan (MS03 synthesis, WP-002 Reviewer) | Planner | Extract `listAxFeedback` filter, aggregate and paging helpers | **Deferred.** Growth-triggered; MS05's GUI would grow the function. Bring into MS05 finalization. |
| 2 | Plan | Planner | AX for the ledger Planner and Project Manager | **Deferred.** Planning dialogues surface friction directly to the user. Reconsider after one synthesis cycle with the seven new reporters. |
| 3 | Plan | Planner | AX for the Claude Coordinator | **Deferred.** Its dispatch failures are already logged as incidents. Reconsider if dispatch friction recurs in synthesis AX sections. |
| 4 | Plan | Planner | AX for the remaining ledger-support personas, the AX Curator included | **Deferred.** Needs a self-reference rule first. Reconsider per persona. |
| 5 | Plan | Planner | AX for the remaining standalone personas (Planner, plan reviewers, Persona Curator and others) | **Deferred.** Low tool friction. Reconsider per persona once Curator imports show the sink volume. |
| 6 | Plan (MS03 synthesis, WP-009 Reviewer) | Reviewer | CRLF hardening beyond the AX heading (other line-anchored build checks) | **Out-of-scope.** Candidate for a cross-platform hardening plan. |
| 7 | Plan (MS04 design review) | Planner | Generic per-mode `ax-step` check for multi-mode personas | **Deferred.** The gap is accepted and stated; the Workspace Architect is pinned per mode by the adoption test. Reconsider if a multi-mode includer ships with a mode lacking its step. |
| 8 | Plan; WP-002 | Developer, QA | Shared `mcp-server/tests/helpers` writer for a project `.meta.json` | **Deferred.** Three existing copies sit outside this plan's blast radius. Pick up in the next plan that touches those tests. |
| 9 | WP-008 | Developer, QA, Reviewer, Documentation | Build check comparing the user guide's hand-maintained persona table with the includers | **Follow-up** (flagged four times, low priority). It could reuse `discoverAxIncluders()`. |
| 10 | WP-004 | Developer, QA, Release Engineer | `check-version-sync` skips personas while an UNRELEASED changelog entry exists, so persona version bumps go unverified | **Follow-up**, low priority. |
| 11 | Plan Human Actions row 1 | Planner | The live MCP server must be rebuilt and restarted for the AX tool contracts the guide describes to be active | **Follow-up** (human action). |

### Next Steps

- Rebuild and restart the live MCP server, so the AX tools described in the guide are active.
- Run one synthesis cycle with the seven new reporters and review the AX volume. Then reconsider Deferred Items 2 to 5 (Planner, Project Manager, Coordinator, ledger-support and remaining standalone personas).
- Consider a small plan covering a guide-persona-table drift check using `discoverAxIncluders()` (item 9) and the `check-version-sync` UNRELEASED blind spot (item 10).
- For MS05 (the GUI), bring in the `listAxFeedback` helper extraction (Deferred Item 1). Pick up the `.meta.json` test helper (Deferred Item 8) in the next plan that touches those tests.
- At release time, regenerate persona output and tag personas v3.43.0 (WIP). Generated persona output stays out of feature-branch commits.
