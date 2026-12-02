
# Plan

## Plan Audit Cycles
- Audits: 1 (Sonnet 5.5 ×1) — Plan Auditor v1.15.0
- Architectural Reviews: none — Plan Architect Reviewer v2.7.0

## Prior Project Context
- **Strategic fit.** The short-term goal is minimal friction in onboarding and daily use; the secondary long-term goal is reliability on the target environments. Repeated test-worker warnings, a coverage report that counts test helpers, and an open TODO in the command reference are small frictions of exactly that kind.
- **Precedent.** `2026-12-02-zod-v4-upgrade-rework-1` closed an upgrade's low-priority follow-ups in one small rework. This plan does the same for `2026-12-02-node-26-upgrade`.
- **Scope rule applied.** The backlog is not carried forward wholesale. The synthesis' own Next Steps name the low-priority follow-ups as the seed of this follow-up plan, so they are this plan's actionable items. The items that do not belong here (Dependabot `npm` ecosystem, broken system pytest shim, CI confirmation, release tagging) are out of scope or Human Actions, and the two that are agent-trackable are routed to the ledger task list.

## Knowledge Base Reconciliation

| Insight ID | Title | What the plan overtakes | Executed by |
|------------|-------|-------------------------|-------------|
| 7c586145-78b7-4ab2-9722-344cbec749d6 | Node minimum lives in root .nvmrc; health check reads it at call time, guarded by a consistency test | The closing sentence "Known gap: malformed version, NaN requirement and unreadable .nvmrc are guarded in code but untested" stops being true once step 1 lands. | Ledger Knowledge Curator v1.4.2 (Targeted Reconciliation) |
| ebd28350-7e8b-4ffa-8e82-c4414f281251 | Vitest 5 on Node 26: globalThis.localStorage is getter-only, so plain assignment in tests fails | It says the `ExperimentalWarning` is noise that "can be silenced with NODE_OPTIONS=--no-experimental-webstorage". After step 3 the project silences it through `execArgv` in the Vitest config (or records why that does not work), so the entry's advice is no longer the project's practice. | Ledger Knowledge Curator v1.4.2 (Targeted Reconciliation) |

## Summary
Close the low-priority follow-ups of `2026-12-02-node-26-upgrade` (see its `synthesis.md`; this plan addresses its actionable items). Add the three untested edge cases of the `.nvmrc` health-check helpers, restrict the MCP server coverage report to production code, silence the Node 26 `localStorage` `ExperimentalWarning` in Vitest workers, finish the command-reference documentation (the second TODO and the Vitest 5 `-t` note), make the root scripts test suites discoverable, and replace the superseded "patched 4.x" security line in the WIP changelog entries (root v2.17.0, `mcp-server` v2.14.0), giving the module entry the Runtime lines it is missing. No production behaviour changes.

## Architectural Context
- `scripts/lib/health-checks.js` (L109–L150) exports the pure helpers `parseNvmrcMajor`, `readRequiredNodeMajor` (catches every read error and returns `null`) and `isNodeVersionSufficient` (returns `false` for a `null`/`undefined` requirement and for a non-integer major). `scripts/tests/health-checks.test.js` covers the happy paths and the garbage-`.nvmrc` path (L213–L262).
- `mcp-server/vitest.config.ts` has no `coverage` block; `mcp-server/package.json` runs `vitest run --coverage` for `test:coverage`, so the report covers every imported file, test helpers included. The report directory `mcp-server/coverage/` is git-ignored.
- `vitest.config.ts` (root) and `mcp-server/vitest.config.ts` are separate small literals, kept separate by an earlier decision.
- Documentation rules in the root `AGENTS.md`: command or toolchain changes update `docs/agents/project-manifest/development-commands.md` and the module's `tech-stack.md`; the Changelog Convention (`docs/agents/project-manifest/constraints.md` L76) governs changelog edits and `scripts/check-version-sync.js` checks them.

