# Plan

## Plan Audit Cycles
- Audits: 1 (Sonnet 5.5 ×1) — Plan Auditor v1.15.0
- Architectural Reviews: 1 (Sonnet 5.5 ×1) — Plan Architect Reviewer v2.7.0

## Prior Project Context

- **Origin.** This rework addresses the actionable follow-ups in the synthesis of `2026-12-02-zod-v4-upgrade` (Deferred & Follow-Up Items, Next Steps item 2). That plan moved the Ledger MCP server to zod ^4.6.7 and vitest ^4.1.12; 7/7 work packages passed, and eight low and medium items were left open.
- **Strategic fit.** The repository's short-term goal is low-friction use by developers, and its secondary long-term goal is reliability. Closing the remaining `@vitest/mocker` advisory at the workspace root and adding tests where `gui/` has no type checking serve both.
- **Reused lessons.** Two of the synthesis's strategic recommendations shape this plan. "Own security guarantees in the codebase": the new helper routes every `flattenError` site through `describeZodIssues()`. "Pin explicitly when tooling jumps majors": the workspace root takes the explicit `^4.1.12` floor instead of relying on `npm audit fix`. Insight `ad72347a-7989-4da7-b9c3-76037830fd3f` (silent zod 4 changes need dedicated tests; centralise `z.guid()`) backs the added `uuidField()` and union tests.

## Summary

This plan resolves the eight deferred items from the synthesis of `2026-12-02-zod-v4-upgrade`. The most valuable item turns out to be more than a documentation fix. The workspace root still pins `vitest ^4.0.18`, and `npm audit` there reports the same two `@vitest/mocker` advisories that the original plan closed in `mcp-server/`, so the root moves to the `^4.1.12` floor. The seven repeated `describeZodIssues` + `z.flattenError` constructions in the GUI become one shared helper in `src/gui/errors.ts`. That helper also takes over the `validationError()` one-liner, currently copied into six handler files. Handler tests then assert the 400 `details` shape on every `flattenError` path. The remaining items close small test gaps (`uuidField().nullable()`, `z.record` of UUIDs, plain-union and missing-discriminator redaction), fix a TS2532 in `tests/schema/task.test.ts`, and reword two stale comments in `src/schema/common.ts`. The synthesis's out-of-scope items stay out of scope and are listed under Deferred Items.

## Architectural Context

- **Shared GUI errors.** `mcp-server/src/gui/errors.ts` is the single source for `ApiError` and `describeZodIssues()`. Its header fixes the contract: `ApiError.details` is server-side only, `gui/server.ts`'s `sendError()` never serializes it, and the wire body is `{ error: { code, message } }`. `describeZodIssues()` renders the first issue as `path: message`. For the value-echoing codes `invalid_value` and `invalid_union` it substitutes a fixed message, so the `message` never echoes a received value.
- **GUI handlers.** `mcp-server/gui/api-*.ts` are plain async handler functions, called by `gui/server.ts` and tested directly in `mcp-server/tests/gui/`. Six of them each define a private `validationError(message, details?)` that throws `ApiError('VALIDATION_ERROR', …)`. `gui/api-error-codes.ts` (four sites) and `gui/api-repos.ts` (three sites) also pass `z.flattenError(error).fieldErrors` as `details`. `gui/` and `tests/` are outside `tsc`'s `include`, so only tests catch regressions there.
- **UUID fields.** `mcp-server/src/schema/common.ts` exports `uuidField()` (returns `z.guid()`), covered by `tests/schema/common.test.ts`.
- **Workspace root.** The root `package.json` holds `vitest` only for the `scripts/tests/` suite. `personas/docs/agents/project-manifest/tech-stack.md` documents that dependency.
- **Changelogs.** Hub-and-spoke: `mcp-server/changelog.md` (v2.14.0 WIP) for server changes, the root `changelog.md` (v2.17.0 WIP) for workspace-wide highlights and root tooling.

## Approach / Architecture

