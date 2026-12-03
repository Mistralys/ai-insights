
# Plan

## Plan Audit Cycles
- Audits: none — Plan Auditor v1.15.0
- Architectural Reviews: none — Plan Architect Reviewer v2.7.0

## Prior Project Context

- **Strategic vision:** the long-term secondary goal is reliability, including the headless orchestrator workflow. That workflow depends on the tool signatures the Ledger MCP server advertises in `tools/list`. Protecting those signatures across the zod major is the main design driver below.
- **Insights consulted:** `acc856a9-5018-4bfe-8b80-03c4058186b8`, the metadata-field Zod shape, and `8b900521-a71e-4095-bfa1-0212be01a92f`, which says not to put `.default()` on override schemas. Both stay valid under zod 4. Insight `06fb83c1-…` records a PHPUnit 13 failure where a major version silently ignored old annotations. It is the same class of failure as zod 4 silently ignoring `errorMap`. So the plan sweeps the whole tree for v3-only APIs in one pass instead of waiting for tests to fail. No stored insight covers zod majors or the schema-integrity guard, and none is overtaken by this plan.

## Summary

Upgrade `zod` in the Ledger MCP server (`mcp-server/`) from `^3.24.1` to `^4.6.7`. This closes the high-severity advisory GHSA-mrhx-c7xc-m3w5: memory exhaustion when validating oversized constrained collections, fixed only in zod ≥ 4.6.6. In the same run, raise `vitest` / `@vitest/coverage-v8` to the first patched 4.x release. That closes the moderate `@vitest/mocker` advisories GHSA-qxg6-89mg-rqv8 and GHSA-xp26-3454-mjgp, so `npm audit` for the MCP server ends clean.

The installed MCP SDK (`1.32.1`) already accepts `zod ^3.25 || ^4.0`, so the SDK does not change. Most of the work is migrating the v3-only APIs that zod 4 removes, renames or silently ignores. Three of them would ship regressions without failing the build:

- the task-colour `errorMap` messages are ignored by zod 4;
- the GUI's value-redaction set in `describeZodIssues()` is keyed on issue codes that zod 4 renamed;
- zod 4's RFC-strict `uuid()` would reject IDs that zod 3 accepted.

## Architectural Context

- **Dependencies:** `mcp-server/package.json` declares `zod`, `@modelcontextprotocol/sdk ^1.30.0` (1.32.1 installed), and dev dependencies `vitest` / `@vitest/coverage-v8 ^4.1.11`. An `overrides` block pins transitive advisories. No other workspace package uses zod.
- **How the SDK serialises schemas:** for v4 schemas (detected via `schema._zod`), `@modelcontextprotocol/sdk/dist/esm/server/zod-json-schema-compat.js` calls `zod/v4-mini`'s `toJSONSchema(schema, { io: 'input' })`. For v3 schemas it uses the vendored `zod-to-json-schema`. `server/zod-compat.js#getObjectShape()` reads `_zod.def.shape` for v4. This means the JSON Schema each tool advertises is produced by a different converter after the upgrade.
- **Schemas first:** all storage and tool-input schemas are Zod (`mcp-server/src/schema/`, `src/tools/`, `src/error-codes/`, `src/gui/`). Tools register outer `z.object` input schemas through `registerAllTools()` / `TOOL_MODULES` in `src/tools/registry.ts`.
- **Shared field helpers:** `src/schema/common.ts` holds `numericInput()` and its named wrappers (`numberInput`, `positiveIntInput`, `nonNegativeIntInput`, `confidenceInput`). These are field-level `z.preprocess` wrappers.
- **GUI server:** `mcp-server/gui/api-*.ts` are HTTP handlers. They import schemas and `describeZodIssues()` from `src/`, they run through `tsx`, and **`tsc` does not type-check them**; `tsconfig.json` includes `src/**/*` only, and `tests/` is excluded too.
- **Redaction contract:** `src/gui/errors.ts#describeZodIssues()` never lets a rejected value reach an HTTP error message. It does this by replacing the message of the issue codes in `VALUE_ECHOING_ISSUE_CODES`. The contract is stated in `mcp-server/gui/docs/agents/project-manifest/constraints.md` (L193).
- **Regression guard:** `tests/tools/schema-integrity.test.ts` guards the advertised tool signatures. It is built on `instanceof z.ZodObject` and the v3-only `zod-to-json-schema`, and is the enforcement of the rule *Do Not Use `.refine()`, `.transform()`, or `.superRefine()` on Outer Tool Schemas* in `constraints-code-style.md`.
- **Workspaces:** the run happens on a dedicated branch in the DEV workspace of AI Insights. The STABLE workspace hosts the live Ledger server, which the agentic workflow keeps using while this plan runs; its `dist/` and `node_modules/` stay on zod 3 until the branch is merged and STABLE is rebuilt (hub `docs/agents/project-manifest/live-workspace.md`). Every path in this plan is relative to the DEV checkout of `ai-insights`.

