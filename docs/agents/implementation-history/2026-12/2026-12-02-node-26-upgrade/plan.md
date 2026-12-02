
# Plan

## Plan Audit Cycles
- Audits: 2 (Sonnet 5.5 ×2) — Plan Auditor v1.15.0
- Architectural Reviews: 1 (Sonnet 5.5 ×1) — Plan Architect Reviewer v2.7.0

## Summary
Upgrade the AI Insights repository to Node.js 26 LTS as a hard minimum. Node 26 is the newest version that both the local machine (v26.12.1) and GitHub-hosted CI (`actions/setup-node`, newest 26.14.0) support; Node 27 is alpha-only and 28 does not exist. CI currently runs Node 20 (end-of-life), docs claim Node ≥ 18, and nothing in the repo declares a version. The plan makes `.nvmrc` the single source of truth, drives CI, `engines`, and the workspace health check from it, aligns the MCP server's TypeScript toolchain with the new runtime, establishes a Node 26 baseline on the current Vitest 4.1, then upgrades Vitest from 4.1 to 5.1 (blocked so far by CI's Node 20; Vitest 5 requires Node ≥ 22.12), and updates all docs. This revision integrates a developer read-through: repaired step cross-references, a fixed manifest list, a dependency-free consistency test, call-time health-check evaluation, a Dependabot check, and the split of the runtime and test-framework changes into separately verified steps. A subsequent architectural review trimmed the verification machinery to the size of the drift it guards: the health check keeps static `label`/`fix` text that points at `.nvmrc`, the consistency test uses count-based text assertions instead of a YAML block scanner, and the action-SHA parity and Dependabot checks are one-time implementation checks rather than permanent test assertions.

## Architectural Context
- CI: `.github/workflows/ci.yml` and `.github/workflows/release-personas.yml`, all `node-version: '20'`. `ci.yml` has five `setup-node` steps, one in each Node-using job: `mcp-server-tests`, `root-scripts-tests`, `orchestrator-tests`, `manifest-validation`, `persona-build-check`. The `orchestrator-tests` job uses Node only to build personas (`npm ci` in `personas/`, `node scripts/build-personas.js`) before `pytest`; its Python comes from `setup-python` 3.11. `ruff` uses no Node. `ci.yml` pins actions by SHA; `release-personas.yml` by tag.
- `.github/dependabot.yml`: tracks the `github-actions` ecosystem only (monthly, `main`); no `npm` entry, no `ignore` or `groups` rules.
- Packages: root `package.json` (ESM, vitest scripts tests), `mcp-server/package.json` (TypeScript, `@types/node ^22.10.5`, `tsc` build, `tsconfig.json` target ES2022 / Node16 resolution), `personas/package.json` (CommonJS), `tools/browser/package.json`. None has `engines`. A fifth manifest, `mcp-server/docs/examples/error-code-provider-example/package.json`, is a documentation example, not a workspace package.
- `scripts/lib/health-checks.js` holds a declarative `HEALTH_CHECKS` registry; entry `node-version` hard-codes minimum 18. `WORKSPACE_ROOT` is a module-level constant. Consumers (`runChecks()`, `scripts/cli.js` L1239–1246) read `label`/`fix` as properties at use time.
- `AGENTS.md` requires toolchain version changes to update `docs/agents/project-manifest/development-commands.md` and each module's `tech-stack.md`, and requires justifying any dependency outside the tech stack.

## Approach / Architecture
1. Add root `.nvmrc` containing `26` — the single declared version.
2. CI reads it via `node-version-file: '.nvmrc'` in every `setup-node` step.
3. The four workspace `package.json` files declare `"engines": { "node": ">=26" }`; the documentation example manifest does not.
4. The health check's `detect()` derives its minimum from `.nvmrc` at call time, never at module load; its `label` and `fix` stay static strings that name `.nvmrc` instead of a number, so no version bump ever touches them.
5. MCP server: `@types/node` → `^26`, `tsconfig` target/lib → ES2024 (Node 26 fully supports it); Node16 module resolution unchanged.
6. A dependency-free consistency test pins the relationships between `.nvmrc`, the workflows and the four manifests, using count-based text assertions. Action-SHA parity and the Dependabot rule check are verified once during implementation, not pinned by the test.
7. Baseline checkpoint: all suites pass on Node 26 with Vitest 4.1 (which supports Node ≥ 24) before the test framework changes.
8. Upgrade Vitest to 5.x in the root and `mcp-server` (with `@vitest/coverage-v8` and an explicit `vite` dev dependency), adapting tests to Vitest 5's breaking changes.
9. Re-verify all suites, then update docs and changelog.