1. **Patch the workspace root first.** Raise the root `vitest` floor to `^4.1.12` with an explicit install, refresh `package-lock.json`, and confirm a clean root `npm audit` and a green `scripts/tests/` suite.
2. **Own GUI validation errors in one place.** `src/gui/errors.ts` gains two exports:
   - `validationError(message: string, details?: unknown): never` is the existing one-liner, moved out of the six handler files unchanged.
   - `zodValidationError(prefix: string, error: ZodError, options?: DescribeZodIssuesOptions): never` throws `ApiError('VALIDATION_ERROR', \`${prefix}: ${describeZodIssues(error.issues, options)}\`, z.flattenError(error).fieldErrors)`.

   The seven `flattenError` sites call `zodValidationError`, and the six local copies of `validationError` become imports.
3. **Prove the shape with tests.** Unit tests for the helper, plus handler tests asserting `details` is a `fieldErrors` record (string keys, string-array values) and that the `message` names the field without echoing a planted secret. These cover all seven call sites.
4. **Close the small gaps.** These are test cases and comment edits with no behaviour change.

## Rationale

- **The helper sits in `src/gui/errors.ts`** because that module already owns the redaction guarantee and is the only GUI error file under `tsc`. A helper there is type-checked, while one in `gui/` would not be.
- **`zodValidationError` always describes the issues.** `api-repos.ts` currently sends a fixed `'Invalid request body.'`, which tells the user nothing. Routing it through `describeZodIssues()` makes all seven sites consistent and keeps the value-free guarantee in code. The repos wire message changes from `Invalid request body.` to `Invalid request body: <path>: <message>`. That is a user-visible improvement, recorded in the changelog. No test or client code matches the old exact text (verified by grep).
- **`validationError` moves too.** The helper module is the natural owner, and the copies are verbatim. Leaving six copies beside a shared sibling would make the shared module only partly authoritative. The move is mechanical and does not change behaviour.
- **Optional chaining instead of a non-null assertion for TS2532.** The synthesis suggested `!`. `tests/gui/errors.test.ts` already uses `issues[0]?.…`, and with `?.` a missing issue fails as an assertion mismatch instead of a `TypeError`.

## Considered Alternatives

| Decision | Chosen Shape | Alternatives Considered | Trade-Off Summary |
|----------|--------------|-------------------------|-------------------|
| Helper location | `src/gui/errors.ts` export | A new `gui/validation.ts`; a helper private to each of the two files | `src/gui/errors.ts` is type-checked and already owns redaction. A `gui/` file would not be checked, and per-file helpers keep the duplication. |
| Helper signature | `zodValidationError(prefix, error, options?)`, which throws | A function that returns `{ message, details }` for the caller to throw; returning an `ApiError` for `throw` at the call site | Throwing with `never` keeps TypeScript's narrowing of `parsed.data` after the guard, as the current `validationError` calls do. A returned value would need a `throw` at all seven sites. |
| Helper `details` shape | Fixed to `z.flattenError(error).fieldErrors`, documented as part of the contract | An optional `details` override or mode argument, so the raw-`issues` sites in `api.ts` and `api-knowledge.ts` could adopt the helper unchanged | All seven sites in scope already pass `fieldErrors`, so an override has no consumer in this plan and would be speculative. Documenting the shape in the docblock (step 2) keeps the follow-up decision explicit: Deferred Items #6 either accepts the `details` change or adds the override then. |
| Repos message | Described via `describeZodIssues` | Keep `'Invalid request body.'` by letting the helper take a full message | A prefix-only signature forces consistency. The fixed message gave users no field name, and nothing depends on its exact text. |
| Root vitest fix | Explicit `^4.1.12` floor | `npm audit fix` alone; only correcting the documentation | `audit fix` did not move vitest in `mcp-server/` before. Correcting only the docs would leave a known advisory open. |
| TS2532 fix | `issues[0]?.message` | `issues[0]!.message` | `?.` matches `tests/gui/errors.test.ts` and fails as a clean assertion. |

## Pattern Alignment