## Approach / Architecture

1. **Snapshot before changing anything.** Record the advertised `tools/list` payload, the GUI/test type diagnostics and the test results under zod 3. The upgrade is then judged by diff, not by inspection.
2. **Bump the dependencies** in one manifest change: zod to `^4.6.7`, and vitest plus its coverage plugin to the first patched 4.x. Regenerate the lockfile. The SDK constraint is unchanged.
3. **Migrate with the v4 API, not compatibility shims.** Every zod 4 change that alters behaviour or is deprecated, in a file this plan already has to touch, moves to the v4 form:
   - `errorMap` → `error`
   - single-argument `z.record` → two-argument form
   - `z.ZodIssueCode.custom` → `'custom'`
   - `z.ZodTypeAny` → `z.ZodType`
   - `ZodError#flatten()` → `z.flattenError()`
4. **Decide UUID validation once.** A new shared field constructor, `uuidField()` in `src/schema/common.ts`, returns `z.guid()`. That keeps zod 3's 8-4-4-4-12 hex acceptance, so live data and test fixtures keep validating. All 17 `z.string().uuid()` sites use it.
5. **Re-key the GUI redaction set** to the zod 4 issue codes (`invalid_value`, `invalid_union`). The never-echo guarantee then holds through code paths, not just through zod 4's current default message text.
6. **Re-base the schema-integrity guard on what actually reaches clients.** Connect a real `McpServer` with all tools registered to an SDK `Client` over `InMemoryTransport`. Assert on `client.listTools()`. Keep a structural assertion (`_zod.def.type === 'object'`) for the one outer-schema shape that still breaks under v4: `.transform()` / `.pipe()` / outer `z.preprocess`.
7. **Narrow the outer-schema rule** in `constraints-code-style.md` to match zod 4. Outer `.transform()` and `.pipe()` still blank the schema shape. Outer `.refine()` / `.superRefine()` no longer do, but stay disallowed for project-path exclusivity under the existing *project_path wins* rule.
8. **Diff against the baselines**, then update the manifests and the changelog.

## Rationale

- **The major is unavoidable.** There is no zod 3.x patch for GHSA-mrhx-c7xc-m3w5, so the advisory cannot be closed with an override.
- **The SDK needs no move.** The installed SDK already supports zod 4, and its converter uses zod 4's own `toJSONSchema`. A probe confirmed that `numericInput()` (`z.preprocess`) fields still advertise `type: number|integer` with `io: 'input'`. The one SDK-facing risk is that the converter changed. The tools/list baseline diff covers it, and the reworked guard pins it.
- **Lenient UUIDs over strict ones.** Zod 3 accepted any hex 8-4-4-4-12 string. Stored IDs written by earlier versions, by migration scripts or by hand are not guaranteed to be RFC-valid, and about 110 test fixtures are not (`00000000-0000-0000-0000-000000000001`, `aaaaaaaa-0000-…`). Tightening validation on live data inside a security patch would turn a dependency bump into a data-compatibility change. `z.guid()` keeps the exact v3 contract.
- **Re-key the redaction set rather than delete it.** Zod 4's default messages for `invalid_value` / `invalid_union` do not quote the received value today. The redaction is a guarantee of this codebase, not of zod's message wording, so it stays and is aligned with the codes that now exist. The old codes can no longer occur, so leaving them would make the guard dead code.
- **A real `tools/list` makes the strongest guard.** The v3 guard asserted a zod class (`ZodEffects`) that no longer exists, plus a converter the SDK no longer uses for v4 schemas. Asserting the payload clients receive is converter-independent, so it survives the next SDK or zod change too.
- **Vitest is in scope.** The request is to clear the MCP server's advisories. The vitest fix is in range, costs one manifest line, and shares the lockfile regeneration.

## Considered Alternatives