## Approach / Architecture
1. Test the three guarded-but-untested paths of the health-check helpers, using only cross-platform fixtures.
2. Give `mcp-server/vitest.config.ts` an explicit `coverage` block whose `include` names the production directories (`src/**`, `gui/**`), so the report cannot pick up `tests/`.
3. Pass `--no-experimental-webstorage` to Vitest workers through the documented `test.execArgv` option, verified by running the suites and counting the warning.
4. Resolve the second TODO in `development-commands.md` from the GUI manifest's stated port convention, and add the Vitest 5 `-t` note to the two remaining single-test rows.
5. Make the scripts test suites discoverable in `scripts/tests/README.md` with a discovery command, the README's existing convention, instead of a per-suite list.
6. Replace the superseded Vitest 4.x security line in the root and `mcp-server` changelogs, after `npm audit` confirms the advisory is closed on Vitest 5. In the root entry the advisory folds into the existing Vitest Runtime line; the module entry has no such line, so it gains its own Runtime lines.
7. Re-run the full gates.

## Rationale
Every item is small, verifiable, and sits in files that this plan touches anyway. Doing them together costs one pipeline; as separate tasks they would not be funded. Nothing here changes runtime or workflow behaviour, so no spec or authorisation question arises.

## Considered Alternatives

| Decision | Chosen Shape | Alternatives Considered | Trade-Off Summary |
|----------|--------------|-------------------------|-------------------|
| Fixture for the "unreadable `.nvmrc`" test | A directory named `.nvmrc` in a temp root (`readFileSync` throws `EISDIR`) | `chmod 000` on a real file; mocking `fs.readFileSync` | `chmod` is a no-op on Windows and for root users, which breaks the cross-platform policy; mocking `fs` couples the test to the implementation. A directory throws on every OS and exercises the real `catch`. |
| Coverage scope | Explicit `coverage.include: ['src/**', 'gui/**']` | `src/**` only (as the synthesis worded it); `coverage.exclude: ['tests/**']` | `gui/` holds server modules (`api*.ts`, `server.ts`, `route-guards.ts`) that the suite exercises and that belong in the report; `src/**` alone would drop them. An include list states what is production code; an exclude list needs a new entry for every new non-production directory. |
| Warning suppression | `test.execArgv: ['--no-experimental-webstorage']` in the Vitest config | `NODE_OPTIONS` in the `test` npm scripts; an environment note in the docs only | `execArgv` is documented Vitest config and applies to every launcher (npm, `npx vitest`, an IDE runner); `NODE_OPTIONS` in a script covers only that script and is a shell-syntax problem on Windows. The documentation-only fallback applies only if `execArgv` has no effect (step 3). |
| Where the warning fix lands | `mcp-server/vitest.config.ts`, and root `vitest.config.ts` only if the root suite shows the warning | Both configs unconditionally; a shared base config | An option that does nothing in a config is noise; the earlier plan already rejected a shared base. |
| Suite discoverability | A "Finding a Suite" section in `scripts/tests/README.md` with the discovery command and the naming convention | A literal per-suite list (the synthesis wording); a generated index | A literal list is a hand-maintained list that goes stale on the next test file (34 files today); the README already teaches discovery by command for the subprocess suites. A generated index would add a generator and a drift check for a 34-line problem. |
| Superseded changelog line | Remove the "patched 4.x" Security line and fold the advisory into the Vitest 5 Runtime line, only after `npm audit` confirms | Keep both lines; reword the Security line in place | Both lines in one WIP entry describe a version that never ships; the Runtime line is the true statement. Folding keeps the advisory visible to readers. |
| Module changelog (`mcp-server/changelog.md` v2.14.0), which has no Vitest or Node line to fold into | Replace the Security line with two new `Runtime:` lines: the Node 26 minimum, and Vitest 5.1 with vite 8 closing the `@vitest/mocker` advisories | Drop the Security line with no replacement; reword the Security line to name Vitest 5 | Rule 2 of the Changelog Convention puts the detail in the module changelog first, and the root entry already summarises both facts the module never recorded. Dropping the line loses the advisory; rewording it under `Security:` leaves the version upgrade itself unrecorded. |
| GUI TODO resolution | Replace the comment with the stated DEV port command and a link to the GUI Port Convention | Delete the TODO silently; leave it | The repository does state a start command and port (GUI manifest §23); what it does not state is a verification checklist, and the row should say so plainly instead of carrying an unresolved marker. |