## Rationale
One declared version removes the drift that produced today's state (four different claims: 18, 20, 22, none). Hard minimum avoids a version matrix the user explicitly does not want to maintain. Separating the runtime change from the test-framework change, with a full-suite checkpoint in between, keeps every failure attributable to exactly one of the two.

## Considered Alternatives

| Decision | Chosen Shape | Alternatives Considered | Trade-Off Summary |
|----------|--------------|-------------------------|-------------------|
| Target version | Node 26 LTS | Node 27 (alpha), Node 24 LTS | 27 is unavailable in setup-node and unstable; 24 leaves a newer supported LTS unused. |
| CI version source | `node-version-file: '.nvmrc'` | Literal `'26'` in each job; workflow-level `env` variable | The file also serves local tooling (nvm/fnm) and the health check; an env var only covers one workflow file. |
| Version enforcement | `engines` `>=26` (advisory) | `.npmrc` `engine-strict=true` | Engine-strict would fail installs of any dependency with a narrower engines range for no gain; the health check already warns users. |
| `engines` scope | The four workspace manifests (root, `mcp-server`, `personas`, `tools/browser`) | Every `package.json` in the repo, including `mcp-server/docs/examples/error-code-provider-example/` | The example is copied by third-party provider authors into their own projects; imposing this workspace's runtime minimum on it would be wrong, and it is never installed here. |
| Health-check version evaluation | Call time inside `detect()` only; `label` and `fix` are static strings that reference `.nvmrc` | Accessor properties (`get label()`, `get fix()`) that also read `.nvmrc`; compute once at module load; hard-code `26` in the check | Module-load evaluation freezes the value at import and cannot be stubbed in tests. Accessors would keep the number in the text but turn the one plain-data descriptor into a getter object that any future spread or clone silently freezes; static text naming `.nvmrc` is accurate for every bump and keeps the registry's plain-literal shape. A hard-coded `26` reintroduces the drift. (Design review, Decision 1.) |
| `.nvmrc` formats accepted by the parser | A bare major with an optional `v` (`26`, `v26`); `null` for anything else | Also accept full versions (`26.12.1`), aliases (`lts/*`) | `.nvmrc` is repo-owned and the consistency test pins it to a parseable major; a full version or alias makes the check fail loudly with a fix hint, which is the desired outcome for an unsupported format. (Design review, Decision 1.) |
| Consistency-test workflow parsing | Count-based text assertions per workflow: `setup-node@` occurrences ≥ 1 and equal to `node-version-file: .nvmrc` occurrences; no `node-version:` key anywhere | Indentation-sensitive block scanner; add `yaml` as a root devDependency | Root has no YAML parser (verified in the lockfile) and `AGENTS.md` requires justifying dependencies outside the tech stack. A hand-rolled block scanner is a mini-parser that breaks on reformatting; counts express the one-input-per-step relationship, are robust to formatting, and still fail when a step is added without the file input. (Design review, Decision 2.) |
| Action-SHA parity between workflows | One-time check at implementation (step 3, AC-03) | Permanent assertion in the consistency test | Dependabot's `github-actions` ecosystem updates both files; parity is a stylistic choice, not a Node-version relationship, so a permanent test would pin the wrong thing. (Design review, Decision 2.) |
| Dependabot rule guard | One-time check at implementation (step 4, AC-10), result recorded in the implementation notes | Permanent text scan in the consistency test; add an `npm` ecosystem | No `npm` ecosystem exists, so no rule can hold Vitest, Vite or `@types/node` back, and a text scan for `ignore:` blocks would be brittle against future legitimate config. The `npm` ecosystem is a separate concern (see Structural Improvements). (Design review, Decision 3.) |
| Consistency-test manifest set | Fixed list of the four workspace manifests | Glob discovery of `**/package.json` | A glob would sweep in the documentation example and `node_modules`; a named list states the policy and fails loudly if a listed file disappears. |
| `@types/node` range | Caret on the latest 26.x confirmed against the registry at install time (`26.6.11` as observed during research) | Hard-code `^26.6.11` unverified; bare `^26` | A caret on the confirmed latest keeps the lockfile and the manifest floor aligned; an unconfirmed patch could fail to install. |
| TS target | ES2024 | Keep ES2022; ESNext | ES2024 matches what Node 26 runs natively without ESNext's moving target; TS 5.7 supports it. |
| Upgrade sequencing | Node 26 baseline on Vitest 4.1, then Vitest 5 | Change runtime and Vitest in one step | One combined step leaves every failure ambiguous between two causes; Vitest 4.1.12 declares `>=24.0.0`, so the baseline is possible. |
| Vitest version | 5.x (latest 5.1.2), both packages in lockstep | Stay on 4.1; upgrade only `mcp-server` | Node 26 removes the blocker; two Vitest majors in one repo would split test conventions and docs. |
| Vitest 5 `clearMocks` default | Accept the new default (`true`) and fix tests that relied on mock state carrying across tests | Set `clearMocks: false` in both configs | Clearing between tests is the safer isolation; pinning the old default keeps a hidden cross-test coupling. Fall back to `false` only per file if a suite genuinely needs it, with a comment. |
| `vite` dependency | Explicit `vite` devDependency (`^8`) in root and `mcp-server` | Rely on npm auto-installing the peer | Vite became a peer in Vitest 5; an explicit range makes the resolved major visible and reviewable. |
| Test matrix | Single Node 26 | 24 + 26 matrix | User ruled out supporting older versions. |