| Decision | Chosen Shape | Alternatives Considered | Trade-Off Summary |
|----------|--------------|-------------------------|-------------------|
| How to close the zod advisory | Direct upgrade to `zod ^4.6.7` | (a) `overrides` pin; (b) import `zod/v3` from the v4 package as a compatibility subpath | No v3 release carries the fix, so (a) cannot work. (b) keeps the v3 implementation, which is the vulnerable code path, so it would not close the advisory. |
| UUID validation semantics | Shared `uuidField()` returning `z.guid()` | (a) `z.uuid()` (RFC-strict) and rewrite ~110 test fixtures; (b) inline `z.guid()` at 17 sites | (a) can reject existing live IDs, a data-compatibility change hidden inside a security fix. (b) scatters a deliberate decision across 17 sites with nothing to document it. |
| Redaction of value-echoing issues | Re-key `VALUE_ECHOING_ISSUE_CODES` to `invalid_value`, `invalid_union` | (a) Drop the set, since zod 4 messages do not echo values; (b) redact every issue message | (a) makes the security guarantee depend on zod's wording. (b) loses useful messages such as length limits and custom colour text for no security gain. |
| Schema-integrity guard | Real `McpServer` + `InMemoryTransport` + `Client.listTools()`, plus a `_zod.def.type === 'object'` structural check | (a) Swap `zodToJsonSchema` for `z.toJSONSchema` and keep the mock; (b) import the SDK's internal `toJsonSchemaCompat` | (a) tests zod's converter, not what the SDK sends. (b) couples the test to an internal SDK module path. The in-memory client uses only public SDK exports. |
| Outer-schema rule | Narrow to `.transform()` / `.pipe()` / outer `z.preprocess`; keep `.refine()` banned for path exclusivity | (a) Keep the rule verbatim with a v3 rationale; (b) drop the rule entirely | (a) keeps a rationale that is now false, and the rule gets re-litigated. (b) loses the guard against `.transform()`, which still breaks `getObjectShape()` in v4. |
| Vitest advisories | In-range bump to the first patched 4.x | (a) Leave for later; (b) vitest 5 | (a) leaves `npm audit` red, which contradicts the request. (b) is an unrelated major with its own migration. |
| Deprecated-but-supported APIs (`.strict()`, `.passthrough()`, `.superRefine()`) | Keep (see Structural Improvements) | Migrate to `z.strictObject` / `z.looseObject` / `.check()` | 41 sites of cosmetic churn with no behaviour change, all fully supported throughout zod 4.x; keeping them out keeps the security diff reviewable. |

## Pattern Alignment

- **Follows** shared field constructors in `mcp-server/src/schema/common.ts` (`numericInput()` family). `uuidField()` sits beside them with its own docblock. It departs from that module's "tool/HTTP inputs only" note because UUID validation must be identical on storage and input. The docblock states this, and the module header is amended to scope the "inputs only" note to the coercing helpers.
- **Follows** the registry-derived tool set (`registerAllTools()` in `mcp-server/src/tools/registry.ts`) for the reworked schema-integrity guard.
- **Departs** from the mock-`McpServer` intercept pattern in `constraints-testing.md` for the advertised-schema assertions only. A real server over `InMemoryTransport` is needed to see the SDK's actual output. The mock pattern stays valid for tests that only read schema objects, and the doc is updated to say which to use when.
- **Follows** the `overrides`-free handling of direct dependencies: direct dependencies are raised in `dependencies` / `devDependencies`, and `overrides` stays reserved for transitive pins (`mcp-server/package.json`).
- **Follows** the one-WIP-entry changelog convention: bullets join the open `v2.14.0` entry in `mcp-server/changelog.md`.

## Structural Improvements

| Structure | Observation | Decision | Reason |
|-----------|-------------|----------|--------|
| 17 × `z.string().uuid()` in `src/` and `gui/` | No shared UUID constructor; the v4 strictness decision would be applied ad hoc | Promoted to step 3 | The decision needs one owner and one docblock; the next zod change touches one line. |
| `z.ZodIssueCode.custom` (5 sites: `src/schema/task.ts`, `src/error-codes/provider-validation.ts`, `src/error-codes/settings-schema.ts`) | Deprecated alias in v4 | Promoted to step 4 | These files are already edited in the same step, so the change is mechanical. |
| `z.ZodTypeAny` (`src/schema/common.ts`, `src/error-codes/settings-schema.ts`, `gui/api-tasks.ts`, tests) | Deprecated compat type alias | Promoted to steps 4, 6 and 7 | Same files, same step; this removes the dependency on `compat.d.ts`. |
| `ZodError#flatten()` (7 sites in `gui/api-error-codes.ts`, `gui/api-repos.ts`) | Deprecated method; `z.flattenError()` is the v4 form | Promoted to step 6 | Same files; the GUI is not type-checked, so a later removal would fail only at runtime. |
| Single-argument `z.record` in `src/schema/workflow-manifest-schema.ts` | Deprecated v3 form | Promoted to step 4 | Two-line change in the schema that gates server startup. |
| v3-specific `ZodEffects` comments in `src/schema/common.ts`, `src/error-codes/provider-validation.ts` | Rationale no longer true under v4 | Promoted to step 4 | Stale rationale invites wrong edits in the files this plan edits. |
| `tests/tools/schema-integrity.test.ts` | Asserts a v3 class and uses a v3-only transitive converter | Promoted to step 7 | The guard breaks outright under v4 and must be rebuilt anyway. |
| `constraints-testing.md` note on transitive `zod-to-json-schema` | Advises adding it as a devDependency | Promoted to step 9 | After step 7 no test imports it; the note is replaced, not acted on. |
| `.strict()` (22) / `.passthrough()` (12) / `.strip()` (1) / `.superRefine()` (7) | Deprecated in v4, supported in all 4.x | Rejected | 41 cosmetic edits across many files with no behaviour change, which would bury the security-relevant changes in the review diff. Best done in a dedicated clean-up when zod 5 removes them. |
| `tsconfig.json` excludes `gui/` and `tests/` from type checking | The zod migration in `gui/` cannot be type-checked by `npm run build` | Rejected (one-off check in steps 1 and 10 instead) | A scratch probe showed a large unknown baseline of diagnostics; making the GUI type-check clean is a separate project. |
| `tech-stack.md` vitest version (`^4.0.18`) already stale vs `package.json` | Drift | Promoted to step 9 | Same table row is edited for the bump. |

