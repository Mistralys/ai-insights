# Synthesis: Node 26 Upgrade

### Outcome Summary

Node.js 26 became the hard minimum across the repository, declared once in a root .nvmrc that now drives CI setup-node steps, engines fields in four manifests, and the workspace health check, which reads it at call time. Vitest was upgraded from 4.1 to 5.1 (with an explicit vite 8) in both the root and mcp-server packages, needing only one test fix, and the MCP server moved to ES2024 and @types/node 26. All six work packages passed every stage; the orchestrator pytest gate could only be run through its virtualenv because the system pytest shim is broken.

### Metrics

- Work packages: 6 of 6 COMPLETE, all pipeline stages PASS, 0 missing stages, 0 blocking review issues.
- Baseline (Node 26.12.1, Vitest 4.1.12): root 33 files / 604 tests; mcp-server 198 files / 5167 tests; build-personas --check 0 errors / 0 warnings; validate-workflow-manifest OK.
- Final gate (Node 26, Vitest 5.1.2, vite 8.4.1): root 606 tests passed; mcp-server build OK, 5167 tests passed, test:coverage 5167 passed writing only to mcp-server/coverage/; orchestrator pytest 1187 passed, 8 skipped (via orchestrator/.venv).
- Health-check tests: 34 passed; consistency test: 9 tests passed.
- Coverage percentages were not recorded in the ledger.

Failures and blockers: none open. One low-priority environment incident was logged (system pytest shim points to removed python3.14; python3.15 has no pytest module), unresolved at system level but worked around.

### Strategic Recommendations

- A single .nvmrc as source of truth (CI, engines, health check, docs) removes version drift; the consistency test in scripts/tests/node-version-consistency.test.js now guards it.
- Keep health-check descriptors as plain data and push version logic into exported pure helpers (call-time read, strict parser that fails loudly) - a reusable pattern for other version-bound checks.
- Separating the runtime change from the test-framework change with a recorded green baseline kept the Vitest 5 work attributable; only one Vitest 5 incompatibility surfaced (getter-only globalThis.localStorage, fixed with Object.defineProperty).
- An explicit vite devDependency makes the Vitest 5 peer major visible and reviewable.

### Code Insights

**Developer**
- WP-004: the consistency test reads workflows as text and verifies negative paths via the pure analyseWorkflow helper on synthetic input.
- WP-005: vite pinned as ^8.4.1 (resolved caret) rather than bare ^8.
- WP-006: Vitest 5 makes localStorage getter-only; fixed in mcp-server/tests/gui/project-list.test.ts and documented in constraints-testing.md.
- WP-001: a second TODO (GUI manual verification, ~L117) remains in development-commands.md.

**QA**
- Repeated Node 26 ExperimentalWarning about localStorage in test workers; could be suppressed via NODE_OPTIONS=--no-experimental-webstorage.
- isNodeVersionSufficient edge cases (malformed version, NaN requirement, unreadable .nvmrc) are guarded in code but untested.
- Workflow YAML was not machine-validated (PyYAML unavailable); diffs reviewed manually.
- mcp-server coverage report includes tests/ directories; consider restricting coverage.include to src/**.

**Reviewer**
- Gold nuggets: .nvmrc single source of truth; plain-data descriptor with pure helpers; explicit vite devDependency.

**Release Engineer**
- Work joins the existing v2.17.0 WIP entry (last tag 2.16.0); the Node 26 minimum is a consumer-visible requirement worth highlighting in release notes.

**Documentation**
- Historical research notes and curation-log entries still cite Node 18+/22; left as dated records.
- scripts/tests/README.md has no per-suite list, so the new test is discoverable only via the project manifest.

### Deferred & Follow-Up Items

- **Deferred** - WP-004 / WP-006, Developer, QA, Reviewer: orchestrator pytest not run in WP-004; confirm in CI. Medium. (WP-006 ran it via the venv: 1187 passed.)
- **Deferred** - WP-006, Release Engineer / Documentation: changelog.md still carries "Security: Raised the workspace-root vitest to a patched 4.x", superseded by the Vitest 5 line; fold in at release finalization. Low.
- **Deferred** - WP-002 / WP-006, QA and Reviewer: suppress the Node 26 localStorage ExperimentalWarning in vitest config. Low.
- **Deferred** - WP-006, QA: restrict mcp-server coverage.include to src/**. Low.
- **Deferred** - WP-003, QA: add tests for malformed running version, NaN requirement and unreadable .nvmrc. Low, optional.
- **Deferred** - WP-001, Developer: remaining second TODO in development-commands.md (GUI manual verification). Low.
- **Deferred** - WP-004, Documentation: list suites in scripts/tests/README.md. Low.
- **Deferred** - WP-005, Documentation: add Vitest 5 " > " -t note to development-commands.md L30 and L84 single-test rows. Low, optional.
- **Out-of-scope** - WP-001, Release Engineer: Human Actions after the run: CI confirmation, STABLE host and other launchers must run Node >= 26.
- **Out-of-scope** - WP-001, plan: npm Dependabot ecosystem belongs to a separate dependency-survey plan.
- **Out-of-scope** - Project-level, Developer: broken system pytest shim (/usr/local/bin/pytest -> removed python3.14), an environment fix.

### Next Steps

- Confirm CI is green on Node 26, including the orchestrator job, then run the Human Actions: upgrade the STABLE host and any other launchers to Node >= 26 before they pull this change.
- Finalize the v2.17.0 changelog (fold the superseded Vitest 4.x security line) and tag the release.
- Seed a follow-up plan with the low-priority items above (warning suppression, coverage scope, extra edge-case tests, README suite list) and a separate dependency-survey plan.
