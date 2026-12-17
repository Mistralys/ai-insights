# Synthesis: AX Feedback MS01 - Persistence

### Outcome Summary

Added persistence for the AX Feedback block that agents previously emitted only in chat. The MCP server gained a repository-level store with four tools (add, list, update, delete), the shared persona partial now records reports to the ledger or a transient gitignored sink file, and ledger Synthesis reads a project's AX feedback into a new section. A persona build check keeps the ten configured includers consistent. All 12 work packages passed every stage; the planned ctx-generate step could not run because it does not exist in this workspace.

### Metrics

- Work packages: 12 of 12 COMPLETE, 0 missing pipeline stages, no rework cycles.
- mcp-server: tsc clean; final full suite 202 files, 5210 tests passed, 0 failed. New schema tests 13/13; AX suites 36/36.
- Workspace root: build-personas and `--check` pass (133 personas, 0 errors, 0 warnings); `npm test` 750 passed, 5 skipped, 0 failed.
- Security audits (WP-001 to WP-004): 0 issues at any severity.
- Code reviews: 0 blocking, 0 fix-forward on every WP.
- Exit gate (WP-012): mcp-server build, tsc, tests; root build, check, tests, check-version-sync, validate-workflow-manifest all passed. Workflow manifest and specification unchanged (spec_version 2.9.0).
- Versions: mcp-server 2.15.0 (WIP), personas 3.43.0 (WIP); ledger Developer 3.22.0, Synthesis 3.17.0, plus one minor bump for each of eight standalone personas.

Failures and blockers: none outstanding. Transient only: WP-004 QA saw 3 help-content-coverage failures until WP-005 landed, and the WP-007 sink-path test partial assertion was red until WP-008 landed; both were expected and resolved.

### Strategic Recommendations

- Record the AX report before emitting the chat block, and route all four tools through one `resolveAxTarget` (precedence `repository_name` > `project_path` > `cwd_path`, best-effort project stamp that never throws).
- Strict input schemas with permissive storage schemas keep unknown stored values from breaking the log; an invalid store file is reported and never reset.
- Placing the Synthesis AX read inside existing step 4 plus an Inputs item and an always-present section avoided renumbering seven cross-references.
- The category parity test (partial vs `AX_CATEGORIES`) is a reusable pattern for enum-in-prose drift.
- A shared `AX_REPO_PARAMS` help constant keeps repository-resolution text consistent across the four tools.

### Code Insights

**Developer**
- WP-004: fixed a WP-003 store bug where delete removed every zero-entry report; it now removes only reports emptied by the call.
- WP-003: `task-store` and `ax-feedback-store` duplicate the invalid-file/lock/stamp pattern; consider a shared helper if a third store appears.
- WP-010: `ax-rendered` and `subagent-refs` each run a full in-memory build; memoise once `--check` time is measured.
- WP-011: constraints.md number (39) and anchor (c61) diverge, following the existing convention.

**QA**
- WP-001: no tests for whitespace-only evidence or a non-uuid id in the storage schema.
- WP-003: no tests for concurrent appends, empty reports array, or duplicate ids in input lists.
- WP-004: multi-store unregistered-repo rejection has no tool-level test.
- WP-009: no automated test covers Synthesis step cross-references or the always-present AX absence line.
- WP-010: build-personas.js wiring is untested; the rendered check keys on the phrase "transient, gitignored sink file", which no test pins to the partial.
- WP-005: the help overview table rows are hand-maintained and unchecked by tests.

**Security Auditor**
- WP-001: storage fields are unbounded; bounds rely on tools using the input schemas (WP-004 did). Renderers should escape stored free text.

**Reviewer**
- WP-003: `readAxFeedbackFile` reads without the lock (safe via atomic writes); doc note added.
- WP-004: `appendAxReport` could return `total_reports` to save one read in the add tool.

**Release Engineer**
- WP-011: `personas/package-lock.json` still reads 3.41.0 (lagged before this project).

**Documentation**
- WP-010: personas `api-surface.md` build-validation list (L33-35) does not enumerate the new AX checks.
- WP-001: file-tree.md schema listing is not strictly alphabetical.

### Deferred & Follow-Up Items

- **Deferred** (WP-001/002 etc., Plan): AX Curator, update/delete tool assignment to personas and content-edit fields are MS02; update and delete are banned from rendered personas until then.
- **Deferred** (WP-012, Developer/QA/Reviewer): ctx-generate and `.context/` regeneration were waived; the command and `context.yaml` do not exist in this workspace. The plan assumption is stale. Priority medium.
- **Out-of-scope** (WP-012, Documentation): README.md has no scripts/lib listing, so no ax-validation.js entry was added.
- **Follow-up** (WP-010, Documentation, low): add AX checks to personas `api-surface.md` build-validation list.
- **Follow-up** (WP-010, QA/Reviewer, low): test pinning the sink marker phrase to the partial; test for build-personas wiring; memoise the shared in-memory build.
- **Follow-up** (WP-009, QA/Reviewer, low): persona content check for Synthesis step cross-references and AX absence line.
- **Follow-up** (WP-001/003/004, QA, low): the edge-case tests listed under Code Insights, including the multi-store rejection test.
- **Follow-up** (WP-011, Release Engineer, low): refresh `personas/package-lock.json` via npm install.
- **Follow-up** (WP-004, Reviewer, low): have `appendAxReport` return `total_reports`.
- **Follow-up** (WP-009/012): generated persona output, name-mapping.json and agents-overview.md were rewritten by `npm run build`; the user or Git Committer must classify them as generator output.
- **Note** (WP-009, Developer): Synthesis AX step runs after `ledger_complete_synthesis`, so the Synthesis agent's own AX report is excluded from synthesis.md by design.

### Next Steps

- Plan MS02: the AX Curator, assignment of update/delete tools, and consumption of the transient sink.
- Decide on the ctx-generate assumption (drop it from the plan template or add the tooling).
- Have the Git Committer commit the work, classifying generated persona output separately.
- Pick up the low-priority test and docs follow-ups above in a maintenance pass.
- Before release, finalize the WIP entries (mcp-server v2.15.0, personas v3.43.0).