## Detailed Steps

1. **Capture the baselines (no dependencies; must run before any other step).** All artefacts go to `~/zod-v4-upgrade-baseline/`. That directory is outside every repository and is not touched by the run; the user deletes it after the run.
   - a. `tools-list.v3.json`: write a one-off script `~/zod-v4-upgrade-baseline/dump-tools-list.ts` (outside the repo). It must:
     - create a real `McpServer` from `@modelcontextprotocol/sdk/server/mcp.js`;
     - call `registerAllTools()` from `mcp-server/src/tools/registry.ts`;
     - connect a `Client` (`@modelcontextprotocol/sdk/client/index.js`) through `InMemoryTransport.createLinkedPair()` (`@modelcontextprotocol/sdk/inMemory.js`);
     - write `client.listTools()` as stable, key-sorted JSON.
     Import repo modules by absolute path so they resolve against `mcp-server/node_modules`, and run it with `npx tsx` from `mcp-server/`. The script is reused in step 10.
   - b. `typecheck.v3.txt`: a scratch tsconfig in the same directory. It extends `mcp-server/tsconfig.json` with `noEmit`, `rootDir` set to `mcp-server/`, `typeRoots` set to the absolute `mcp-server/node_modules/@types`, `types: ["node"]`, and `include` covering `mcp-server/src/**/*`, `mcp-server/gui/*.ts` and `mcp-server/tests/**/*.ts`. Save the sorted `npx tsc -p …` diagnostics.
   - c. `test-summary.v3.txt`: the `npm test` pass/fail summary from `mcp-server/`.
   - d. `audit.v3.txt`: the `npm audit` output.
2. **Bump the dependencies** in `mcp-server/package.json`:
   - `"zod": "^4.6.7"`;
   - `vitest` and `@vitest/coverage-v8` raised to the first patched 4.x version that `npm audit fix` resolves (≥ 4.1.12), with both floors set to that version;
   - `@modelcontextprotocol/sdk` unchanged.
   Run `npm install` to regenerate `mcp-server/package-lock.json`. Confirm `npm ls zod` shows a single deduped `4.6.x` under the SDK and `zod-to-json-schema`.
3. **Add the shared UUID field constructor (new).** In `mcp-server/src/schema/common.ts`, add `export function uuidField()` returning `z.guid()`. Its docblock states the rationale: v3-compatible hex shape, deliberately not RFC-strict, and valid for storage and input schemas alike. Amend the module header so the "tool/HTTP inputs only" note covers the coercing helpers only. Replace every `z.string().uuid()` with `uuidField()`, keeping chained `.optional()` / `.nullable()` / `.describe()`:
   - `src/tools/knowledge.ts` (L296, L328, L409)
   - `src/tools/tasks.ts` (L162, L242, L282)
   - `src/schema/task.ts` (L113)
   - `src/schema/knowledge.ts` (L45, L57)
   - `src/gui/model-registry.ts` (L36, L48, L49)
   - `gui/api-tasks.ts` (L86)
   - `gui/api-models.ts` (L148, L414, L415)
   - `gui/api-knowledge.ts` (L126)
4. **Migrate the v3-only APIs in `src/`:**
   - `src/schema/workflow-manifest-schema.ts` L55–L56: `z.record(z.string(), …)`.
   - `src/schema/task.ts` L29–L36: replace `errorMap: () => ({ message })` with `error: () => VALID_IDS_MESSAGE` / `VALID_FILTER_IDS_MESSAGE`. Replace L74 `z.ZodIssueCode.custom` with `'custom'`.
   - `src/error-codes/provider-validation.ts` L88, L103 and `src/error-codes/settings-schema.ts` L41, L53: `code: 'custom'`.
   - `src/error-codes/settings-schema.ts` L65–L66, L126–L127 and `src/schema/common.ts` L72: `z.ZodTypeAny` → `z.ZodType`.
   - Rewrite the `ZodEffects` rationale comments in `src/schema/common.ts` (L50–L57) and `src/error-codes/provider-validation.ts` (L82–L83) to the v4 facts: an outer `.transform()` yields a `pipe` without a shape, and an outer `.refine()` stays an object.
   - Audit every object-valued `.default(…)` against the v4 short-circuit (inner defaults are not applied). The known one, `src/error-codes/config-store.ts` L52, is a full literal and stays. Record the audit result in the pipeline summary.
   - `npm run build` and `npx tsc --noEmit` must pass.