## Pattern Alignment
- Follows SHA-pinned action usage in `.github/workflows/ci.yml`; unchanged pins (only `with:` inputs change).
- Follows the declarative `HEALTH_CHECKS` descriptor pattern in `scripts/lib/health-checks.js`; the `node-version` descriptor stays a plain object literal with the `{id,label,cost,detect,fix}` shape and static string `label`/`fix`, like its neighbours; only `detect()` reads `.nvmrc`. No departure; the typedef and the registry-shape test are untouched.
- Follows the root test layout (`scripts/tests/*.test.js`, Vitest, `vitest.config.ts` include glob) for the new consistency test; no new dependency.
- Keeps Node16 module resolution and `.js` import extensions (`mcp-server/docs/agents/project-manifest/constraints.md`).
- New pattern: root `.nvmrc` as version source — justified by removing six duplicated CI literals plus the health-check literal.

## Structural Improvements

| Structure | Observation | Decision | Reason |
|-----------|-------------|----------|--------|
| `.github/workflows/ci.yml`, `release-personas.yml` | Version literal duplicated six times | Promoted to step 3 | Single source via `.nvmrc` stops future drift. |
| `scripts/lib/health-checks.js` `node-version` | Minimum 18 hard-coded in label, detect, fix | Promoted to step 6 | Reading `.nvmrc` in `detect()` at call time keeps the check in sync automatically and testable; static text naming `.nvmrc` removes the number from `label`/`fix` entirely. |
| Package manifests | No `engines` declaration | Promoted to step 2 | Makes the requirement visible to npm and agents. |
| `.github/workflows/release-personas.yml` | Actions pinned by tag, `ci.yml` by SHA | Promoted to step 3 | File is already being edited; pin `checkout` and `setup-node` to the same SHAs `ci.yml` uses (`softprops/action-gh-release` stays as is — its SHA is unverified in research). |
| `.github/dependabot.yml` | Covers `github-actions` only; npm dependencies (Vitest, Vite, `@types/node`) are not tracked | Rejected | Adding an `npm` ecosystem opens a PR stream across four manifests and belongs to a dependency-survey plan; this plan only verifies once that no rule conflicts (step 4). |
| `vitest.config.ts`, `mcp-server/vitest.config.ts` | Two near-identical configs, no shared base | Rejected | Different `include`, `setupFiles`, server settings; Vitest 5 no longer walks parent configs, so a shared base would need explicit imports for little gain. |
| `docs/agents/project-manifest/development-commands.md` | Open TODO about an unrecorded minimum | Promoted to step 12 | The plan settles the minimum; the TODO resolves. |