## Pattern Alignment
- Follows the temp-directory fixture pattern in `scripts/tests/health-checks.test.js` (`mkdtempSync`, `finally` cleanup).
- Follows the small `defineConfig({ test: {...} })` shape of both Vitest configs; the new `coverage` and `execArgv` keys are additions to that literal.
- Follows `scripts/tests/README.md`'s discovery-by-command convention (the `grep -l SUBPROCESS_TEST_TIMEOUT_MS` example) for suite discoverability.
- Follows the Changelog Convention: only the WIP entry is edited, the version-sync script is the check.
- No departures.

## Structural Improvements

| Structure | Observation | Decision | Reason |
|-----------|-------------|----------|--------|
| `mcp-server/vitest.config.ts` | Coverage scope is implicit, so test helpers leak into the report | Promoted to step 2 | An explicit include list states the decision once. |
| `mcp-server/vitest.config.ts` | Workers print a repeated `ExperimentalWarning` | Promoted to step 3 | The config is already open for step 2. |
| `vitest.config.ts` (root) | Might show the same warning | Promoted to step 3 (applied only if the warning is observed there) | Checked in the same step; no separate decision is left to the implementer. |
| `scripts/tests/README.md` | No way to find a suite by topic | Promoted to step 5 | The README already holds the discovery convention. A literal list was considered and rejected (see Considered Alternatives). |
| `docs/agents/project-manifest/development-commands.md` | One TODO and two single-test rows without the Vitest 5 `-t` note | Promoted to step 4 | The file is already edited for the toolchain facts. |
| `mcp-server/changelog.md` | The v2.14.0 WIP entry records neither the module's Node 26 minimum nor its Vitest 5 upgrade, which the root v2.17.0 entry already summarises | Promoted to step 6 | The line is being replaced in this entry anyway, and rule 2 of the Changelog Convention wants the module entry to carry the detail. |
| `scripts/lib/health-checks.js` | Helpers are already pure and exported | Rejected (no change) | Only tests are missing; the production code is correct. |
| `vitest.config.ts` and `mcp-server/vitest.config.ts` | Two separate configs, no shared base | Rejected | Different `include`, `setupFiles` and server settings; Vitest 5 no longer walks parent configs. Reasoning unchanged since the earlier plan. |

## Detailed Steps
1. **Health-check edge-case tests.** In `scripts/tests/health-checks.test.js`, add to the existing `isNodeVersionSufficient` and `readRequiredNodeMajor` describe blocks:
   - `isNodeVersionSufficient` returns `false` for a malformed running version (`'abc'`, `''`) with a valid requirement.
   - `isNodeVersionSufficient` returns `false` for a `NaN` requirement and for an `undefined` requirement.
   - `readRequiredNodeMajor` returns `null` when `.nvmrc` exists but cannot be read: create a temp root with `mkdtempSync` and a *directory* named `.nvmrc` inside, assert `null`, clean up in `finally`.
   No production code changes. If a test exposes a defect in the helpers, fix the helper in the same step and note it in the implementation notes.