5. **Re-key the GUI redaction set.** In `mcp-server/src/gui/errors.ts`, set `VALUE_ECHOING_ISSUE_CODES` to `'invalid_value'` and `'invalid_union'`. Update the `describeZodIssues()` docblock to name the v4 codes. Keep the `ZodIssue` type import, which v4 still exports.
6. **Migrate the GUI handlers** (not covered by `tsc`):
   - `gui/api-error-codes.ts` L192, L215, L294, L309 and `gui/api-repos.ts` L452, L548, L656: `parsed.error.flatten().fieldErrors` → `z.flattenError(parsed.error).fieldErrors`.
   - `gui/api-tasks.ts` L111: `parseBody<S extends z.ZodType>`.
   - Sweep `gui/*.ts` once more for the APIs listed in the research brief.
7. **Rebuild the schema-integrity guard** in `mcp-server/tests/tools/schema-integrity.test.ts`:
   - Remove the `zod-to-json-schema` import. In `beforeAll`, build the real server + `InMemoryTransport` + `Client` as in step 1a.
   - Assert that every tool returned by `listTools()` has an `inputSchema` with non-empty `properties`, except `ZERO_PARAMETER_TOOLS`.
   - Assert that the `listTools()` name set equals the names `registerAllTools()` returned.
   - Assert that `ledger_get_repository_context.max_projects` (`positiveIntInput()`) and the `confidence` property of `ledger_add_insight` (`confidenceInput()`) advertise `type: "integer"` / `"number"`.
   - Keep the mock-capture map only for the structural assertion: every captured outer schema has `_zod.def.type === 'object'`.
   - Replace the synthetic `.refine()` cases with an outer `.transform()` case, which must be flagged (`def.type === 'pipe'`), and an outer `.refine()` case documenting that it stays `'object'` under v4.
   - Fix the header comment. It cites `constraints.md §63` and a bug-report path that does not exist under `mcp-server/docs/agents/`. Cite the rule by heading in `constraints-code-style.md`.
8. **Update and add the remaining tests:**
   - `tests/gui/errors.test.ts` L67–L99: expect codes `invalid_value` (enum, literal) and `invalid_union` (discriminated union). Keep the assertion that the received value never appears in the message, including a secret-looking value.
   - `tests/schema/task.test.ts`: the existing L27 assertion must pass with `error`. Add a matching assertion for `TaskColorFilterInput`'s `VALID_FILTER_IDS_MESSAGE`.
   - New `uuidField()` cases in the existing `tests/schema/common.test.ts`:
     - accepts `crypto.randomUUID()` output, `00000000-0000-0000-0000-000000000001` and upper-case hex;
     - rejects a missing hyphen, wrong group lengths, non-hex characters, `''` and `null`.
   - `tests/utils/workflow-manifest.test.ts`: the real `shared/workflow-manifest.json` still parses.
   - Update any test still importing `z.ZodTypeAny`.
   - `npm test` must pass with a total test count of at least the baseline plus the new tests.
9. **Update the documentation** (see Documentation Updates), including the `mcp-server/changelog.md` bullets in the open `v2.14.0` WIP entry. Then run `node scripts/check-version-sync.js` from the workspace root.
10. **Verify against the baselines** (depends on step 1).
    - a. Re-run `dump-tools-list.ts` → `tools-list.v4.json` and diff it against `tools-list.v3.json`. Pass condition, for every tool:
      - the tool name set is identical;
      - the property key sets, `required` arrays, `enum` values, `description` strings and `type` values are identical.
      Differences are allowed only in converter metadata: `$schema` URI, `additionalProperties`, the `maximum` / `minimum` safe-integer bounds zod 4 emits for `.int()`, and `default` placement. Write the categorised diff summary to `~/zod-v4-upgrade-baseline/tools-list.diff.md` and quote it in the pipeline summary.
    - b. Re-run the step 1b type check → `typecheck.v4.txt`. No new diagnostic may name a zod type or API.
    - c. `npm run build`, `npx tsc --noEmit`, `npm test` in `mcp-server/`.
    - d. `npm audit` in `mcp-server/` must report no advisory for `zod`, `vitest`, `@vitest/mocker` or `@vitest/coverage-v8`. Any other remaining advisory is listed in the summary.
    - e. GUI smoke test. Start `npx tsx gui/server.ts --port 3460 --ledger-dir <temp dir>`, never 3420, and never the live storage. Exercise with `curl`:
      - create a task with an invalid colour → `400` whose message contains the colour list;
      - error-code settings `PUT` with an invalid body → `400` whose message names the field path and not the value;
      - an invalid task id → `400 Invalid task id.`
      Stop the server afterwards.

