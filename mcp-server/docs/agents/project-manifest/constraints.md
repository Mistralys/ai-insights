# Constraints & Conventions — Core

> **Scope:** Infrastructure rules that apply across the whole server — file I/O, storage layout,
> schema, module system, validation, concurrency, build, and manifest authoring.
>
> **Companion documents:**
> [Workflow](constraints-workflow.md) ·
> [Testing](constraints-testing.md) ·
> [Code Style](constraints-code-style.md) ·
> [Storage & Knowledge](constraints-storage.md) ·
> [GUI](../../../gui/docs/agents/project-manifest/constraints.md)

## Contents

- [Constraint Entry Format](#constraint-entry-format)
- [Workflow Specification Governance](#workflow-specification-governance)
- [File System Constraints](#file-system-constraints)
- [Schema Constraints](#schema-constraints)
- [Concurrency Constraints](#concurrency-constraints)
- [Module System Constraints](#module-system-constraints)
- [Validation Constraints](#validation-constraints)
- [Counter Self-Healing](#counter-self-healing)
- [Development & Build Constraints](#development--build-constraints)
- [Manifest Documentation Constraints](#manifest-documentation-constraints)
- [Error-Code Provider Constraints](#error-code-provider-constraints)
- [Cross-Platform Constraints](#cross-platform-constraints)

### Constraint Entry Format

Entries are cited by heading, not by number. Numbers were removed after repeated collisions made
citations ambiguous — link to the heading anchor instead.

New entries follow this structure:

| Section | Content |
|---------|---------|
| **Rule** | The specific, actionable rule — include forbidden alternatives inline. |
| **Rationale** | Why the rule exists. One or two sentences. |
| **Anti-pattern** (if applicable) | A concrete ❌ code example showing the wrong approach. |
| **Correct pattern** (if applicable) | A concrete ✅ code example showing the right approach. |
| **Forbidden patterns** (if applicable) | A prose or list summary of every variant that must NOT be used. |

---

## Workflow Specification Governance

### The Workflow Specification Is the Source of Truth for All Workflow Logic

**Rule:** The [Workflow Specification](../workflow-specification/README.md) is the authoritative definition of all workflow logic — state machines, pipeline routing, status transitions, handoff behavior, recommendation engine behavior, edge cases, and constants. Implementation code must conform to the specification. When code contradicts the specification, the code is wrong.

**Spec-first development:** Changes to workflow logic MUST be made in the specification first, then implemented in code, then validated by tests, then documented in the project manifest — in that order.

**Test traceability:** Test descriptions SHOULD reference the workflow specification section they validate (e.g., `// §14.13 row 1: returns true when QA FAIL started after impl PASS completed`). This convention is already practiced in several test files and should be followed consistently.

**Rationale:** The specification was designed to be a language-agnostic, formally reviewed reference. Treating code as the source of truth defeats this purpose and leads to silent behavioral drift between the TypeScript (MCP server) and Python (orchestrator) implementations.

**Scope:** This constraint applies to workflow logic only — file I/O, schema validation, concurrency primitives, and other infrastructure concerns are governed by the constraints below.

**Consequence for this manifest:** Workflow rules are not restated in the manifest. [constraints-workflow.md](constraints-workflow.md) carries only the server-side enforcement details the specification does not cover — which function enforces a rule, what error text it emits — and points at the spec for the rules themselves.

---

## File System Constraints

### All File I/O Must Be Atomic

**Rule:** Never write directly to target files. Always use the `atomicWriteJson()` function.

**Rationale:** Ensures readers never see partial writes or corrupt JSON.

**Implementation:** Write to `{file}.tmp.{pid}.{uuid}`, then atomically rename to target. The `{uuid}` suffix (`crypto.randomUUID()`) makes the temp path unique per *call*, not just per process: two concurrent unlocked writers to the same target within one process (same `pid`) would otherwise share a temp path and race each other's write-then-rename, corrupting or losing one writer's payload. `withLock` callers are unaffected — they already serialize access — but several call sites in this codebase write without a lock, so the uniqueness has to live in the temp-path construction itself.

**Anti-pattern:**
```typescript
// ❌ WRONG — direct write; a crash mid-write leaves the target file truncated or corrupt
await fs.writeFile(targetPath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
```

**Correct pattern:**
```typescript
// ✅ CORRECT — write to .tmp.{pid}.{uuid}, then rename; readers never see a partial file
await atomicWriteJson(targetPath, data);
```

---

### Dual-File Updates Require Locking

**Rule:** When writing both `storage/ledger/{slug}/project-ledger.json` and `storage/ledger/{slug}/WP-###.json`, always use the appropriate high-level method: `LedgerStore.createWorkPackageWithSync()` for creating a new WP, `LedgerStore.updateWorkPackageWithSync()` for updating a single existing WP, or `LedgerStore.batchUpdateWorkPackagesWithSync()` for updating multiple WPs in one operation. Only fall back to a manual `withLock(store.storageDir, ...)` scope when none of these methods covers the use case. **`store.storageDir` is the only acceptable first argument to `withLock` — never pass `projectPath`, `ledgerRoot`, or `ledgerRoot ?? projectPath`.** Once a `LedgerStore` is constructed, use its `.storageDir` property to obtain the canonical lock directory.

**Extension — Single-File Read-Modify-Write:** Even when updating only the root index, any read-modify-write sequence must also be wrapped in `withLock(store.storageDir, ...)` to prevent TOCTOU races. Example: `completeSynthesis` reads the root index, mutates `synthesis_generated` and project status, then writes it back — this entire sequence must occur inside a single lock scope.

**Rationale:** Prevents race conditions and dual-file desync when multiple agents run concurrently.

**Anti-pattern:**
```typescript
// ❌ WRONG — race condition risk
await store.writeWorkPackage(wpId, updatedWp);
await store.writeRootIndex(updatedRoot);
```

**Correct pattern:**
```typescript
// ✅ CORRECT — atomic dual-file creation (new WP)
await store.createWorkPackageWithSync(async (root) => {
  // ... build new WP detail and updated root ...
  return { wpId, wp: newWpDetail, root: updatedRoot };
});

// ✅ CORRECT — atomic dual-file update (existing WP)
await store.updateWorkPackageWithSync(wpId, (wp, root) => {
  // ... update both wp and root ...
  return { wp: updatedWp, root: updatedRoot };
});
```

---

### Batch Multi-WP Writes Must Use `batchUpdateWorkPackagesWithSync`

**Rule:** When updating multiple work packages and the root index in a single operation, always use `LedgerStore.batchUpdateWorkPackagesWithSync()`. Never loop over `updateWorkPackageWithSync()` calls or acquire multiple separate `withLock` scopes to write a batch of WPs — this produces one lock acquisition per WP instead of one per operation.

**Rationale:** A loop of per-WP lock acquisitions is not atomic at the operation level: a crash or concurrent write between iterations can leave some WPs updated while others are not, desynchronizing WP state and the root index. `batchUpdateWorkPackagesWithSync` consolidates all reads, validation, writes, and the root index sync into a single lock scope.

**Atomicity invariant (two-pass validate-then-write):** The method validates all WPs via Zod **before** writing any of them. A validation failure on any WP in the batch aborts the entire operation with no disk writes. This is stronger than the per-WP atomicity provided by `updateWorkPackageWithSync`, which validates and writes one WP at a time.

**Note on lock-scope vs. rollback-scope atomicity:** If a file write succeeds for WP-A but a subsequent I/O error prevents writing WP-B, WP-A's write is not rolled back. This characteristic is shared with `updateWorkPackageWithSync`. Validation failures are fully atomic (no writes); I/O failures after the write phase begins are not.

**Anti-pattern:**
```typescript
// ❌ WRONG — multiple lock acquisitions; not atomic across the batch
for (const wpId of candidateIds) {
  await store.updateWorkPackageWithSync(wpId, (wp, root) => {
    // ...
    return { wp: updatedWp, root: updatedRoot };
  });
}
```

**Correct pattern:**
```typescript
// ✅ CORRECT — single lock; all WPs validated before any write
await store.batchUpdateWorkPackagesWithSync(async (root, readWp) => {
  const updatedWps = new Map<string, WorkPackageDetail>();
  for (const wpId of candidateIds) {
    const wp = await readWp(wpId);
    // ... mutate wp ...
    updatedWps.set(wpId, wp);
  }
  // ... mutate root ...
  return { updatedWps, root: updatedRoot };
});
```

**Known callers:** `propagateDependencyUnblock` and `propagateDependencyReblock` in `src/tools/work-package.ts`; `applyProjectReset` and `markProjectComplete` in `src/utils/project-reset.ts`.

---

### `writeWorkPackage` and `writeRootIndex` Are Internal — Tool Code Must Not Call Them

**Rule:** `LedgerStore.writeWorkPackage()` and `LedgerStore.writeRootIndex()` are marked `@internal` in source. Tool functions (`src/tools/`) and shared helpers (`src/utils/`) must never call these methods directly. All WP+root writes must go through one of the three sync methods above.

**Rationale:** Bypassing the sync methods skips `last_updated` auto-stamping, Zod validation, `.meta.json` sync, and the single-lock atomicity guarantee. The `@internal` tag is documentation-only (TypeScript does not enforce it) — this constraint encodes the boundary as a project rule.

**Legitimate direct callers of `writeRootIndex` (non-tool code):**
- `src/tools/project-lifecycle.ts` — `getProjectStatus()` self-healing: repairs stale counter fields under an explicit `withLock` scope; `initializeProject()` and `completeSynthesis()` for root-index-only transitions that don't involve any WP file write
- `auto-archive.ts` — sets `status: 'ARCHIVED'` with `preserveLastUpdated: true` (root-index write only; sync methods do not apply)
- `observations.ts` — appends a project-level comment (root-index write only; no WP file involved)
- `workflow-handoff.ts` — `buildHandoffResponse()`: increments or caps the `auto_handoff_depth` counter on every handoff-status response; root-index-only write with no WP file involvement
- `importStandaloneProject()` (internal `LedgerStore` method) — bootstraps a standalone project from scratch; manages its own `withLock(storageDir)` scope; architecturally equivalent to `initializeProject()`, so listing it in the allowlist prevents it being incorrectly refactored to a sync method

**`writeWorkPackage` — no external callers; one approved internal exception:** `writeWorkPackage` has no legitimate external callers. The sole approved internal exception is `importStandaloneProject()`, which bootstraps a standalone project from scratch inside `LedgerStore` and manages its own lock scope. The `@internal` restriction targets tool code outside `LedgerStore`; internal bootstrap methods that create a complete project state from scratch may call `writeWorkPackage` directly.

**Anti-pattern:**
```typescript
// ❌ WRONG — bypasses auto-stamping, validation, and .meta.json sync
await store.writeWorkPackage(wpId, updatedWp);
await store.writeRootIndex(updatedRoot);
```

**Correct pattern:** Use `updateWorkPackageWithSync`, `createWorkPackageWithSync`, or `batchUpdateWorkPackagesWithSync` as shown above.

---

### Paths Must Be Absolute

**Rule:** All MCP tool inputs require absolute paths for `project_path`.

**Rationale:** The server has no concept of "current working directory" — it must be told explicitly where files live.

---

### Plan Folders Must Remain Human-Readable Markdown Only

**Rule:** No machine-generated files (JSON, lock files, etc.) may be written inside plan folders.

**Rationale:** Plan folders are the authoritative human source-of-truth. Machine output lives in the centralized ledger at `{mcp-server}/storage/ledger/{slug}/`.

**Archiving clarification:** `archiveDocuments()` copies files **from** the plan folder **into** the centralized storage directory. The direction is one-way: plan folder → ledger. The archived copy is read-only from the agent's perspective — it exists for retrieval by the GUI and tooling, not for editing. The original file in the plan folder remains the authoritative source and is never modified by the server. No writes ever occur inside the plan folder.

**`plan_file` validation:** the `plan_file` argument accepted by `ledger_initialize_project` is enforced at parse time by a Zod `.refine()` check: `v === PLAN_ARCHIVE_FILENAME`. Calls with any value other than `'plan.md'` are rejected with a Zod validation error before reaching handler logic. This ensures the GUI's `/api/projects/:slug/plan` endpoint can always rely on the archived plan document having the fixed filename `plan.md`.

**Slug casing validation:** `planFolderBasename()` / `validatePlanPath()` only check the `{YYYY-MM-DD}-` date prefix — they accept any casing for the rest of the folder name. The GUI, however, enforces an all-lowercase slug on every `/api/projects/:repo/:slug` route via `assertSafeSlug()` (`SAFE_SLUG_REGEX`, `src/utils/constants.ts`). A folder like `2026-09-22-MS01-my-feature` used to pass `validatePlanPath()`, get written into the ledger, and then fail every GUI detail-page load with `"Invalid repo or slug parameter."` — a mismatch discovered only after the project was already archived. `validateSlugSafety()` in `src/utils/path-validator.ts` closes this gap: `initializeProject()` and `importStandalone()` (the two project-creation entry points) call it immediately after deriving the slug and reject a non-conforming folder name — with a message suggesting the corrected lowercase equivalent — before any ledger write occurs. Read/update call sites (`getProjectStatus`, `updateSynthesis`, pipeline/work-package tools, etc.) must **not** adopt this check — they operate on already-existing projects that may predate the rule.

**Archive error contract:** `archiveDocuments()` uses a discriminated error strategy:
- Missing source file (`ENOENT`) — the filename is silently added to `skipped[]` and a warning is written to `stderr`. The operation continues with remaining files.
- All other I/O errors (e.g., `EACCES`, `ENOSPC`, `EISDIR`) — the error is **re-thrown** to the caller. Callers must not assume all errors from `archiveDocuments()` are benign.

---

### `.meta.json` Must Be Written Under the Project Lock

**Rule:** `writeProjectMeta()` must always be called inside the same `withLock()` scope as the root index write it synchronizes. Never call it outside a lock context except for the standalone `writeRootIndex()` (which manages its own internal sync). Note: `writeRootIndex` is `@internal` — see the allowlist above for legitimate direct callers.

**Rationale:** Prevents `.meta.json` from lagging behind the root index in a concurrent environment.

---

### Central Ledger Root Is Resolved Once at Startup

**Rule:** `resolveLedgerRoot()` is called once at server startup. The `--ledger-dir <path>` CLI argument overrides the default `{mcp-server}/storage/ledger/` location. The resolved path is logged to stderr.

**Usage:**
```bash
# Override ledger root:
node dist/index.js --ledger-dir /custom/path/to/ledger
```

**Default:** `{mcp-server}/storage/ledger/` (relative to the server package root).

---

### Ledger Storage Paths Must Include the Repository Namespace Level

**Rule:** Never construct a ledger storage path as `join(ledgerRoot, slug)` or `join(ledgerRoot, slug, filename)`. The canonical storage layout is `{ledgerRoot}/{repoName}/{slug}/` — all paths into the centralized ledger **must** include the `{repoName}` tier. Use one of the two canonical resolution functions:

| Input available | Function | Returns |
|-----------------|----------|---------|
| Absolute plan folder path | `LedgerStore(planPath, ledgerRoot)` constructor | Instance whose `.storageDir` is `join(ledgerRoot, deriveRepoName(planPath), slug)` |
| Bare slug or qualified `{repo}/{slug}` | `resolveProjectDir(slugOrQualified, ledgerRoot)` | Absolute `storageDir` path; then read `.meta.json` to obtain `plan_path` for the constructor |

**Anti-pattern:**
```typescript
// ❌ WRONG — missing the repo-namespace level; two repos with the same slug collide
const store = new LedgerStore(slug, ledgerRoot);
// storageDir resolves to join(ledgerRoot, 'unknown', slug) for most inputs
// — correct only when deriveRepoName(planPath) happens to return 'unknown'
```

**Correct pattern — constructing from plan path (most common):**
```typescript
// ✅ CORRECT — LedgerStore(planPath, ledgerRoot) calls deriveRepoName internally
const store = new LedgerStore(planPath, ledgerRoot);
// storageDir === join(ledgerRoot, deriveRepoName(planPath), slug)
```

**Correct pattern — resolving from a URL slug parameter (GUI handlers):**
```typescript
// ✅ CORRECT — resolveProjectDir probes all namespace dirs to find the one containing slug
const storageDir = await resolveProjectDir(slug, ledgerRoot);
const meta = JSON.parse(await readFile(join(storageDir, '.meta.json'), 'utf-8'));
const store = new LedgerStore(meta.plan_path, ledgerRoot);
```

**Rationale:** The repo-namespaced layout eliminates slug collisions when multiple repositories create identically-named plan folders (e.g., two developers each have a `2026-01-01-initial-setup` plan). Bypassing the namespace level causes different projects to share a storage directory, silently corrupting each other's ledger data.

**See also:** `data-flows.md` §Storage Layout for the full directory structure; `api-surface.md` for `deriveRepoName()`, `resolveProjectDir()`, and `migrateToNamespacedLayout()` signatures.

---

### Project-Directory Discovery Must Be Centralized in `listAllProjectDirs()`

**Rule:** The flat-vs-namespaced two-level scan (`{ledgerRoot}/{slug}/` vs. `{ledgerRoot}/{repoName}/{slug}/`) has changed shape multiple times as the storage layout evolved. `LedgerStore.listAllProjectDirs()` in `src/storage/ledger-store.ts` is the single source of truth for this scan; `LedgerStore.listAllProjects()` delegates to it. **Never re-implement depth-1/depth-2 layout detection anywhere else** — including in root-level `scripts/` utilities.

Root-level Node scripts that need to enumerate ledger project directories MUST import `listAllProjectDirs()` from `scripts/lib/ledger-dirs.js`, which loads the compiled `LedgerStore` from `mcp-server/dist/` (rebuilding it when stale) rather than duplicating the scan logic in plain JavaScript. Current consumers: `scripts/backfill-duration.js`, `scripts/import-standalone.js` (`collectKnownSlugs()`), and `scripts/lib/store-commands.js` (`storeList()`).

**See also:** `api-surface.md` §`LedgerStore` static methods — `listAllProjectDirs()` signature and delegation contract.

---

### STDIO Logging Discipline

**Rule:** Never log to `stdout`. All logs must go to `stderr`.

**Rationale:** `stdout` is reserved for the MCP protocol. Logging to `stdout` breaks protocol communication.

**Implementation:**
```typescript
// ✅ CORRECT
console.error('[project-ledger-mcp] Server started');

// ❌ WRONG — breaks MCP protocol
console.log('[project-ledger-mcp] Server started');
```

---

## Schema Constraints

### Work Package IDs Must Follow WP-### Format

**Rule:** All work package IDs must match the regex `/^WP-\d{3,}$/` (e.g., `WP-001`, `WP-042`, `WP-999`, `WP-1000`). The minimum is three digits; there is no upper bound to future-proof projects beyond WP-999.

**Enforcement:** Validated by Zod schemas in `GetWorkPackageSchema`, `CreateWorkPackageSchema` (dependencies array), `ClaimWorkPackageSchema`, `StartPipelineSchema`, `CompletePipelineSchema`, `CancelPipelineSchema`, `UpdatePipelineProgressSchema`, and `AddObservationSchema`, as well as the utility functions `formatWpId()` and `parseWpId()`.

---

### Timestamps Must Use UTC ISO 8601 Format

**Rule:** All timestamp fields use UTC ISO 8601 format (`YYYY-MM-DDTHH:MM:SSZ`) with a trailing `Z`. Always use the `now()` utility function.

**Anti-pattern:**
```typescript
// ❌ WRONG — local time, inconsistent format
const timestamp = new Date().toLocaleString();
```

**Correct pattern:**
```typescript
// ✅ CORRECT — UTC with trailing Z
const timestamp = now(); // "2026-02-16T18:00:00Z"
```

**Backward compatibility:** `parseTimestamp()` accepts legacy formats (`YYYY-MM-DD HH:MM:SS`, `YYYY-MM-DDTHH:MM:SS` without Z) for ledger files written by earlier versions.

---

### JSON Must Be Pretty-Printed

**Rule:** All JSON files written by the server must use 2-space indentation and include a trailing newline.

**Rationale:** Human readability and clean git diffs.

**Enforcement:** `atomicWriteJson()` automatically formats as `JSON.stringify(data, null, 2) + '\n'`.

---

## Concurrency Constraints

### Lock Timeout Is 10 Seconds

**Rule:** File locks have a stale timeout of 10 seconds. Locks older than this are considered abandoned and can be forcibly acquired.

**Implication:** If a process crashes while holding a lock, other processes will wait up to 10 seconds before retrying.

**Test seam:** Production code never changes this policy. A test may install a faster retry policy only through `__setLockRetryForTesting({ minTimeout, maxTimeout })` (`src/storage/file-lock.ts`) — never by constructing its own options object — and must restore the default via `__resetLockOptionsForTesting()` afterwards. See "Lock-Heavy Tests Install the Fast Lock Policy" in `constraints-testing.md`.

---

### Lock Retry Count Is 50

**Rule:** Lock acquisition is retried up to 50 times with 200ms–1000ms exponential backoff before failing.

**Total retry window:** ~10–50 seconds, ensuring coverage of the 10s stale timeout.

**Test seam invariant:** `__setLockRetryForTesting` derives `retries = Math.ceil(DEFAULT_LOCK_OPTIONS.stale / minTimeout)` rather than accepting a retry count directly, so an installed test policy's retry window can never drop below the 10s stale timeout above — only the backoff interval shrinks. It rejects `minTimeout < 1` or `maxTimeout < minTimeout`.

---

## Module System Constraints

### All Imports Must Use .js Extensions

**Rule:** Even when importing TypeScript files, use `.js` extensions.

**Example:**
```typescript
// ✅ CORRECT
import { LedgerStore } from '../storage/ledger-store.js';

// ❌ WRONG
import { LedgerStore } from '../storage/ledger-store';
```

**Rationale:** Node16 module resolution requires explicit file extensions for ESM.

---

### No Default Exports

**Convention:** All exports are named exports. No default exports are used.

**Rationale:** Improves refactoring and tooling support.

---

### Tool Modules Are Registered Through `TOOL_MODULES`

**Rule:** A new `src/tools/*.ts` module that calls `server.registerTool(` must be added to `TOOL_MODULES` in `src/tools/registry.ts`. Do not call a tool module's `register()` directly from `src/index.ts`, and do not add the tool's name to a separate hand-written list anywhere — `src/index.ts`'s startup log and `tests/tools/schema-integrity.test.ts`'s tool set are both derived from `TOOL_MODULES` via `registerAllTools`, not maintained independently. Add a `TOOL_HELP` entry (`src/tools/help-content.ts`) for every new tool name in the same change.

**Rationale:** Before this registry existed, the same tool-name list was hand-maintained in three places (`index.ts`'s registration calls, `index.ts`'s startup log literal, and `schema-integrity.test.ts`'s import list) — one of which had already drifted silently, omitting two registered tools. A single derived list removes the drift entirely: `tests/tools/registry.test.ts` fails immediately if a tool module exists in source but is missing from `TOOL_MODULES`, and `tests/tools/help-content-coverage.test.ts` fails if a registered tool has no `TOOL_HELP` entry.

**Anti-pattern:**
```typescript
// ❌ WRONG — bypasses the registry, and the startup log loses this tool
import * as myNewTool from './tools/my-new-tool.js';
myNewTool.register(server);
```

**Correct pattern:**
```typescript
// src/tools/registry.ts
import * as myNewTool from './my-new-tool.js';

export const TOOL_MODULES: readonly ToolModuleEntry[] = [
  // ...existing entries...
  { id: 'my-new-tool', register: myNewTool.register },
];
```

---

## Validation Constraints

### All Reads Are Validated

**Rule:** Every file read operation validates the JSON against a Zod schema before returning data.

**Enforcement:** `LedgerStore.readRootIndex()` and `LedgerStore.readWorkPackage()` both parse and validate.

**Failure modes:**
- File not found → `ENOENT` error
- Malformed JSON → `SyntaxError`
- Schema mismatch → Zod validation error

---

### All Writes Are Validated

**Rule:** Every file write operation validates data against a Zod schema before writing.

**Enforcement:** `LedgerStore.writeRootIndex()` and `LedgerStore.writeWorkPackage()` call `Schema.parse()` before writing.

**Rationale:** Prevents writing invalid data to disk.

**Zod baseline:** Zod 4 is the baseline. `uuidField()` (`z.guid()`) keeps zod 3's lenient UUID format on purpose, so IDs written by earlier versions, migrations or hand edits keep validating; do not tighten it to RFC-strict `z.uuid()` as part of a dependency change.

---

## Counter Self-Healing

### Project Status Tool Auto-Corrects Counters and Project Status

**Rule:** `ledger_get_project_status` recomputes `total_work_packages`, `pending_work_packages`, and the project `status` from the `work_packages` array on every invocation.

**Behavior:**
- If counters are incorrect, they are silently corrected.
- If `status === 'READY'` and any WP is `IN_PROGRESS`, status is healed to `IN_PROGRESS`.
- If `status === 'BLOCKED'` and no WP is actually `BLOCKED`, status is healed to `IN_PROGRESS` (pending WPs exist) or `READY` (no pending WPs).
- If `status === 'IN_PROGRESS'` and all WPs are complete (pending = 0, WPs exist), status is healed to `COMPLETE`.
- If `status === 'COMPLETE'` and pending WPs exist, status is healed back to `IN_PROGRESS`.
- An empty project (no WPs) is never auto-healed to `COMPLETE`.
- Healing rules are mutually exclusive and applied in order; only the first matching rule fires.
- The root index is rewritten only when a correction is made.

**Rationale:** Provides fault tolerance against bugs that might cause counter or status drift.

---

## Development & Build Constraints

### Changelog Is the Source of Truth for Versioning

**Rule:** All version changes must be made in `changelog.md` first, then synced to `package.json`.

**Rationale:** Maintains a single source of truth and ensures version history is documented.

**Process:**
1. Update `changelog.md` with a new version header.
2. Run `npm run sync-version` to extract the version and update `package.json`.
3. The MCP server displays the version at startup in STDERR.

**Anti-pattern:**
```bash
# ❌ WRONG — manually editing package.json version
vim package.json  # Don't do this!
```

**Correct pattern:**
```bash
# ✅ CORRECT — update changelog first, then sync
vim changelog.md  # Add new version
npm run sync-version
```

---

### Version Sync Runs Automatically Before Dev

**Rule:** The `predev` hook ensures the version is synced before running the development server.

**Implication:** You can skip manual `npm run sync-version` if running `npm run dev` — it happens automatically.

**Manual sync needed when:**
- Building for distribution
- Running in production
- CI/CD pipelines
- Testing version display without starting the server

---

### Server Version Displays at Startup

**Rule:** The MCP server logs its version to STDERR on startup.

**Example output:**
```
[project-ledger-mcp] Server v1.0.1 started successfully
[project-ledger-mcp] Transport: STDIO
[project-ledger-mcp] Registered tools: ledger_get_project_status, ...
```

**Purpose:** Allows users and CI systems to verify which version is running in their project.

**Source:** The `Registered tools: …` line is generated from the names `registerAllTools()` (`src/tools/registry.ts`) returns — not a hardcoded list. See the Tool Registration Pattern in `tech-stack.md` § 6.

---

### Runtime Config Is Read From an In-Memory Cache

**Rule:** `gui-config.json` is the single source of truth for runtime-adjustable settings (`auto_handoff_enabled`, `max_handoff_depth`, and the task settings `tasks_ticket_base_url`, `tasks_ticket_queue`, `tasks_page_size`). The following apply:

- The `tasks_*` keys are flat (not a nested object) because `writeConfig()` merges shallowly. Read them only through `getTaskSettings()`, never by accessing the keys directly.
- `DEFAULT_CONFIG` is derived from the schema (`GuiConfigSchema.parse({})`). Declare a new key's default once, in `GuiConfigSchema`; do not maintain a separate literal.
- The MCP server (`index.ts`) and GUI server (`gui/server.ts`) **both** must call `readConfigFromDisk()` at startup and `startConfigWatcher()` to begin monitoring.
- `getConfig()` **MUST NOT** read from disk — it returns from the in-memory singleton cache only.
- The `FSWatcher` must be closed via `stopConfigWatcher()` during graceful shutdown and in test teardown.
- The 250ms debounce is mandatory — do not reduce it. Windows `fs.watch()` commonly emits duplicate events within <100ms of a file write.
- On watcher error or file parse failure, the cache retains its last known good values. The server continues operating with stale config rather than crashing.
- `ledger_root` in `gui-config.json` is **read-only** from the GUI perspective. `writeConfig()` strips it from incoming data. API handlers **MUST NOT** allow callers to overwrite it via `PUT /api/config`.

---

## Manifest Documentation Constraints

### No Implementation Provenance in Manifest Documents

**Rule:** Project manifest documents (`api-surface.md`, `constraints*.md`, `data-flows.md`, etc.) describe the **current state** of the codebase. They must not contain work package IDs, plan references, or other implementation-history markers (e.g., `WP-003`, `added in WP-005`, `wired in WP-004`).

**Where provenance belongs:** Plan documents, synthesis reports, and changelog entries — not the manifest.

**Rationale:** WP IDs are scoped to individual plans. A reader who has not ingested the plan history cannot resolve `WP-006` to a meaningful context. Provenance markers also accumulate over time and add noise without aiding comprehension of current behavior.

**What is allowed:** References to `WP-###` as a *data format specifier* (e.g., `work_package_id: string // WP-### format`) are fine — these describe the runtime data model, not implementation history.

---

### No Counts, Tallies, or Inventories in Manifest Documents

**Rule:** Do not state how many tests, files, handlers, or constraints exist. Write the durable fact without the number — "all affected handler functions", not "all 18 affected handler functions". Include a figure only when it carries analytical value that inspection cannot supply, such as a threshold or a configured limit.

**Rationale:** Counts decay silently on the next commit while continuing to look authoritative. Any reader can obtain the current figure on demand; a stale one actively misleads.

**Anti-pattern:** "All 97 storage tests pass." · "Six view JS files inject HTML." · "12 helper classes."

**Correct pattern:** "The storage test suite passes." · "Several view JS files inject HTML." · "The helper classes in this module."

---

### Resolved Limitations Are Deleted, Not Annotated

**Rule:** When a known limitation is resolved, remove the entry. Do not retain it with a *(Resolved)* marker and a historical narrative. The resolution belongs in the changelog; the manifest describes only current state.

**Rationale:** A resolved limitation is not a limitation. Retained entries mislead readers into planning around a constraint that no longer exists, and their historical detail is exactly the provenance the rule above excludes.

---

### Constraints Are Cited by Heading, Not by Number

**Rule:** Do not number constraint entries, and do not cite them by number in source comments, tests, or sibling manifest documents. Reference the heading text or link to its anchor.

**Rationale:** Numbers collided repeatedly as the document grew — the same number came to identify two unrelated constraints, making every citation in that range ambiguous. Headings survive reordering, insertion, and redistribution across documents; numbers do not.

**Anti-pattern:** `// See Constraint 55.` · `**See also:** §63 for the general rule.`

**Correct pattern:** `// See "Non-PM Handoff Functions Must Dispatch…" in constraints-workflow.md.`

---

## Error-Code Provider Constraints

### Error-Code Provider Contract Is Additive-Only Within an API Version

**Rule:** Within `PROVIDER_API_VERSION` (currently `1`), every change to `src/error-codes/provider-api.ts` must be additive: a new optional request field, a new optional `ProviderContext` member, a new optional provider hook, or a new `SettingField` type variant. Never remove, rename, or widen the required-ness of an existing member. An optional hook's capability is signalled purely by its presence (`typeof provider.peek === 'function'`) — do not add a `capabilities` bag or a `ctx.api_version` field; either would duplicate information the hook's presence, or the provider's own declared `apiVersion`, already carries. A genuinely breaking change requires bumping `PROVIDER_API_VERSION` to `2` and adding an adapter so existing `apiVersion: 1` providers keep loading — never a silent breaking edit to the version-1 contract.

**Rationale:** Third-party plugins are loaded from `~/.ai-insights/plugins/error-codes/` and compiled against this contract alone — they cannot be migrated in lockstep with the server. An additive-only contract is the mechanism that keeps a plugin written today working after any future, non-breaking server update.

**Anti-pattern:** Adding a `capabilities: { peek?: boolean }` field to `ErrorCodeProvider`, or a `ctx.api_version` field to `ProviderContext`, "for clarity" — both were explicitly rejected in the plan that introduced this contract; see `provider-api.ts`'s own JSDoc for the full stability-rules list.

**Correct pattern:** Adding a new optional field, e.g. `ctx.locale?: string`, which every existing provider is free to ignore.

---

### Secrets Never Leave the Server

**Rule:** A `type: 'secret'` setting value must never appear in a log line, an error `detail`, a GUI API response, or a stack trace, in any code path that touches the error-code provider system. Enforce this with the existing primitives rather than ad hoc checks:
- Use `createRedactingLogger` (`src/error-codes/redact.ts`) for every logger handed to a provider or used internally by the allocator, registry, or plugin loader — never construct a raw `{ info, warn }` object that writes to stderr directly in that code path.
- Pass every value that could contain a secret — including a provider's free-text `detail` — through `redact(text, secrets)` before it leaves the allocator, where `secrets` comes from `collectSecrets(fields, values)` (`src/error-codes/settings-schema.ts`).
- Render settings for GUI consumption only through `toPublicSettings`, which replaces every secret field with `{ set: boolean }`. Never serialize a raw settings object that includes `type: 'secret'` keys into an HTTP response.
- The GUI's connection-test endpoint must merge stored secrets into client-supplied settings only via `mergeSettingsForTest`'s fail-closed rule (every non-secret field, of any type, unchanged) — never merge unconditionally, and never merge based on a `url`-only check.

**Rationale:** The error-code provider system is the server's first runtime-loaded plugin surface and its first code path that persists user secrets (API keys, passwords) to disk. A single unredacted log line or API response field is an unrecoverable leak into whatever the server's stderr or GUI client happens to be — terminal scrollback, a log aggregator, or a browser dev-tools network tab.

**Anti-pattern:** `process.stderr.write(`[my-provider] using password ${ctx.settings.password}`)`. `return res.json({ providers: { [id]: rawStoredSettings } })` without routing through `toPublicSettings`.

**Correct pattern:** `ctx.log.info(`connecting to ${host}`)` (the logger redacts automatically); `res.json({ providers: { [id]: toPublicSettings(provider.settings, storedSettings) } })`.

---

### Policy Lives in the Allocator, Not in Providers

**Rule:** Retry, fallback-to-temporary, timeout enforcement, result validation and redaction are implemented exactly once, in `allocateErrorCode()` (`src/error-codes/allocator.ts`). A provider's `allocate`/`peek` only ever answers "what is the next integer, or why not" through the `AllocationOutcome` contract (`ok: true, value` or `ok: false, reason, ambiguous?, retry_after_ms?, detail?`) — it never retries itself, never issues a temporary code itself, and never applies its own timeout beyond passing `ctx.signal` to whatever I/O it performs. The allocator, not the provider, decides whether a `throttled` outcome is retried, whether a failure is ambiguous enough to skip retrying, and when every remaining path falls back to a temporary code.

**Rationale:** A versioned, third-party-extensible contract (see "Error-Code Provider Contract Is Additive-Only Within an API Version" above) can only stay stable if the part every plugin author must get right is kept as small as possible. Spreading retry/fallback policy across providers would let a plugin implement it incorrectly, duplicate it across every backend, and couple any future policy change (e.g. a different backoff formula) to the provider contract itself instead of to one function.

**Anti-pattern:** A provider's `allocate()` catching its own timeout and sleeping before returning, or issuing its own temporary code instead of returning `{ ok: false, reason: 'unavailable', ambiguous: true }` and letting the allocator decide.

**Correct pattern:** A provider returns `{ ok: false, reason: 'throttled', retry_after_ms: 5000 }` and returns immediately; `allocateErrorCode()` is the only caller that waits, retries, or falls back.

---

### Plugins Load Only From the Plugin Directory; the GUI Never Loads Code

**Rule:** `loadPluginProviders()` (`src/error-codes/plugin-loader.ts`) is the only place in the server that dynamically imports code discovered at runtime, and it only ever scans one fixed location: `resolveErrorCodePluginDir()` (`~/.ai-insights/plugins/error-codes/`). A symbolic link in that directory counts as an entry of the directory (it is followed, and adds no trust: whoever can write the link could write the code). No GUI route, config field, or MCP tool parameter may supply or influence the path a plugin is loaded from. The GUI's error-code routes read `listProviders()`/`listProviderLoadErrors()` (`provider-registry.ts`) and let the user pick and configure an already-loaded provider by `id` — they never call `loadPluginProviders()` or `import()` themselves.

**Rationale:** The trust boundary for a plugin is filesystem access to this one fixed directory — the same trust level as `npm install`. The moment any network-reachable surface (the GUI's HTTP API, an MCP tool argument) can name a path to load code from, that surface becomes a remote-code-execution primitive. Fixing the scan to one path, set only by server configuration, keeps "install a plugin" synonymous with "a local user placed a file on this machine's disk."

**Anti-pattern:** A `PUT /api/error-codes/config` body field like `plugin_path`, or an MCP tool parameter that is passed through to `loadPluginProviders()`.

**Correct pattern:** `initProviderRegistry({ pluginDir: resolveErrorCodePluginDir() })`, called once at each process's own startup, with every later `getProvider`/`listProviders` call reading that process's already-built registry.

---

### Error-Code State Files Distinguish Missing From Broken

**Rule:** The error-code state files — the `file` provider's counter file, `temporary-codes.json` and `config.json` — are read through `readJsonStateFile` (`src/storage/json-state-file.ts`), which separates a *missing* file (`ENOENT` only) from a *corrupt* one (read, but not usable) and from an *unreadable* one (any other I/O error, rethrown with its `code`). Only a missing file may start from defaults. Each store then applies its own policy:

| Store | Missing | Unreadable | Corrupt (unparsable or invalid) |
|-------|---------|------------|---------------------------------|
| `file` provider counter file | new sequence at `start_value` | `failed` outcome (non-ambiguous), file untouched | `failed` outcome, file untouched — the authority on real codes is never auto-repaired; the allocator issues a temporary code |
| `temporary-codes.json` | empty log | `issueTemporaryCode` rejects (fails closed); nothing written | recovered under the lock: a byte-identical copy is kept, valid entries are retained, numbering continues above every counter still visible, a `warning` is returned |
| `config.json` | defaults | read: defaults + stderr warning; update: throws, writes nothing | read: per-field fallback (unparsable: defaults) + stderr warning that names field paths, never values; update of an unparsable file: copy kept first |

**GUI surfacing:** `config.json`'s read-side `warning` is not stderr-only — `readErrorCodeConfig()` (`src/error-codes/config-store.ts`) is also called directly by the GUI's `handleGetErrorCodeConfig`, which returns the same `warning` in the `GET /api/error-codes/config` response so the Error Codes tab can render it as a banner. Like the stderr copy, this value is always the fixed, already-sanitized classification reason or a list of invalid field *paths* — never a field value, and never the raw JSON-parser message.

Every path that replaces broken state keeps the original bytes first with `keepCorruptCopy` (`{name}.corrupt-{stamp}{ext}`, exclusive copy, never overwrites) and then overwrites the original with `atomicWriteJson`. **Copy, never rename:** parallel processes of one user are routine (both MCP servers, the GUI, parallel workflow runs), and an unlocked reader in another process (`listTemporaryCodes`, `loadErrorCodeConfig`, a provider's `peek`) that met a renamed-away file would see "missing" and act on defaults. Every read that decides a file is corrupt and then leads to a write happens inside the lock that guards that write.

**Rationale:** A read that answers every failure with "start from defaults" destroys state on its next write: a corrupt counter file restarts a sequence and reissues codes already embedded in source, a corrupt temporary log reissues `777000001` and drops the history, and one invalid config field wipes every stored provider secret. All three were found in review of the first implementation.

**Anti-pattern:** `try { raw = await readFile(path) } catch { return defaults }` followed by `JSON.parse` in a second catch-all that also returns defaults, then writing the result back. Likewise a plain-object dictionary with untrusted keys (`counters[key] ?? start`), where `constructor` or `__proto__` resolves to an inherited property — the counter file uses a `Map` so every string is a valid key.

**Correct pattern:** `const state = await readJsonStateFile(path); if (state.status === 'missing') { /* defaults */ } else if (state.status === 'unparsable') { /* store-specific: fail, or keepCorruptCopy then recover */ }`, letting an I/O error propagate to the store's own policy.

---

## Cross-Platform Constraints

### All Code Must Run on Windows, macOS, and Linux

**Rule:** The MCP server must work on all three supported platforms. Do not introduce OS-specific APIs without a cross-platform fallback. Use `path.join()` / `path.resolve()` for all file paths — never hardcode `/` or `\` separators.

**File locking:** Uses `proper-lockfile` (cross-platform npm package). Do not replace with a platform-specific alternative.

**Rationale:** The workspace-wide cross-platform policy (see the hub manifest's `docs/agents/project-manifest/constraints.md` → Cross-Platform Policy) applies to all sub-projects. The MCP server runs alongside the user's IDE on their desktop OS.

---

## Generated Artefacts

Some files under `mcp-server/` are written by build and test commands rather than by hand. The hub's [generated-artefacts.md](../../../../docs/agents/project-manifest/generated-artefacts.md) records which, and when each can be discarded; this module's rows carry the Source `MCP Server`, and the same document covers the repository-wide generated files.

- Classify a modified tracked file against the hub's `generated-artefacts.md` before discarding it.
- On a feature branch, revert generator drift by path (a `package.json` diff limited to `version`) before integrating upstream.
- Keep a `package.json` `version` change when the branch edited `changelog.md`; run `npm run sync-version` and commit it with that change.
- Never revert a hand-maintained neighbour such as `package-lock.json` as build noise.
- Never discard by whole-tree restore. Revert by path only, since a whole-tree restore also discards uncommitted source work.
- Expect `npm test` to rebuild persona output through its `pretest` hook and possibly rewrite `personas/name-mapping.json`; classify that file against the hub document.
- When unsure whether a file is generated, leave it and ask the user.