2. **Coverage scope.** In `mcp-server/vitest.config.ts` add `coverage: { provider: 'v8', include: ['src/**', 'gui/**'] }` under `test`. Run `npm run test:coverage` in `mcp-server/` and confirm in `mcp-server/coverage/coverage-final.json` that no key contains `/tests/`, and that keys under `src/` and `gui/` are present. Confirm the run still writes only to `mcp-server/coverage/` (git-ignored). If `gui/public/**` browser scripts surface as uncovered noise, add them to `coverage.exclude` with a one-line comment.
3. **Worker warning.** Run the `mcp-server` suite and the root suite once and count the `ExperimentalWarning` lines about `localStorage` in each. In `mcp-server/vitest.config.ts` add `test.execArgv: ['--no-experimental-webstorage']`; add the same key to `vitest.config.ts` only if the root run printed the warning. Re-run both suites: the warning count must be zero and the test counts unchanged. If `execArgv` has no effect or crashes a worker, remove the key again and instead document the `NODE_OPTIONS` workaround in `mcp-server/docs/agents/project-manifest/constraints-testing.md`, and say so in the implementation notes.
4. **Command reference.** In `docs/agents/project-manifest/development-commands.md`: (a) replace the L118 TODO comment on the GUI row with the stated DEV start command (`node scripts/run-gui.js -- --port 3460`) and a link to the GUI Port Convention (`mcp-server/gui/docs/agents/project-manifest/constraints.md`, section 23), and word the row so it states that the repository defines no further manual verification checklist; (b) add the Vitest 5 `-t` note (nested names are joined with `' > '`, matching the MCP server row at L48) to the root "Run a single test" row (L30) and the personas row (L84).
5. **Suite discoverability.** In `scripts/tests/README.md` add a "Finding a Suite" section: test files are named after the unit or concern they cover (`health-checks.test.js`, `node-version-consistency.test.js`), `ls scripts/tests/*.test.js` lists them, `grep -l <identifier> scripts/tests/*.test.js` finds the suite that exercises a given export, and `node-version-consistency.test.js` is the guard for the `.nvmrc`/CI/`engines` sync (a file named in the section must exist).
6. **Changelogs.** Run `npm audit` in the repository root and in `mcp-server/` and record the result. Edit the module changelog first, then the root, per rule 2 of the Changelog Convention. Follow the house style: flat bullets with a category prefix, lines of 100 characters or fewer.
   - **`mcp-server/changelog.md`, WIP entry v2.14.0.** The entry has no Vitest or Node line, so nothing exists to fold into. Remove the L35 "Security: Raised vitest to a patched 4.x for the @vitest/mocker advisories." line and add two `Runtime:` bullets in its place, at the same position in the list:
     - `- Runtime: Node.js 26 is now the minimum (\`engines.node >=26\`).`
     - `- Runtime: Upgraded vitest from 4.1 to 5.1, with vite 8 declared explicitly; closes the @vitest/mocker advisories.` (wrap to a two-space-indented continuation line if it passes 100 characters, as other bullets in the entry do). Where `npm audit` in `mcp-server/` still reports a `@vitest/mocker` advisory, end the line at "declared explicitly." and keep a separate `- Security:` bullet that names Vitest 5 instead of 4.x.
   - **`changelog.md`, WIP entry v2.17.0.** Where the root `npm audit` reports no `@vitest/mocker` advisory, remove the L27 "Security: Raised the workspace-root vitest to a patched 4.x…" line and extend the L14 Vitest Runtime line with a short clause that the upgrade also closes the `@vitest/mocker` advisories. Where an advisory is still reported, keep the Security line and reword it to name Vitest 5 instead of 4.x.
   - Record each `npm audit` result, and any advisory still reported, in the implementation notes. Do not tag or publish, and open no new changelog entry. Run `node scripts/check-version-sync.js`.
7. **Documentation and verification.** Record the coverage scope and the warning handling from steps 2 and 3 in `mcp-server/docs/agents/project-manifest/constraints-testing.md` (and the coverage-scope fact in the `@vitest/coverage-v8` row of `mcp-server/docs/agents/project-manifest/tech-stack.md`). Then run the final gates: root `npm test`, `mcp-server` `npm run build`, `npm test` and `npm run test:coverage`, `node scripts/build-personas.js --check`, `node scripts/validate-workflow-manifest.js`, and the orchestrator pytest suite through `orchestrator/.venv` (unchanged code, run for parity with the earlier plan).

## Dependencies
- Steps 1, 2, 4 and 5 are independent of each other.
- Step 3 follows step 2 (same file; the warning counts are taken before and after on the same config).
- Step 6 is independent of the others; its `npm audit` result decides the wording.
- Step 7 depends on steps 1–6.

## Required Components
- Modified: `scripts/tests/health-checks.test.js`, `mcp-server/vitest.config.ts`, `vitest.config.ts` (conditional, step 3), `docs/agents/project-manifest/development-commands.md`, `scripts/tests/README.md`, `changelog.md`, `mcp-server/changelog.md`, `mcp-server/docs/agents/project-manifest/constraints-testing.md`, `mcp-server/docs/agents/project-manifest/tech-stack.md`.
- No new files, no new dependencies.