## Dependencies

- Step 1 has no dependencies and runs first. It must complete before step 2 changes `node_modules`.
- Step 2 depends on step 1.
- Steps 3, 4, 5 and 6 depend on step 2. Step 3 must land before steps 6 and 8, because the GUI files and tests use `uuidField()`.
- Step 7 depends on step 2 (it reuses the step 1a harness design).
- Step 8 depends on steps 3, 4 and 5.
- Step 9 depends on steps 3–8, so the documentation describes the final state.
- Step 10 depends on step 1 (baselines) and steps 2–9.

## Required Components

- `mcp-server/package.json`, `mcp-server/package-lock.json`
- `mcp-server/src/schema/common.ts` (new `uuidField()`), `src/schema/task.ts`, `src/schema/knowledge.ts`, `src/schema/workflow-manifest-schema.ts`
- `mcp-server/src/tools/knowledge.ts`, `src/tools/tasks.ts`
- `mcp-server/src/error-codes/provider-validation.ts`, `src/error-codes/settings-schema.ts`, `src/error-codes/config-store.ts` (audit only)
- `mcp-server/src/gui/errors.ts`, `src/gui/model-registry.ts`
- `mcp-server/gui/api-error-codes.ts`, `gui/api-repos.ts`, `gui/api-tasks.ts`, `gui/api-models.ts`, `gui/api-knowledge.ts`
- `mcp-server/tests/tools/schema-integrity.test.ts`, `tests/gui/errors.test.ts`, `tests/schema/task.test.ts`, new UUID-helper test
- SDK public modules: `@modelcontextprotocol/sdk/server/mcp.js`, `…/client/index.js`, `…/inMemory.js`
- Out-of-repo scratch: `~/zod-v4-upgrade-baseline/` (baseline artefacts and the dump script)

## Assumptions

- `@modelcontextprotocol/sdk@1.32.x` remains the installed version. Its declared `zod: ^3.25 || ^4.0` support covers 4.6.7.
- The text of argument-validation errors that the SDK returns to agents changes wording under zod 4, for example `Invalid input: expected number, received string`. No agent, persona or orchestrator logic parses that text, so the wording change is accepted.
- The first patched vitest 4.x is a drop-in replacement for `^4.1.11`.
- The work runs in the DEV workspace, on a branch the user creates before the run. Builds, installs and test runs in DEV do not touch the live server in STABLE.
- The DEV checkout's `mcp-server/node_modules/` is installed and matches its current `package-lock.json` (zod 3.25.x) before step 1, so the baselines record the pre-upgrade state.

## Constraints

- No git write operations. Commits go through the Git Committer or the user.
- No release: the `v2.14.0` changelog entry stays WIP.
- All commands run in the DEV checkout, never in STABLE.
- GUI runs use port 3460 and a temporary `--ledger-dir`, so they do not shadow the live GUI on 3420. Tests use temporary stores, never `mcp-server/storage/ledger/` or `~/.ai-insights/`, which the live server shares across workspaces.
- Never run `node scripts/cli.js install-mcp` or `node scripts/sync-personas.js` from DEV: both would repoint or overwrite what the live workflow uses.
- Never edit `dist/` by hand.

## Out of Scope

- Migrating `.strict()`, `.passthrough()`, `.strip()` and `.superRefine()` to their zod 4 replacements (see Structural Improvements).
- Upgrading `@modelcontextprotocol/sdk` (not needed) or vitest to 5.x.
- Making `gui/` and `tests/` part of the permanent `tsc` type check.
- Tightening UUID validation to RFC-strict.
- Advisories in other workspace packages (`personas/`, root, `tools/browser/`).

## Human Actions

| # | Action | When | Why an agent cannot do it |
|---|--------|------|---------------------------|
| 1 | Create the feature branch in the DEV workspace and check it out | Before the run | Agents perform no git write operations in this workspace. |
| 2 | Merge the branch, then in STABLE run `npm install` and `npm run build` in `mcp-server/` and restart running Ledger MCP sessions and the live GUI (port 3420) | After the run | Merging is a git write, and restarting the live server interrupts the user's own workflow, so only the user can choose when. |
| 3 | Release `mcp-server` v2.14.0 (finalise the WIP changelog entry, root changelog, tag) | After the run | Releases are owned by the user. |
| 4 | Delete `~/zod-v4-upgrade-baseline/` once the run's results are accepted | After the run | It holds the evidence the user reviews, so deleting it is the user's call. |