- **Follows** the shared GUI error module pattern of `mcp-server/src/gui/errors.ts`: one source for `ApiError` and redaction, imported by every `gui/api-*.ts`.
- **Follows** direct handler testing with `rejects.toMatchObject` on the `ApiError` (`mcp-server/tests/gui/api-repos.test.ts`, `mcp-server/tests/gui/api-error-codes.test.ts` `expectApiError`).
- **Follows** the optional-chaining issue access in `mcp-server/tests/gui/errors.test.ts`.
- **Follows** the explicit-floor dependency pinning from `mcp-server/package.json` (`vitest ^4.1.12`).
- **Follows** the hub-and-spoke changelog convention (`docs/agents/project-manifest/constraints.md` → Changelog Convention).
- No departures.

## Structural Improvements

| Structure | Observation | Decision | Reason |
|-----------|-------------|----------|--------|
| `mcp-server/gui/api-error-codes.ts`, `mcp-server/gui/api-repos.ts` — seven `z.flattenError` sites | The same describe + flatten construction is repeated, and repos skips `describeZodIssues` | Promoted to steps 2–3 | This is the synthesis's deferred Reviewer item. One owner keeps the value-free guarantee in code. |
| `validationError()` copied in six `gui/api-*.ts` files | Verbatim duplicate one-liner | Promoted to steps 2 and 4 | The shared helper module is being extended anyway. The move is mechanical and does not change behaviour. |
| `mcp-server/gui/api-stores.ts` (L384, L443, L524, L659) and `mcp-server/gui/api-models.ts` (L178, L330, L438) put raw zod issue messages into the wire `message` | They bypass `describeZodIssues()` | Rejected (Deferred Items #6) | Changing them alters user-facing messages on two more APIs, which is a security-adjacent behaviour change outside the synthesis's items. Zod 4's default messages do not echo received values, so no leak is known today. It deserves its own small plan. |
| `mcp-server/gui/api.ts` L1067/L1111/L1202 and `mcp-server/gui/api-knowledge.ts` L294/L461 pass raw `issues` as `details` | `details` shape differs from the `fieldErrors` sites | Rejected | `details` never reaches the wire, so this is harmless. Changing it alters a server-side contract that tests and logs may read, without a consumer asking for it. It is folded into Deferred Items #6 for the consistency plan. |
| `mcp-server/gui/docs/agents/project-manifest/constraints.md` L193 | Describes `ApiError.details` as "the raw Zod issues", which is already wrong for the seven `fieldErrors` sites this plan touches | Promoted to step 8 (Documentation Updates) | The plan makes the `fieldErrors` shape a documented helper contract; leaving the constraint claiming raw issues would contradict it. |
| `mcp-server/tests/gui/errors.test.ts` header | Still says "three value-echoing issue codes"; there are two | Promoted to step 7 | One-line comment fix in a file this plan already edits. |
| Root `package.json` `vitest ^4.0.18` | Leaves `@vitest/mocker` advisories open at the root | Promoted to step 1 | The synthesis listed it as doc drift, but it is a live advisory. |

## Detailed Steps

1. **Raise the workspace-root vitest floor.** In the workspace root (`ai-insights/`), run `npm install --save-dev vitest@^4.1.12` so `package.json` reads `"vitest": "^4.1.12"` and `package-lock.json` is refreshed. Confirm `npm ls vitest` shows ≥ 4.1.12, `npm audit` reports 0 vulnerabilities, and `npm test` (the `scripts/tests/` suite) passes. Record each result in the run notes.
2. **Add the shared validation helpers (new exports).** In `mcp-server/src/gui/errors.ts`:
   - change the zod import to `import { z, type ZodError, type ZodIssue } from 'zod';`
   - add `export function validationError(message: string, details?: unknown): never`, which throws `new ApiError('VALIDATION_ERROR', message, details)`
   - add `export function zodValidationError(prefix: string, error: ZodError, options?: DescribeZodIssuesOptions): never`, which throws `new ApiError('VALIDATION_ERROR', \`${prefix}: ${describeZodIssues(error.issues, options)}\`, z.flattenError(error).fieldErrors)`
   - give each function a docblock stating that `details` is server-side only and that the message is value-free via `describeZodIssues()`
   - in `zodValidationError`'s docblock, state that the `details` shape (`z.flattenError(error).fieldErrors`, a record of field name to string array) is part of the helper's contract, and that a handler passing another `details` shape (raw `issues`, or none) adopts the helper only as a deliberate contract change, not as a drop-in swap
   - extend the file header to name both helpers.
3. **Adopt `zodValidationError` at the seven `flattenError` sites.**
   - `mcp-server/gui/api-error-codes.ts`: L192 and L294 become `zodValidationError('Invalid request body', parsed.error)`; L215 and L309 become `zodValidationError('Invalid provider settings', schemaResult.error)`.
   - `mcp-server/gui/api-repos.ts`: L449–L455, L548 and L656 become `zodValidationError('Invalid request body', parsed.error)`.
   - In both files, delete the local `validationError` and import `validationError` and `zodValidationError` from `../src/gui/errors.js`, together with the existing imports.
   - Drop `describeZodIssues` from `api-error-codes.ts`'s import if nothing else uses it there.
   - Keep `import { z } from 'zod'` only where the file still builds schemas with it (both do today; verify after the edit).
4. **Replace the remaining local `validationError` copies.** In `mcp-server/gui/api-stores.ts` (L84), `mcp-server/gui/api-models.ts` (L72), `mcp-server/gui/api.ts` (L122) and `mcp-server/gui/api-knowledge.ts` (L99), delete the private function and import `validationError` from `../src/gui/errors.js`. Call sites are unchanged. Afterwards, `grep -rn "function validationError" mcp-server/gui` must return nothing.
5. **Reword the UUID docblock (synthesis item, WP-007).** In `mcp-server/src/schema/common.ts` L111–L113, describe zod 3's UUID check without the literal token `z.string().uuid()`, for example "the same lenient shape zod 3's string UUID check accepted". The meaning stays the same. Afterwards, `grep -rn 'z\.string()\.uuid()' mcp-server/src mcp-server/gui mcp-server/tests` returns zero hits.
6. **Align the outer-schema rule citation (synthesis item, WP-004).** In `mcp-server/src/schema/common.ts` L50–L52, replace the cited heading with the actual one from `constraints-code-style.md` L221: *Do Not Use `.transform()`, `.pipe()`, or Outer `z.preprocess()` on Outer Tool Schemas*. Keep the rest of the paragraph.
7. **Close the test gaps** (each item names its synthesis source):
   - a. `mcp-server/tests/schema/task.test.ts` L27 and L33: `r.error.issues[0].message` becomes `r.error.issues[0]?.message` (WP-007).
   - b. `mcp-server/tests/schema/common.test.ts`, `uuidField()` suite: `uuidField().nullable()` accepts `null` and a valid GUID and rejects `'bad'`. `z.record(z.string(), uuidField())` accepts a record of valid GUIDs and rejects a record with an invalid value, with code `invalid_format` at the value's key path (WP-003).
   - c. `mcp-server/tests/gui/errors.test.ts` (WP-005):
     - a plain `z.union([z.string(), z.number()])` mismatch with a secret-bearing object yields code `invalid_union`, and `describeZodIssues` neither contains the secret nor the default message
     - a `z.discriminatedUnion` input with the discriminator missing yields code `invalid_union` at path `type`, and the rendered message equals `type: received value does not match the allowed values.`
     - fix the header's "three value-echoing issue codes" to "two".
   - d. `mcp-server/tests/gui/errors.test.ts`, new `describe('validationError() / zodValidationError()')`:
     - `validationError` throws an `ApiError` with code `VALIDATION_ERROR` and passes `details` through
     - `zodValidationError` throws an `ApiError` with code `VALIDATION_ERROR`, a message starting `<prefix>: <path>:`, `details` deep-equal to `z.flattenError(error).fieldErrors`, and a message without the planted secret
     - `options.rootLabel` is honoured.
   - e. `mcp-server/tests/gui/api-error-codes.test.ts` (WP-006, medium):
     - `handleUpdateErrorCodeConfig` with an invalid body field (e.g. `temporary_prefix: 'abc'`) rejects with `details` that has key `temporary_prefix` mapping to a non-empty string array, and a message starting `Invalid request body: temporary_prefix:`
     - with invalid provider settings, `details` is keyed by the failing setting, the message starts `Invalid provider settings:`, and no secret appears in the message
     - `handleTestErrorCodeProvider`: the same two assertions.
   - f. `mcp-server/tests/gui/api-repos.test.ts` (WP-006): `handleCreateRepo` with an invalid `id` and `handleUpdateRepo` with `label: ''` reject with `details` keyed by the failing field and a message starting `Invalid request body: <field>:`.
   - g. `mcp-server/tests/gui/api-repos-store.test.ts` (WP-006): `handleMoveRepo` in multi-store mode with a malformed body (e.g. missing `target_store_id`) rejects with `details` keyed `target_store_id` and a message starting `Invalid request body: target_store_id:`.
8. **Update documentation and changelogs** as listed under Documentation Updates.
9. **Verify.** In `mcp-server/`, run `npm run build` (clean), `npm test` (all pass; count ≥ 5153 plus the new tests) and `npm audit` (0). At the workspace root, run `npm test` and `npm audit` (0). Run the step 4 and step 5 greps. Run a scratch strict typecheck: a tsconfig in the session scratchpad that extends `mcp-server/tsconfig.json` with `noEmit`, `rootDir` set to `mcp-server/`, `typeRoots` set to `mcp-server/node_modules/@types`, `types: ["node"]`, `exclude: []`, and `files` listing every test file touched in step 7. Its output must contain no diagnostic on a line this plan added or changed, and no TS2532 in `tests/schema/task.test.ts`. Remove the scratch tsconfig afterwards.

## Dependencies

- Step 1 is independent of all other steps.
- Step 3 and step 4 depend on step 2.
- Step 7d depends on step 2; steps 7e–7g depend on step 3.
- Steps 5, 6, 7a–7c are independent.
- Step 8 depends on steps 1–7; step 9 depends on all.

## Required Components

- `mcp-server/src/gui/errors.ts` (modified: new exports `validationError`, `zodValidationError`)
- `mcp-server/gui/api-error-codes.ts`, `mcp-server/gui/api-repos.ts`, `mcp-server/gui/api-stores.ts`, `mcp-server/gui/api-models.ts`, `mcp-server/gui/api.ts`, `mcp-server/gui/api-knowledge.ts` (modified)
- `mcp-server/src/schema/common.ts` (comment-only)
- `mcp-server/tests/schema/task.test.ts`, `mcp-server/tests/schema/common.test.ts`, `mcp-server/tests/gui/errors.test.ts`, `mcp-server/tests/gui/api-error-codes.test.ts`, `mcp-server/tests/gui/api-repos.test.ts`, `mcp-server/tests/gui/api-repos-store.test.ts` (modified)
- `package.json`, `package-lock.json` at the workspace root (modified)
- Documentation files listed under Documentation Updates

## Assumptions

- No GUI client code or test depends on the exact text `Invalid request body.` from the repos handlers. Grep over `mcp-server/tests` and `mcp-server/gui/public` found none.
- `vitest@4.1.12` or later within `^4` runs the root `scripts/tests/` suite unchanged, as it does the `mcp-server/` suite.
- The plan changes one repository (`ai-insights`), so no symlink switch is needed.

## Constraints

- `ApiError.details` stays server-side only. The helper must not move field data into `message` except through `describeZodIssues()`.
- No change to any MCP tool schema or `tools/list` output.
- `gui/` and `tests/` are not type-checked by the build, so step 9's scratch typecheck and the test suite are the only gates for them.
- No git write operations; the user or the Git Committer commits.

## Out of Scope

- Migrating `.strict()`, `.passthrough()`, `.strip()`, `.superRefine()` to their v4 forms (rejected in the original plan).
- Bringing `gui/` and `tests/` under the permanent `tsc` type check.
- vitest 5 migration.
- Making `api-stores.ts`, `api-models.ts`, `api.ts` and `api-knowledge.ts` report zod failures through `zodValidationError`/`describeZodIssues` (Deferred Items #6).
- Releasing, tagging or publishing v2.14.0 / v2.17.0.

## Human Actions

| # | Action | When | Why an agent cannot do it |
|---|--------|------|---------------------------|
| 1 | Add the Deferred Items below as ledger tasks via the Ledger Task Curator | After the run | Task creation follows the user's triage of what to keep; the planner records, the user decides |
| 2 | Tag and publish the pending releases (root v2.17.0, MCP server v2.14.0) | After the run | Releases are the user's decision and need publishing credentials |
| 3 | Delete `~/zod-v4-upgrade-baseline/` (carried over from the original plan) | After the run | It lives outside the repository, in the user's home directory |

## Acceptance Criteria

- AC-01: The workspace-root `package.json` declares `vitest ^4.1.12`, the root lockfile resolves vitest ≥ 4.1.12, and `npm audit` at the workspace root reports 0 vulnerabilities.
- AC-02: `mcp-server/src/gui/errors.ts` exports `validationError(message, details?)` and `zodValidationError(prefix, error, options?)`. The latter throws `ApiError('VALIDATION_ERROR')` with a `describeZodIssues`-built message and `z.flattenError(error).fieldErrors` as `details`.
- AC-03: All seven former `z.flattenError` call sites in `gui/api-error-codes.ts` and `gui/api-repos.ts` call `zodValidationError`, and no other file in `mcp-server/gui/` calls `z.flattenError`.
- AC-04: No file in `mcp-server/gui/` defines its own `validationError` function; all six import it from `src/gui/errors.ts`.
- AC-05: Every `zodValidationError` path in `api-error-codes.ts` and `api-repos.ts` is covered by a handler test asserting the `fieldErrors`-shaped `details` and a field-naming message.
- AC-06: `grep -rn 'z\.string()\.uuid()'` over `mcp-server/src`, `mcp-server/gui`, `mcp-server/tests` returns zero hits.
- AC-07: The outer-schema rule cited in the `mcp-server/src/schema/common.ts` header matches the heading at `constraints-code-style.md` L221 verbatim.
- AC-08: A scratch strict typecheck of `mcp-server/tests/schema/task.test.ts` reports no TS2532.
- AC-09: `tests/schema/common.test.ts` covers `uuidField().nullable()` and `z.record(z.string(), uuidField())`.
- AC-10: `tests/gui/errors.test.ts` covers a plain `z.union()` mismatch and a missing discriminator, asserting code `invalid_union` and a value-free message.
- AC-11: The workspace-root vitest floor is `^4.1.12` in `personas/docs/agents/project-manifest/tech-stack.md`, and the `describeZodIssues` / helper entries in `mcp-server/docs/agents/project-manifest/api-surface.md` and `file-tree.md` describe the new helpers. `mcp-server/gui/docs/agents/project-manifest/constraints.md` no longer describes `ApiError.details` as only "the raw Zod issues", and `zodValidationError`'s docblock names the `fieldErrors` `details` shape as part of its contract.
- AC-12: `npm run build`, `npm test` and `npm audit` in `mcp-server/` are clean (0 failures, 0 vulnerabilities), and `npm test` at the workspace root passes.

## Testing Strategy

The plan changes no business logic, so tests carry the verification. Unit tests pin the new helper's contract (code, message format, `details` shape, no echo). Handler tests then confirm that every former `flattenError` site produces that contract end to end, which matters because `gui/` is not type-checked. Schema tests close the zod 4 gaps around `uuidField()` and `invalid_union`. Full-suite, build, audit, grep and scratch-typecheck gates in step 9 confirm nothing regressed.

## Test Plan

- `mcp-server/tests/gui/errors.test.ts` → `validationError()` throws `ApiError` `VALIDATION_ERROR` and passes `details` through — AC-02, AC-04
- `mcp-server/tests/gui/errors.test.ts` → `zodValidationError()`: message `<prefix>: <path>: …`, `details` deep-equals `z.flattenError(error).fieldErrors`, no planted secret in the message, `rootLabel` honoured — AC-02
- `mcp-server/tests/gui/errors.test.ts` → plain `z.union()` mismatch: code `invalid_union`, value-free message — AC-10
- `mcp-server/tests/gui/errors.test.ts` → missing discriminator: code `invalid_union` at path `type`, fixed message — AC-10
- `mcp-server/tests/gui/api-error-codes.test.ts` → `handleUpdateErrorCodeConfig` invalid body and invalid settings: `details` keyed by the field, message prefix, no secret — AC-03, AC-05
- `mcp-server/tests/gui/api-error-codes.test.ts` → `handleTestErrorCodeProvider` invalid body and invalid settings: same assertions — AC-03, AC-05
- `mcp-server/tests/gui/api-repos.test.ts` → `handleCreateRepo` invalid `id`, `handleUpdateRepo` empty `label`: `details` keyed by the field, message `Invalid request body: <field>:` — AC-03, AC-05
- `mcp-server/tests/gui/api-repos-store.test.ts` → `handleMoveRepo` missing `target_store_id`: `details` keyed `target_store_id`, message prefix — AC-03, AC-05
- `mcp-server/tests/schema/common.test.ts` → `uuidField().nullable()` accepts `null` and a GUID, rejects `'bad'`; `z.record(z.string(), uuidField())` accepts valid and rejects invalid values with `invalid_format` — AC-09
- `mcp-server/tests/schema/task.test.ts` → existing colour-message tests still pass after the `?.` change; scratch typecheck shows no TS2532 — AC-08
- Existing suites `tests/gui/api-stores*.test.ts`, `tests/gui/api-models.test.ts`, `tests/gui/api.test.ts`, `tests/gui/api-knowledge.test.ts` pass unchanged after step 4 — AC-04, AC-12
- Step 9 gates: root `npm audit`/`npm test`, `mcp-server/` build, test and audit, the two greps — AC-01, AC-03, AC-04, AC-06, AC-07, AC-12
- Documentation check: `tech-stack.md`, `api-surface.md`, `file-tree.md` and the GUI `constraints.md` L193 entries read as described, and the `zodValidationError` docblock states the `details` contract — AC-11

## Documentation Updates

- `personas/docs/agents/project-manifest/tech-stack.md` L26 — workspace-root `vitest` version `^4.0.18` → `^4.1.12`.
- `mcp-server/docs/agents/project-manifest/api-surface.md` (around L5840–L5856) — add `validationError()` and `zodValidationError()` signatures with their contract. Update the `describeZodIssues` note ("wired into all seven GUI validation call sites (gui/api-error-codes.ts x4, gui/api.ts x3)") so it reflects the actual call sites, including use through `zodValidationError` in `api-error-codes.ts` and `api-repos.ts`.
- `mcp-server/docs/agents/project-manifest/file-tree.md` — L109 `errors.ts` entry names the two new helpers and corrects the call-site list; L232 `errors.test.ts` entry adds the helper, plain-union and missing-discriminator coverage; L246 `api-error-codes.test.ts` and L249 `api-repos.test.ts` entries add the `details`-shape assertions; L250 `api-repos-store.test.ts` adds the move-body `details` case. L53 `api-repos.ts` entry: no change needed unless it mentions `validationError` (verify).
- `mcp-server/gui/docs/agents/project-manifest/api-surface.md` — where the `/api/repos` POST/PUT/move 400 responses are described, state that the message now names the failing field (`Invalid request body: <path>: <message>`). Leave it unchanged if no such description exists (verify).
- `mcp-server/gui/docs/agents/project-manifest/constraints.md` L193 — keep the rule (message names the path only; `details` never reaches the wire), but replace "the raw Zod issues" with a description that matches the code: `details` holds `z.flattenError(error).fieldErrors` where the failure goes through `zodValidationError()`, and the raw issues at the handlers that still pass them.
- `mcp-server/changelog.md` v2.14.0 (WIP) — add: "GUI: Repository API validation errors now name the failing field." and "Internal: GUI handlers share `validationError()` / `zodValidationError()` from `src/gui/errors.ts`."
- `changelog.md` (root) v2.17.0 (WIP) — add: "Security: Raised the workspace-root vitest to a patched 4.x for the @vitest/mocker advisories."

## Deferred Items

| # | Deferred Item | Origin | Reason Deferred | Notes |
|---|---------------|--------|-----------------|-------|
| 1 | Migrate `.strict()`, `.passthrough()`, `.strip()`, `.superRefine()` to v4 forms (41 cosmetic edits) | Synthesis, Out-of-scope (WP-004) | Cosmetic; the v3 forms still work in zod 4 | Reconsider when zod announces their removal |
| 2 | Bring `gui/` and `tests/` under the permanent `tsc` check (~1400 test diagnostics) | Synthesis, Out-of-scope (WP-006); Next Steps 3 | Large unknown baseline; its own project | This plan's helper move puts more GUI validation logic under `tsc` in the meantime |
| 3 | vitest 5 migration | Synthesis, Out-of-scope (WP-002); Next Steps 4 | Blocked on a Node.js minimum raise: vitest 5 requires Node `^22.12 \|\| ^24 \|\| >=26`, while `.github/workflows/ci.yml` runs Node 20 and the root and MCP server READMEs state Node ≥ 18. The user ruled on 2026-12-02 that the Node upgrade deserves its own plan. | Do it after (or together with) a Node-minimum plan. The test-code impact checked on 2026-12-02 is small: both suites pass with `clearMocks: true` (MCP 5153/5153, root 577/577), there are no nested `vi.mock`/`vi.hoisted` calls, no un-awaited `rejects`/`resolves`, no `toThrow('')`, `bench` or removed `vitest/*` entry points, and Vite 8.4.1 satisfies the peer range. Remaining work: raise `vitest`/`@vitest/coverage-v8` to `^5` in `mcp-server/` and the root, and add `.vitest/` to `.gitignore`. |
| 4 | Release tagging and publishing of v2.14.0 | Synthesis, Out-of-scope (WP-007) | A user action | Human Actions #2 |
| 5 | Delete `~/zod-v4-upgrade-baseline/` | Synthesis, Cleanup | A user action outside the repository | Human Actions #3 |
| 6 | Route zod failures in `gui/api-stores.ts`, `gui/api-models.ts` (raw issue messages on the wire), `gui/api.ts` L1067/L1111/L1202 and `gui/api-knowledge.ts` L294/L461 (raw `issues` as `details`) and `gui/api-tasks.ts` L115 (no `details`) through `zodValidationError` | New observation in this rework's research | Changes user-facing messages on two more APIs; security-adjacent behaviour change outside the synthesis's items | Suited to a small separate plan. It is not a per-site swap: `zodValidationError` fixes `details` to `fieldErrors` (step 2 docblock), so adopting it at the `api.ts`, `api-knowledge.ts` and `api-tasks.ts` sites changes their server-side `details` contract, and at `api-knowledge.ts` also changes the fixed wire message to a described one. That plan must choose between accepting the `fieldErrors` shape (with `details` assertions and the GUI `constraints.md` L193 wording updated to match) and adding a `details` override to the helper. No test reads `details` at those sites today (design review, 2026-12-02). |
| 7 | Raise the project's Node.js minimum (CI `node-version` in `ci.yml` and `release-personas.yml`, READMEs' "Node.js >= 18", the unresolved Node row in `docs/agents/project-manifest/development-commands.md`, tech-stack files) | New observation while scoping item #3 | A bigger topic; the user ruled on 2026-12-02 that it gets its own plan | Prerequisite for item #3. Node 18 and 20 are both out of support. Open choices: Node 22 or 24, and whether the minimum applies project-wide or only to development |

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| **The repos message change breaks a GUI caller that matches the text** | Grep found no match in `gui/public` or `tests`. Step 7f pins the new format, and the changelog records it. |
| **Removing a local `validationError` leaves a file without the import** | `gui/` is not type-checked, but each of the four files has existing tests for its validation paths. Step 9's full suite runs them, and step 4's grep confirms no local copy is left. |
| **A runtime `z` import in `src/gui/errors.ts` adds a cycle** | `zod` is an external package; `src/schema/common.ts` and other `src/` modules already import it at runtime. |
| **The root vitest bump changes root test behaviour** | Same major and minor line as `mcp-server/`, which already passes 5153 tests on it. Step 1 runs the root suite immediately. |
| **The scratch typecheck reports unrelated pre-existing diagnostics** | The AC limits the gate to lines this plan changed and to the TS2532 in `task.test.ts`. |

## Recommended Workflow
- **Workflow:** standalone
- **Rationale:** The plan contains small follow-ups within established patterns: one shared helper, mechanical call-site swaps, test additions and a dependency floor. It needs no new architecture or formal multi-stage review, and a single developer session with step 9's gates is enough.