## Assumptions
- The earlier plan's work is in place (Node 26 `.nvmrc`, Vitest 5.1.2, vite 8.4.1), as verified in the working tree on 2026-12-02.
- `test.execArgv` is honoured by the pool Vitest 5 uses by default. This is unverified (the documentation page does not name the supported pools), which is why step 3 has a defined fallback.
- The orchestrator virtualenv at `orchestrator/.venv` exists, as it did for the earlier plan's final gate.

## Constraints
- Cross-platform tests only (no `chmod`-based fixtures); see `docs/agents/project-manifest/constraints.md` → Cross-Platform Policy.
- Edit changelogs only within their existing WIP entries, per the Changelog Convention: v2.17.0 in `changelog.md`, v2.14.0 in `mcp-server/changelog.md`. Open no new entry.
- Generated coverage output stays untracked; nothing under `mcp-server/coverage/` is edited or committed.

## Out of Scope
- CI confirmation of the Node 26 run and the orchestrator job — an action only a person with CI access can take; it is a Human Action below.
- Upgrading the STABLE host and other launchers to Node 26 — outside the repository; a Human Action below.
- An npm Dependabot ecosystem — belongs to a separate dependency-survey plan, as in the earlier plan.
- The broken system pytest shim (`/usr/local/bin/pytest` points to a removed python3.14) — a machine environment fix, not a repository change.
- Historical research notes and curation-log entries that still cite Node 18+/22 — dated records, intentionally left as written.
- Tagging or publishing v2.17.0 — a release action for the user.
- Restructuring the two Vitest configs into a shared base — see Structural Improvements.

## Human Actions

| # | Action | When | Why an agent cannot do it |
|---|--------|------|---------------------------|
| 1 | Confirm CI is green on Node 26, including the orchestrator job (the earlier plan could only run its pytest gate through the virtualenv). | After the run | Requires access to the hosted CI results. |
| 2 | Upgrade the STABLE host and any other launcher to Node 26 or newer before they pull this work. | After the run | Changes software outside the repository on machines the agents do not control. |
| 3 | Tag and publish v2.17.0 once the changelog entry is final. | After the run | Releases belong to the user. |
| 4 | Ask the Ledger Task Curator to add two tasks to the ledger task list: the npm Dependabot / dependency-survey plan, and the broken system pytest shim. | After the run | Neither item is in this plan's scope, and they are tracked as tasks rather than carried forward in plans. |

## Acceptance Criteria

- AC-01: `isNodeVersionSufficient` returns `false` for a malformed running version, a `NaN` requirement and an `undefined` requirement, and `readRequiredNodeMajor` returns `null` for an `.nvmrc` that exists but cannot be read; all four paths are asserted by tests.
- AC-02: After `npm run test:coverage` in `mcp-server/`, `mcp-server/coverage/coverage-final.json` has no entry under a `/tests/` path and still has entries under `src/` and `gui/`; the run writes only to `mcp-server/coverage/`.
- AC-03: A full `mcp-server` test run and a full root test run print no `localStorage` `ExperimentalWarning`, with unchanged pass counts — or, where `execArgv` proves ineffective, `constraints-testing.md` documents the `NODE_OPTIONS` workaround and the implementation notes say why.
- AC-04: `docs/agents/project-manifest/development-commands.md` has no TODO marker, the GUI row names the DEV port command and links the GUI Port Convention, and both the root and personas single-test rows carry the Vitest 5 `' > '` `-t` note.
- AC-05: `scripts/tests/README.md` has a "Finding a Suite" section with the discovery commands, and every file it names exists.
- AC-06: Neither the v2.17.0 WIP entry of `changelog.md` nor the v2.14.0 WIP entry of `mcp-server/changelog.md` says "patched 4.x"; the `mcp-server` v2.14.0 entry carries a `Runtime:` line for the Node 26 minimum and one for the Vitest 5.1 upgrade; the advisory wording in both files matches the recorded `npm audit` result; no new changelog entry was opened; `node scripts/check-version-sync.js` passes.
- AC-07: The final gates pass: root `npm test`, `mcp-server` build, test and coverage runs, `node scripts/build-personas.js --check` with 0 errors, `node scripts/validate-workflow-manifest.js`, and the orchestrator pytest suite via its virtualenv.
- AC-08: `mcp-server/docs/agents/project-manifest/constraints-testing.md` and `tech-stack.md` state the coverage scope and the warning handling as actually implemented.