## Detailed Steps
1. **Add `.nvmrc`** (new file, repo root) containing `26` and a trailing newline.
2. **Declare engines.** Add `"engines": { "node": ">=26" }` to exactly these four manifests: `package.json`, `mcp-server/package.json`, `personas/package.json`, `tools/browser/package.json`. Do not add it to `mcp-server/docs/examples/error-code-provider-example/package.json` (documentation example; see Out of Scope).
3. **Update CI.** In `.github/workflows/ci.yml`, replace `node-version: '20'` with `node-version-file: '.nvmrc'` in all five `setup-node` steps (jobs `mcp-server-tests`, `root-scripts-tests`, `orchestrator-tests`, `manifest-validation`, `persona-build-check`), and do the same in `.github/workflows/release-personas.yml`, keeping existing `cache`/`cache-dependency-path` inputs. In `orchestrator-tests` the Node step only serves the persona build; the path is resolved from the repository root, so no `.nvmrc` is added under `orchestrator/` and its Python setup is untouched. In `release-personas.yml`, replace `actions/checkout@v7` and `actions/setup-node@v7` with the SHA pins used in `ci.yml` (`9c091bb21b7c1c1d1991bb908d89e4e9dddfe3e0 # v7.0.0`, `820762786026740c76f36085b0efc47a31fe5020 # v7.0.0`). Before leaving the step, compare the `actions/checkout@` and `actions/setup-node@` refs of the two files by grep and confirm they match (AC-03); this is a one-time check, not a test assertion, because Dependabot keeps both files in step from here on.
4. **Dependabot compatibility check.** Confirm `.github/dependabot.yml` has no `ignore` or `groups` rule naming `vitest`, `@vitest/*`, `vite` or `@types/node`, and no `npm` ecosystem rule that would pin their majors. Verified at planning time: the file holds a single `github-actions` entry with no such rules, so no edit is expected. If the file has changed by implementation time and a conflicting rule exists, remove or widen that rule. Record the outcome of the check in the implementation notes. This is a one-time check; no test assertion guards it, since without an `npm` ecosystem entry there is no rule for a guard to protect.
5. **MCP server toolchain.** Before editing, confirm the latest `@types/node` 26.x with `npm view @types/node@26 version` (research observed `26.6.11`; not re-verified since) and set `@types/node` in `mcp-server/package.json` to a caret on that confirmed version. In `mcp-server/tsconfig.json` set `target` to `ES2024` and `lib` to `["ES2024"]`. Run `npm install` in `mcp-server/` to update `mcp-server/package-lock.json`. Fix any type errors `npm run build` surfaces.
6. **Health check from `.nvmrc`, evaluated at call time.** In `scripts/lib/health-checks.js`:
   - Add a pure, exported parser (new, `parseNvmrcMajor(text)`): trim the content; accept a bare major with an optional `v` (`/^v?(\d+)$/`, e.g. `26`, `v26`) and return it as a number; return `null` for anything else, including empty content, full versions such as `26.12.1`, `lts/*`, `node`, and garbage. Exported because the consistency test (step 7) imports it.
   - Add an exported reader (new, `readRequiredNodeMajor(root = WORKSPACE_ROOT)`) that reads `<root>/.nvmrc` on every call and returns `parseNvmrcMajor()` of it, or `null` when the file is missing or unreadable. Never cache the result. Exported so tests can point it at a temp root.
   - Add an exported pure comparator (new, `isNodeVersionSufficient(runningVersion, requiredMajor)`) returning `false` when `requiredMajor` is `null` or the running major is lower. Exported because `detect()` reads the real `process.versions.node`, so the lower-major failure path AC-06 requires can only be tested through the comparator directly.
   - Rewrite the `node-version` descriptor so `detect()` returns `isNodeVersionSufficient(process.versions.node, readRequiredNodeMajor())`. `label` and `fix` stay plain string literals, now naming `.nvmrc` instead of a number: label `Node.js matches .nvmrc`, fix `Install the Node.js major named in .nvmrc (e.g. nvm install && nvm use) from https://nodejs.org`. The descriptor stays a plain object literal like its neighbours; no getters. Nothing in the module computes the version at import.
7. **Add the consistency test** (new file `scripts/tests/node-version-consistency.test.js`, no new dependency). It reads files as text and asserts:
   - `.nvmrc` parses to a major via `parseNvmrcMajor()`.
   - Workflows (`.github/workflows/ci.yml`, `.github/workflows/release-personas.yml`), each read as text, with count-based assertions and no block parsing: the number of matches of `actions/setup-node@` is at least 1 and equals the number of matches of `node-version-file:\s*['"]?\.nvmrc['"]?`; and no line matches `node-version:\s` (the `node-version` key itself; `node-version-file:` does not match because `-file` follows `node-version`).
   - A fixed list of the four workspace manifests (root, `mcp-server`, `personas`, `tools/browser`) each has `engines.node === '>=' + major`; a missing listed file fails the test. No glob discovery.
   - Action-SHA parity (AC-03) and the Dependabot check (AC-10) are deliberately not asserted here; steps 3 and 4 verify them once.