## Acceptance Criteria

- AC-01: `mcp-server/package.json` declares `zod` `^4.6.7` (or later 4.x), and `npm ls zod` resolves to a single deduped 4.x install.
- AC-02: `npm audit` in `mcp-server/` reports no advisory for `zod`, `vitest`, `@vitest/mocker` or `@vitest/coverage-v8`.
- AC-03: No `mcp-server/src/`, `gui/` or `tests/` file uses `errorMap`, `z.ZodIssueCode`, `z.ZodTypeAny`, single-argument `z.record`, `ZodError#flatten()`, `z.string().uuid()` or an import of `zod-to-json-schema`.
- AC-04: `uuidField()` exists in `mcp-server/src/schema/common.ts`, is used at every former `z.string().uuid()` site, and accepts every 8-4-4-4-12 hex UUID that zod 3 accepted.
- AC-05: Invalid task colours and colour filters are rejected with `VALID_IDS_MESSAGE` / `VALID_FILTER_IDS_MESSAGE`.
- AC-06: `describeZodIssues()` replaces the message of `invalid_value` and `invalid_union` issues with the fixed value-free message, and no received value appears in a GUI `400` message.
- AC-07: The `tools/list` payload after the upgrade matches the step-1 baseline in tool names, property keys, `required`, `enum`, `description` and `type` for every tool. Only converter-metadata differences remain, and they are recorded in `tools-list.diff.md`.
- AC-08: `tests/tools/schema-integrity.test.ts` asserts on a real `listTools()` response, flags an outer `.transform()` schema, and no longer depends on `zod-to-json-schema`.
- AC-09: `npm run build`, `npx tsc --noEmit` and `npm test` pass in `mcp-server/`, and the step-1b type check shows no new zod-related diagnostic.
- AC-10: The GUI smoke checks in step 10e return the expected `400` responses on port 3460 against a temporary ledger directory.
- AC-11: The manifest documents and `mcp-server/changelog.md` listed under Documentation Updates describe the zod 4 state, and `node scripts/check-version-sync.js` passes.

## Testing Strategy

The risk is not missing compile errors but behaviour that zod 4 changes silently. Testing therefore has three layers:

- **Baseline diffs** of the externally visible contract: the `tools/list` payload and the type diagnostics.
- **Targeted unit tests** for each silent change: the `errorMap` messages, the issue-code redaction and UUID acceptance.
- **The full existing suite**, including about 110 UUID fixtures that act as a regression net for `uuidField()`.

The GUI, which `tsc` does not cover, gets a one-off type check plus a curl smoke test on the dev port.

## Test Plan

- `mcp-server/tests/tools/schema-integrity.test.ts` — the real `listTools()` advertises non-empty `properties` for every non-zero-parameter tool, its name set equals the registry's, the numeric helper fields advertise numeric `type`, and every outer schema has `def.type === 'object'`; synthetic outer `.transform()` is flagged — AC-07, AC-08
- `mcp-server/tests/gui/errors.test.ts` — enum and literal mismatches produce `invalid_value`, a discriminated-union mismatch produces `invalid_union`, all three render the fixed message, and a secret-looking received value never appears — AC-06
- `mcp-server/tests/schema/task.test.ts` — the invalid-colour message contains the palette list (existing L27), and the invalid filter entry yields `VALID_FILTER_IDS_MESSAGE` (new) — AC-05
- New `uuidField()` tests in `mcp-server/tests/schema/common.test.ts` — accepts random, zero-pattern and upper-case UUIDs; rejects malformed shapes, `''` and `null` — AC-04
- Existing workflow-manifest tests (`mcp-server/tests/utils/workflow-manifest.test.ts`) — the real manifest parses with two-argument `z.record`, and malformed input still throws `ZodError` — AC-03, AC-09
- Existing suites with UUID fixtures (`tests/tools/tasks.test.ts`, knowledge, model-registry, GUI task/model routes) — pass unchanged — AC-04, AC-09
- Step 10a `tools-list` diff — the contract is unchanged apart from converter metadata — AC-07
- Step 10b type-check diff — no new zod-related diagnostics in `src/`, `gui/` or `tests/` — AC-03, AC-09
- Step 10d `npm audit` — the advisories are cleared — AC-01, AC-02
- Step 10e GUI curl smoke test on port 3460 — expected `400` messages, with no echoed values — AC-05, AC-06, AC-10
- Repository grep in the step 10 summary for the AC-03 patterns — zero hits — AC-03
- `node scripts/check-version-sync.js` — the changelog and package version agree — AC-11

