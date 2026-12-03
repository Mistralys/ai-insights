
## Synthesis

### Completion Status
- Date: 2026-12-02
- Status: COMPLETE
- Completed by: Standalone Developer Agent
- Research brief: used
- Archived in Ledger: 2026-12-02

### Outcome Summary

The deferred zod v4 follow-ups are closed. The workspace-root vitest floor is now `^4.1.12`, and GUI validation errors are built by two shared helpers in `src/gui/errors.ts` instead of repeated per-handler code. Tests now pin the helper contract, the `details` shape on every former `flattenError` path, and the remaining zod 4 gaps.

### Implementation Summary
- Root `package.json` and lockfile raised to vitest `^4.1.12`; root audit is clean.
- `src/gui/errors.ts` exports `validationError()` and `zodValidationError()`. The latter produces a value-free message and `fieldErrors` details, documented as its contract.
- All former `z.flattenError` sites in `gui/api-error-codes.ts` and `gui/api-repos.ts` call `zodValidationError`. The six private `validationError` copies are now imports.
- Repository API 400 messages now name the failing field.
- `src/schema/common.ts` comments reworded (no literal `z.string().uuid()`; outer-schema rule heading matches the code-style document).
- Tests added: `uuidField().nullable()`, `z.record` of UUIDs, plain-union and missing-discriminator redaction, helper unit tests, and handler tests for error-codes and repos (create, update, move). The TS2532 in `task.test.ts` is fixed with `?.`.

### Documentation Updates
- `personas/.../tech-stack.md`: root vitest floor.
- `mcp-server/docs/agents/project-manifest/api-surface.md` and `file-tree.md`: the new helpers, call sites and test coverage.
- `mcp-server/gui/docs/.../constraints.md`: `ApiError.details` description now matches the code.
- `mcp-server/changelog.md` (v2.14.0 WIP) and root `changelog.md` (v2.17.0 WIP): entries added to the existing WIP versions.
- GUI `api-surface.md`: no description of the repos 400 messages exists, so no change was needed.

### Verification Summary
- Tests run: workspace-root `npm test`; `mcp-server/` `npm test` and `npm run build`.
- Static analysis run: `tsc` build; scratch strict typecheck over the touched test files (scratch config removed); greps for `z.flattenError`, local `validationError` and `z.string().uuid()`; `npm audit` at both levels.
- Result: PASS. Build, both suites and both audits are clean. The scratch typecheck shows no TS2532 and no diagnostics in the added lines; the remaining diagnostics are pre-existing (recorded below).

### Code Insights

#### Implementation Decisions
- [LOW] (decision) mcp-server/src/gui/errors.ts: `zodValidationError` fixes `details` to `fieldErrors` and always describes issues, so the repos wire message changed from `Invalid request body.` to a field-naming one.

#### Follow-Up Items
- [MEDIUM] (improvement) mcp-server/gui/api-stores.ts, api-models.ts, api.ts, api-knowledge.ts: raw zod messages or raw issues still bypass `zodValidationError` (Deferred Items #6).
- [LOW] (improvement) mcp-server/gui/api-*.ts: `gui/` is outside `tsc`, so a missing helper import would only surface at runtime; bringing it under `tsc` (Deferred #2) would catch that.
- [LOW] (improvement) mcp-server/tests/gui/api-error-codes.test.ts: `catchApiError`/`expectFieldErrors` could move to a shared `tests/gui` utility.
- [LOW] (debt) mcp-server/gui/api-repos.ts: unused `join` import (pre-existing).
- [LOW] (debt) mcp-server/tests/gui/api-repos-store.test.ts, api-repos.test.ts: incomplete mock `StoreRouter` objects and `.catch((e) => e)` union types produce strict-typecheck errors (pre-existing).

### Additional Comments
- Human actions from the plan remain: release tagging and deleting `~/zod-v4-upgrade-baseline/`.