8. **Baseline checkpoint on Node 26 with Vitest 4.1.** Run `npm install` at the root, in `personas/` and `tools/browser/` (the `mcp-server/` lockfile was refreshed in step 5) on Node 26, keeping only the lockfile changes that result. Then run every suite as in step 10 — still on Vitest 4.1.12, which declares Node `>=24.0.0`. Every failure here is a Node 26 (or step 1–7) issue; fix it in this step. Record the baseline result (pass counts per suite) in the implementation notes so step 9's failures are attributable to Vitest alone.
9. **Upgrade Vitest to 5.x.** Confirm the current `vitest`, `@vitest/coverage-v8` and `vite` 8.x versions with `npm view` (research observed `5.1.2`). Root `package.json`: `vitest` → caret on the confirmed 5.x, add `vite` `^8` as devDependency. `mcp-server/package.json`: `vitest` and `@vitest/coverage-v8` → the same caret, add `vite` `^8`. Run `npm install` at the root and in `mcp-server/`. Extend `scripts/tests/node-version-consistency.test.js` to assert root and `mcp-server` `vitest` ranges are identical and start at major 5. Then adapt to the Vitest 5 breaking changes listed in the research brief:
   - Run both suites; for failures caused by the new `clearMocks: true` default, fix the test to set up its mocks per test (`beforeEach`), not by disabling the default globally.
   - Move any `vi.mock` / `vi.unmock` / `vi.hoisted` call nested inside a function or block to module top level; check every file that uses these APIs (find them by grep at implementation time).
   - Replace any `.sequential` / `sequential` option with `concurrent: false` (only a test title mentions "sequential" today — confirm).
   - Await any unawaited async assertion that now fails; review `toThrow('')` and `expect.poll` uses.
   - Confirm `npm run test:coverage` in `mcp-server/` still writes to `mcp-server/coverage/` (ignored path recorded in `generated-artefacts.md`); if Vitest 5 writes artifacts to a new `.vitest/` folder, add it to the root `.gitignore` and record it under Ignored Generated Artefacts in `docs/agents/project-manifest/generated-artefacts.md`.
10. **Final verification on Node 26.** Run `npm test` at root, `npm run build && npm test && npm run test:coverage` in `mcp-server/`, `node scripts/build-personas.js --check`, `node scripts/validate-workflow-manifest.js`, and `pytest` in `orchestrator/`. Compare against the step 8 baseline: no test that passed there may now be skipped or removed.
11. **Run the Verification by Change Type checks** listed in `docs/agents/project-manifest/development-commands.md` for toolchain and script changes, and report any that could not be run.
12. **Documentation** — see Documentation Updates.
13. **Changelog.** Add entries to the WIP `v2.17.0` section of `changelog.md` following the Changelog Convention in `docs/agents/project-manifest/constraints.md`.

## Dependencies
- Step 1 precedes steps 3, 6 and 7.
- Steps 2 and 3 precede step 7 (the test asserts their results). Step 4 has no downstream dependent other than the step 8 checkpoint.
- Step 6 precedes step 7 (the test imports `parseNvmrcMajor()`).
- Steps 1–7 precede step 8 (baseline checkpoint); step 5 precedes step 8 because it refreshes the `mcp-server` lockfile the baseline runs against.
- Step 8 precedes step 9: Vitest changes only after the Node 26 baseline is green.
- Step 9 precedes step 10; step 10 precedes step 11.
- Steps 12–13 follow step 11.

## Required Components
- `.nvmrc` (new, repo root)
- `.github/workflows/ci.yml`, `.github/workflows/release-personas.yml`
- `.github/dependabot.yml` (checked; edited only if a conflicting rule has appeared)
- `package.json`, `mcp-server/package.json`, `mcp-server/package-lock.json`, `mcp-server/tsconfig.json`, `personas/package.json`, `tools/browser/package.json`, related lockfiles
- `scripts/lib/health-checks.js`, `scripts/tests/health-checks.test.js`
- `scripts/tests/node-version-consistency.test.js` (new)
- `vitest.config.ts`, `mcp-server/vitest.config.ts`, and any test files under `scripts/tests/` and `mcp-server/tests/` needing Vitest 5 adaptations
- Possibly `.gitignore` and `docs/agents/project-manifest/generated-artefacts.md` (step 9)
- Docs listed below

## Assumptions
- GitHub-hosted `ubuntu-latest` runners resolve `26` via `setup-node` (verified in `actions/node-versions` manifest: 26.14.0).
- All npm dependencies run on Node 26 (no deprecated API usage found); step 8 tests this before any other variable changes.
- Vitest 4.1.12 runs on Node 26 (verified: its `engines.node` is `^20.0.0 || ^22.0.0 || >=24.0.0`).
- Agents executing the plan run Node 26 locally (verified v26.12.1).
- **Open:** the exact latest versions of `@types/node` 26.x, `vitest` 5.x, `@vitest/coverage-v8` 5.x and `vite` 8.x at implementation time. Research observed `26.6.11` and `5.1.2` on 2026-12-02; steps 5 and 9 re-confirm against the registry before writing ranges.
- **Open:** which other launchers start the MCP server or the browser tool (MCP client configurations, version-manager setups, shell aliases). The repository does not record them; Human Action 3 covers them.