## Documentation Updates

- `mcp-server/docs/agents/project-manifest/tech-stack.md`:
  - `zod` row → `^4.6.7`;
  - `vitest` / `@vitest/coverage-v8` rows → the new floor, which also fixes the stale `^4.0.18`;
  - the `@modelcontextprotocol/sdk` row notes zod 4 compatibility;
  - a line under the schemas-first section notes that UUID fields use `uuidField()` (`z.guid()`).
- `mcp-server/docs/agents/project-manifest/constraints-code-style.md`:
  - rewrite *Do Not Use `.refine()`, `.transform()`, or `.superRefine()` on Outer Tool Schemas* to the v4 facts, narrowed to `.transform()` / `.pipe()` / outer `z.preprocess`, and retitle it accordingly (anchor links at L22 and L278 updated);
  - outer `.refine()` stays prohibited for path exclusivity via the existing `project_path`/`cwd_path` rule (L200);
  - update the regression-guard paragraph (L256) to describe the `listTools()`-based test;
  - remove the `ZodEffects` wording at L278;
  - add a short rule that UUID fields use `uuidField()`.
- `mcp-server/docs/agents/project-manifest/constraints-testing.md` (L175–L218):
  - state when to use the mock-capture pattern (schema-object inspection) and when to use `InMemoryTransport` + `Client` (advertised schemas);
  - update the code sample to `z.ZodType`;
  - replace the `zod-to-json-schema` note.
- `mcp-server/docs/agents/project-manifest/constraints.md`: a validation note that zod 4 is the baseline and that `uuidField()` keeps v3 UUID leniency on purpose (per the *Change schema/validation* row of `mcp-server/AGENTS.md`).
- `mcp-server/docs/agents/project-manifest/api-surface.md`: add `uuidField()` beside the `numericInput()` family, update the `numericInput<T extends z.ZodType>` signature, and update the `describeZodIssues` (L5839) description to the v4 issue codes.
- `mcp-server/gui/docs/agents/project-manifest/constraints.md` L193: name the redacted codes (`invalid_value`, `invalid_union`) instead of "the three Zod issue codes".
- `mcp-server/changelog.md`, in the open `v2.14.0` WIP entry (house style, ≤ 100-character lines):
  - `Security: Upgraded zod to v4 to fix GHSA-mrhx-c7xc-m3w5 (memory exhaustion).`
  - `Security: Raised vitest to a patched 4.x for the @vitest/mocker advisories.`
  - `Tools: UUID fields share one validator that keeps the lenient v3 format.`
  - `Tests: Schema-integrity guard now checks the real tools/list response.`
  - `Docs: Outer-schema rule and testing guidance updated for zod 4.`

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| **The advertised tool schemas change under the v4 converter and break agents or the headless orchestrator** | Step 1a baseline plus the step 10a field-level diff (AC-07); the reworked guard pins `properties`, names and numeric types permanently. |
| **zod 4 silently ignores v3 options (such as `errorMap`) at sites the grep missed** | One sweep pass over `src/`, `gui/` and `tests/` for the brief's pattern list (step 6 sweep, AC-03 grep); dedicated message tests (AC-05). |
| **Secret values leak into GUI error messages through renamed issue codes** | Step 5 re-keying, plus tests asserting the value is absent (AC-06) and the curl smoke test (AC-10). |
| **RFC-strict UUIDs reject live data** | `uuidField()` returns `z.guid()`; the existing fixtures act as a regression net (AC-04). |
| **GUI code breaks at runtime because `tsc` does not check it** | One-off type check before and after (steps 1b, 10b) plus the curl smoke test (step 10e). |
| **Object-level `.default()` semantics change (no inner defaults)** | Step 4 audit of every object-valued default, with the result recorded. |
| **The DEV run interferes with the live server in STABLE** | All work runs in the DEV checkout; GUI checks use port 3460 and a temporary ledger; tests use temporary stores; `install-mcp` and `sync-personas` are not run. STABLE picks up zod 4 only through the `After the run` merge and rebuild. |
| **STABLE's `node_modules/` stays on zod 3 after the merge and the server runs a mismatched install** | The `After the run` human action pairs the merge with `npm install` and `npm run build` in STABLE's `mcp-server/` before any restart. |
| **`npm install` pulls other in-range updates that change behaviour** | Change only the three named constraints, review the lockfile diff for unexpected major moves, and compare `test-summary` against the baseline. |

## Recommended Workflow
- **Workflow:** ledger
- **Rationale:** The change stays in one module but cuts across tool schemas, storage validation, the GUI and the test guard. It includes a security-relevant redaction change and a contract diff, so formal QA, security-audit and code-review stages are worth their cost.
