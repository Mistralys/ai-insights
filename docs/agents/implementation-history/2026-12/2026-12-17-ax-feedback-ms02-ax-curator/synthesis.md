# Synthesis: AX Feedback MS02 AX Curator

### Outcome Summary

Added the Ledger AX Curator persona, the sole custodian of the ledger's AX feedback store, plus the ledger_import_ax_feedback server tool that idempotently imports the standalone sink file into the store, so a failed run can simply be repeated. Duplicates are now retired through a one-hop duplicate_of pointer rather than deleted, and the build check grants the three AX lifecycle tools to this persona alone. All 9 work packages passed every stage; the exit gate is green, including orchestrator test_subagents.py (23 passed) once requirements were installed.

### Metrics

- Work packages: 9 of 9 COMPLETE, all pipeline stages PASS, 0 missing stages.
- mcp-server: tsc clean; full vitest suite 206 files / 5299 tests passed, 0 failed (grew from 5247 at WP-001).
- Root: build-personas 136 processed, 0 errors, 0 warnings; `--check` passes; npm test 43 files, 777 passed, 5 skipped; check-version-sync and validate-workflow-manifest OK.
- scripts suite: 763 passed (WP-008); orchestrator test_subagents.py: 23 passed.
- Security audits (WP-001, 002, 006): 0 issues. Code reviews: 0 blocking, 0 fix-forward across all WPs.
- Coverage percentages were not recorded.
- Failed metrics / blockers: none. `shared/workflow-manifest.json` unchanged.

### Strategic Recommendations

- Rename-aside claim with set-aside-first resume and a discriminated-union result gives a crash-safe, OS-independent handshake using only rename/lstat/readFile/unlink; reusable for other transient sinks (WP-002).
- Multiset identity-key matching inside one locked mutate() makes re-import idempotent without journal, marker file or id derivation (WP-003).
- Validate-then-mutate inside the lock plus a single re-pointing pass keeps the one-hop duplicate_of invariant; reusable for other referential-integrity fields (WP-004).
- Read-first, release-after-write sequencing for idempotent ingest (WP-006).
- A slug-keyed TOOL_OWNERS map with a must-render rule for the owner fails loudly on rename or lost tool; reusable for other restricted-tool policies (WP-008).
- Separating Retire, Resolve/Dismiss and Delete in one table with an approval column, and stating that agent callers cannot approve deletions, makes destructive-tool gating explicit in curator personas (WP-009).

### Code Insights

**Developer**
- WP-001: identity keys are JSON-array strings to avoid field-boundary collisions.
- WP-003: report construction in importAxReports duplicates appendAxReport mapping; extract a helper if a third caller appears.
- WP-002: size is checked by lstat before reading; growth between lstat and read is not re-capped (accepted for a single-writer sink).
- WP-005: the tool layer duplicates the store's duplicate_of-vs-status check for a clearer early error; resolveAxProject's cwd_path branch is untested.
- WP-008: the else-branch assertion in ax-sink-path.test.js is positional and fragile if the partial grows.

**QA**
- WP-001: category (100) and severity (10) length caps in the parser are hardcoded, not tied to AX_* constants; an over-long unknown category is skipped rather than normalised to other.
- WP-002: no tests for rename-failure, read-after-rename failure or a dangling-symlink sink.
- WP-003: no test for an empty items array or multi-date/agent imports.
- WP-007: the 1 MiB cap prose in the reference is not parity-tested against AX_SINK_MAX_BYTES; the wildcard check is a prefix comparison.

**Security Auditor**
- WP-002: low observations on lstat-to-read TOCTOU and a symlinked parent directory. No Critical, High or Medium findings anywhere.

**Reviewer**
- WP-002: in the resumed path the fresh sink's type is not validated until a later claim (harmless).

**Release Engineer**
- Versions: mcp-server WIP v2.15.0 and personas WIP v3.43.0 carry the new entries; no bumps or migration guides needed (additive).

### Deferred & Follow-Up Items

- **Deferred** (WP-001/WP-007, QA/Reviewer, low): tie the parser's hardcoded category/severity caps to AX_* constants and assert the 1 MiB cap prose and a real glob match in the parity test.
- **Deferred** (WP-002, QA, low): add tests for rename-failure, read-failure-after-rename and dangling-symlink sink paths.
- **Deferred** (WP-003, QA, low): add tests for an empty items array and multi-date/agent imports.
- **Deferred** (WP-005, Developer/QA, low): cover the cwd_path-inside-ledger-project branch of resolveAxProject and add a spy proving update/delete skip the lookup.
- **Deferred** (WP-008, Developer/QA/Reviewer, low): replace the positional else-branch assertion with a structural parse if the partial grows.
- **Deferred** (WP-003/WP-004, Developer/Reviewer, low): extract a shared report/entry construction helper if a third caller appears.
- **Out-of-scope** (WP-009, Developer): the ax-feedback include is not carried by the Curator persona (MS04 open question).
- **Follow-up** (WP-009, low): Reconciliation input contract (`Entry ID | Outcome | Change`) is for MS03's table to conform to; MS03 remediation planning and MS05 GUI consume duplicate_of recurrence data.
- **Accepted limits** (WP-003): an entry deleted between a failed run and its resume is re-imported; a sink line's local date may differ from the UTC date of a twin added through the add tool.

### Next Steps

- Plan MS03 (remediation planning) conforming to the Reconciliation input contract, and MS04 (decide the ax-feedback include for the Curator persona).
- Plan MS05 GUI work using duplicate_of recurrence data.
- Pick up the low-priority test-hardening items above in a maintenance pass.
- Release: the mcp-server (2.15.0) and personas (3.43.0) WIP entries are ready; orchestrator tests now pass.