## Constraints
- Single repository (`ai-insights`); no symlink switching needed.
- Keep Node16 module resolution in `mcp-server`.
- No release; version fields are touched only through the changelog convention.
- No new dependency for the consistency test.

## Out of Scope
- `ai-persona-builder` and `cli-menu` Node upgrades — user limited this plan to AI Insights.
- Node 27/28 — not released and unavailable in `setup-node`.
- `engine-strict` npm enforcement — would break installs on dependencies with narrow engine ranges; advisory `engines` plus the health check suffices.
- `engines` in `mcp-server/docs/examples/error-code-provider-example/package.json` — a documentation example that third-party provider authors copy into their own projects; it is never installed in this workspace and must not carry this workspace's runtime minimum.
- Other dependency major upgrades beyond Vitest/Vite/`@types/node` — handled by a dependency survey, not this runtime upgrade.
- TypeScript major upgrade (5.x → newer) — independent of the runtime upgrade.
- Python version in CI (`3.11`) — unrelated toolchain.
- Node versions mentioned in dated records — `docs/agents/research/` (e.g. `2026-07-17-browser-mcp-service.md` L30), `docs/agents/plans/`, `docs/agents/implementation-history/`, `docs/history/`, `docs/discussions/` and archived changelog sections — these record what was true when written, not current requirements, so rewriting them would falsify the record.

## Human Actions

| # | Action | When | Why an agent cannot do it |
|---|--------|------|---------------------------|
| 1 | Push the branch and confirm the GitHub Actions run is green on Node 26 | After the run | Agents do not push or access CI runs. |
| 2 | Ensure the STABLE workspace host runs Node 26 before merging, since the live MCP server runs from there | After the run | Changing the live environment is the owner's operation. |
| 3 | Before merging, ensure every other launcher of the MCP server or the browser tool resolves to Node 26: MCP client configurations that name a `node` binary or path, version-manager defaults (nvm/fnm/volta/asdf aliases), and any scripts or shells that pin an older Node | After the run | These configurations live outside the repository on the owner's machines and are not recorded anywhere an agent can read. |

## Acceptance Criteria
- AC-01: A root `.nvmrc` contains `26`.
- AC-02: Every `setup-node` step in `.github/workflows/` uses `node-version-file: '.nvmrc'`; no `node-version: '20'` remains; no `.nvmrc` exists outside the repo root.
- AC-03: `release-personas.yml` pins `actions/checkout` and `actions/setup-node` by the same SHAs as `ci.yml` (verified once at implementation; not a permanent test assertion).
- AC-04: Root, `mcp-server`, `personas`, and `tools/browser` `package.json` declare `"engines": { "node": ">=26" }`; `mcp-server/docs/examples/error-code-provider-example/package.json` is unchanged.
- AC-05: `mcp-server` uses `@types/node` `^26.x` (caret on a registry-confirmed version), targets ES2024, and `npm run build` succeeds.
- AC-06: The `node-version` health check's `detect()` derives its minimum from `.nvmrc` at call time, passes on Node 26, and fails on a lower major or an unreadable or unparseable `.nvmrc`; its `label` and `fix` are static strings that name `.nvmrc` and contain no version number; `.nvmrc` parsing accepts `26` and `v26` and returns `null` for full versions, `lts/*`, `node`, empty and garbage content.
- AC-07: All root, MCP server, persona-build, manifest-validation, and orchestrator test suites pass on Node 26.
- AC-08: No file listed in Documentation Updates claims Node 18, 20, or 22 as the requirement or ES2022 as the MCP server target; `docs/references/menu-guide.md` shows the health-check label `Node.js matches .nvmrc`; the manifest records Node 26 as the minimum, and the changelog records the change.
- AC-09: Root and `mcp-server` use identical `vitest` 5.x ranges (with `@vitest/coverage-v8` on the same range and an explicit `vite` `^8` devDependency in `mcp-server`, `vite` also in root); no config sets `clearMocks: false` globally; `npm run test:coverage` succeeds.
- AC-10: `.github/dependabot.yml` has no `ignore` or `groups` rule naming `vitest`, `vite` or `@types/node` at implementation time, and the check's outcome is recorded in the implementation notes (one-time check; not a permanent test assertion).
- AC-11: All suites pass on Node 26 with Vitest 4.1 before the Vitest upgrade, and the baseline pass counts are recorded in the implementation notes.