## Testing Strategy
Unit tests for the helper edge cases (step 1). Everything else is configuration and documentation, verified by running the existing suites, inspecting the generated coverage JSON, counting warning lines in the test output, and running the version-sync script. The baseline to compare against is the earlier plan's final gate: root 606 tests, `mcp-server` 5167 tests.

## Test Plan
- `scripts/tests/health-checks.test.js` → `isNodeVersionSufficient`: returns `false` for running versions `'abc'` and `''` with requirement 26 — AC-01
- `scripts/tests/health-checks.test.js` → `isNodeVersionSufficient`: returns `false` for a `NaN` requirement and for an `undefined` requirement — AC-01
- `scripts/tests/health-checks.test.js` → `readRequiredNodeMajor`: returns `null` when `.nvmrc` is a directory inside a temp root (read error path), directory removed in `finally` — AC-01
- Verification run (not a test file): `npm run test:coverage` in `mcp-server/`, then a script one-liner over `mcp-server/coverage/coverage-final.json` asserting no `/tests/` key and the presence of `src/` and `gui/` keys — AC-02
- Verification run: `npm test` in `mcp-server/` and at the root, counting `ExperimentalWarning` lines for `localStorage` in the output — AC-03
- Verification run: `grep -n "TODO" docs/agents/project-manifest/development-commands.md` returns nothing; `grep -n "suite > test" docs/agents/project-manifest/development-commands.md` matches three rows — AC-04
- Verification run: every `scripts/tests/*.test.js` name mentioned in the new README section exists — AC-05
- Verification run: `grep -n "patched 4" changelog.md mcp-server/changelog.md` returns nothing (both hits today sit in the WIP entries, so an empty result proves the removal); `grep -n "^- Runtime:" mcp-server/changelog.md` returns exactly two lines, both above the `## v2.13.0` heading; `grep -c "WIP; UNRELEASED"` is 1 in each file; `node scripts/check-version-sync.js` exits 0 — AC-06
- Final gates listed in AC-07 — AC-07
- Review of `constraints-testing.md` and `tech-stack.md` against the implemented config — AC-08

## Documentation Updates
- `docs/agents/project-manifest/development-commands.md` — GUI row TODO resolved; `-t` note on the root and personas single-test rows (step 4).
- `scripts/tests/README.md` — new "Finding a Suite" section (step 5).
- `mcp-server/docs/agents/project-manifest/constraints-testing.md` — coverage scope and worker warning handling (step 7).
- `mcp-server/docs/agents/project-manifest/tech-stack.md` — coverage scope note on the `@vitest/coverage-v8` row (step 7).
- `mcp-server/changelog.md` — v2.14.0 WIP entry: superseded Security line replaced by two `Runtime:` lines (Node 26 minimum; Vitest 5.1 with vite 8, closing the advisories) (step 6).
- `changelog.md` — v2.17.0 WIP entry: superseded Security line folded into the existing Vitest Runtime line (step 6).

## Risks & Mitigations
| Risk | Mitigation |
|------|------------|
| **`execArgv` does not apply to the worker type and the warning stays, or a worker crashes.** | Step 3 verifies by counting warnings and test results; the fallback removes the key and documents `NODE_OPTIONS`. |
| **Restricting coverage hides code that matters, or the `gui/` include pulls in browser scripts as uncovered noise.** | `gui/**` is included on purpose; step 2 checks both directories appear and adds a targeted `exclude` for `gui/public/**` if needed. No thresholds exist, so no run can fail on the change. |
| **The changelog claims an advisory is closed when it is not.** | Step 6 gates the wording on a recorded `npm audit` at the root and in `mcp-server/`. |
| **The unreadable-file test passes for the wrong reason.** | The fixture is a directory at `.nvmrc`, and the test first asserts the entry exists, so `null` can only come from the read error path. |

## Recommended Workflow
- **Workflow:** standalone
- **Rationale:** Seven small steps in two modules, no new architecture, no pattern departure, and no behaviour change, so a single developer session with self-review is enough.