## Testing Strategy
Establish a full-suite baseline on Node 26 with the current Vitest before changing the test framework, then re-run every suite after the Vitest upgrade and compare. Unit-test the new health-check helpers with pure inputs and temp-dir fixtures, and pin the cross-file version relationships in a dependency-free consistency test. CI itself is verified by the user after pushing.

## Test Plan
- `scripts/tests/health-checks.test.js` — `parseNvmrcMajor()` returns `26` for `26`, `26\n`, `  26  `, `v26`; returns `null` for `''`, whitespace only, `26.12.1`, `lts/*`, `node`, `twenty-six`, `v` — AC-06
- `scripts/tests/health-checks.test.js` — `readRequiredNodeMajor()` returns `26` for the real workspace root; returns `null` for a temp dir without `.nvmrc` and for a temp dir whose `.nvmrc` holds garbage — AC-01, AC-06
- `scripts/tests/health-checks.test.js` — call-time evaluation: write `.nvmrc` `26` to a temp root, read it, overwrite with `27`, read again in the same module instance and get `27` (no caching) — AC-06
- `scripts/tests/health-checks.test.js` — `isNodeVersionSufficient()`: `('26.12.1', 26)` true, `('27.0.0', 26)` true, `('24.11.0', 26)` false, `('26.0.0', null)` false — AC-06
- `scripts/tests/health-checks.test.js` — `node-version` descriptor: `detect()` passes on the running Node 26; `label` and `fix` are plain string data properties (not accessors) that contain `.nvmrc` and no digit; existing registry-shape test still passes unchanged — AC-06
- New `scripts/tests/node-version-consistency.test.js` — for each workflow file: count of `actions/setup-node@` ≥ 1 and equal to count of `node-version-file: .nvmrc` lines (either quote style); no line matches `node-version:\s` — AC-02
- `scripts/tests/node-version-consistency.test.js` — the fixed list of four manifests each has `engines.node === '>=' + .nvmrc major`; a missing listed file fails — AC-04
- Step 3 one-time check: `grep -hoE "actions/(checkout|setup-node)@[0-9a-f]+" .github/workflows/ci.yml .github/workflows/release-personas.yml | sort | uniq -c` shows exactly one distinct ref per action — AC-03
- Step 4 one-time check: read `.github/dependabot.yml` and record in the implementation notes that it has no `npm` ecosystem and no `ignore`/`groups` rule naming `vitest`, `vite` or `@types/node` — AC-10
- `scripts/tests/node-version-consistency.test.js` (extended in step 9) — root and `mcp-server` `vitest` ranges are identical and start at major 5 — AC-09
- Step 8 baseline: root `npm test`, `mcp-server` `npm run build && npm test`, `node scripts/build-personas.js --check`, `node scripts/validate-workflow-manifest.js`, `orchestrator` `pytest` on Node 26 with Vitest 4.1, pass counts recorded — AC-07, AC-11
- Step 10: the same suites plus `mcp-server` `npm run test:coverage` under Vitest 5, every test that passed in the baseline still passing with no skips added — AC-05, AC-07, AC-09
- `find . -name .nvmrc -not -path '*/node_modules/*'` returns only `./.nvmrc` — AC-02
- `git diff --quiet -- mcp-server/docs/examples/error-code-provider-example/package.json` — AC-04
- `grep -nE 'Node(\.js)?\*{0,2} *(>=|≥) *(18|20|22)\b|Node\.js (18|20|22)\b|ES2022'` over every file listed in Documentation Updates except `changelog.md` returns nothing; the pattern allows markdown emphasis between the name and the operator (`- **Node.js** >= 18`), so the README forms are caught — AC-08
- `grep -n 'Node.js matches .nvmrc' docs/references/menu-guide.md` returns the health-check row — AC-08

## Documentation Updates
- `README.md` — requirements: Node.js ≥ 26 (L58); browser-tool line (L60) folds into the general requirement.
- `mcp-server/README.md` — L46: Node.js ≥ 26.
- `docs/agents/project-manifest/development-commands.md` — L11 Node row: `.nvmrc` is the source of truth, minimum 26 enforced via `engines` and health check, CI reads `.nvmrc`; remove the TODO.
- `docs/agents/project-manifest/development-commands.md` — single-test row (L48): `-t` matches nested names joined with `' > '` in Vitest 5.
- `mcp-server/docs/agents/project-manifest/tech-stack.md` — L9 target ES2024; add runtime Node ≥ 26 and `@types/node` 26.
- `mcp-server/docs/agents/project-manifest/tech-stack.md` — Vitest and `@vitest/coverage-v8` 5.x, `vite` dev dependency.
- `mcp-server/docs/agents/project-manifest/constraints-testing.md` — L13 CI gate runs the Node version from `.nvmrc` (26); note the Vitest 5 `clearMocks` default and top-level-only `vi.mock` rule if those sections describe mocking.
- `personas/docs/agents/project-manifest/tech-stack.md` — L7 runtime Node.js ≥ 26.
- `docs/agents/project-manifest/root-tooling.md` — L47 `scripts/lib/health-checks.js` row: add the new exports `parseNvmrcMajor(text)`, `readRequiredNodeMajor(root?)` and `isNodeVersionSufficient(runningVersion, requiredMajor)`, and note that the `node-version` check's `detect()` reads `.nvmrc` at call time while its label and fix text point at `.nvmrc` rather than naming a version.
- `AGENTS.md` — Project Statistics table (L183): MCP server language `TypeScript (ES2024)`, runtime `Node.js ≥ 26 (ESM)`; personas runtime `Node.js ≥ 26 (CommonJS)`.
- `mcp-server/AGENTS.md` — project table: L200 `TypeScript 5.7.2 (ES2024 target)`, L201 runtime `Node.js ≥ 26 (ESM)`.
- `mcp-server/gui/docs/agents/project-manifest/tech-stack.md` — L9 `TypeScript (ES2024, ESM)` (the GUI compiles under `mcp-server/tsconfig.json`), L10 runtime `Node.js ≥ 26`.
- `docs/references/menu-guide.md` — L25 health-check row: check `Node.js matches .nvmrc`, verifies "Current Node.js major meets the major named in `.nvmrc`".
- `docs/references/persona-quickstart-ide.md` — L18 `Node.js ≥ 26`; L67 `- **Node.js** >= 26`.
- `docs/references/development.md` — L71: replace the Playwright line with a statement that the workspace minimum (Node 26, from `.nvmrc`) covers the Playwright CLI; L80–L81: the `mcp-server-tests` and `root-scripts-tests` rows read `(Node.js from .nvmrc)`; add a sentence under the table that every Node-using job reads `.nvmrc` via `node-version-file`. The other rows name no Node version and stay as they are.
- `docs/agents/project-manifest/live-workspace.md` — note that the host running the live Ledger server, and every client that launches it, needs Node ≥ 26 (per `.nvmrc`).
- `changelog.md` — WIP v2.17.0 entry: Node 26 is now the minimum; CI moved from Node 20; Vitest upgraded to 5.

## Risks & Mitigations
| Risk | Mitigation |
|------|------------|
| **A dependency misbehaves on Node 26** | Step 8 runs every suite on 26 with the unchanged Vitest 4.1 before any test-framework change; fix or pin inside that step. |
| **Runtime and Vitest failures become indistinguishable** | Step 8 baseline precedes step 9; step 10 compares against the recorded baseline. |
| **Live STABLE MCP server, or another launcher, runs on older Node after merge** | Human Actions 2 and 3; the health check flags it immediately. |
| **ES2024 target changes emitted output subtly** | Full MCP test suite plus `ensureMcpDistFresh`-driven root tests rebuild `dist/` (steps 8 and 10). |
| **Vitest 5 behaviour changes (`clearMocks`, unawaited assertions) surface many failing tests** | Fix tests, never weaken globally; the change is its own step (9) against a green baseline, and the suite is the oracle. |
| **Coverage file set changes under new include/exclude matching** | No thresholds are configured; step 10 confirms the report still covers `src/`. |
| **A `setup-node` step is added or reformatted without the `.nvmrc` input** | The count-based assertions are independent of indentation and step layout: the `setup-node@` count must be at least 1 and equal the `node-version-file` count, and any `node-version:` key anywhere fails the test. |
| **Health-check output no longer shows the required major** | The label and fix name `.nvmrc`, which holds a single bare major pinned by the consistency test, so the number is one file-open away; the trade is accepted to keep the descriptor plain data (design review, Decision 1). |
| **A conflicting Dependabot rule or SHA drift appears after this plan** | Both are one-time checks now. SHA drift is prevented by Dependabot's `github-actions` ecosystem updating both workflows; an `npm` ecosystem, which is what could introduce a conflicting rule, is a separate future plan whose own review covers it. |
| **Pinned registry version does not exist or has moved** | Steps 5 and 9 confirm versions with `npm view` before writing ranges. |
| **`.nvmrc` deleted or malformed** | Health check fails loudly with a fix hint; consistency test fails in CI. |

## Recommended Workflow
- **Workflow:** standalone
- **Rationale:** A single-repository, mostly mechanical toolchain change with one small code change, a test-framework major upgrade, and their tests; one developer session with self-review covers it.
