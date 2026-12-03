# Constraints & Conventions — MCP Server GUI

> **Scope:** Every convention governing the GUI — the vanilla-JS frontend and the standalone HTTP
> server that serves it, including its REST handler modules (`gui/api*.ts`) and route table.
>
> **Companion documents (MCP server core):**
> [Core](../../../../docs/agents/project-manifest/constraints.md) ·
> [Workflow](../../../../docs/agents/project-manifest/constraints-workflow.md) ·
> [Testing](../../../../docs/agents/project-manifest/constraints-testing.md) ·
> [Code Style](../../../../docs/agents/project-manifest/constraints-code-style.md) ·
> [Storage & Knowledge](../../../../docs/agents/project-manifest/constraints-storage.md)
>
> Entries here are numbered for historical continuity, but cite them by heading — the core
> manifest dropped numbering after repeated collisions.

## Contents

**Frontend**

- [1. No Build Step](#1-no-build-step)
- [2. ES5-Compatible JavaScript](#2-es5-compatible-javascript-frontend)
- [3. Global Namespace Pattern](#3-global-namespace-pattern)
- [4. Hash-Based Routing Convention](#4-hash-based-routing-convention)
- [5. View Module Naming](#5-view-module-naming)
- [6. CSS Theming System](#6-css-theming-system)
- [12. Error Handling Convention](#12-error-handling-convention-frontend)
- [13. HTML Generation Convention](#13-html-generation-convention)
- [14. Version Busting Convention](#14-version-busting-convention)
- [18. CSS Class Derivation From API Values](#18-css-class-derivation-from-api-values-is-only-safe-for-zod-enum-validated-fields)
- [19. JSDoc Closure-Dependency Documentation](#19-jsdoc-closure-dependency-documentation-for-gui-helpers)
- [20. API Client `@throws` JSDoc](#20-api-client-methods-that-reject-on-server-error-must-carry-throws-jsdoc)
- [25. Config Tab Modules](#25-config-tab-modules)
- [26. User Markdown Goes Through SafeMarkdown](#26-user-markdown-goes-through-safemarkdown)

**Backend**

- [7. Security Constraints](#7-security-constraints-backend)
- [8. STDIO Discipline](#8-stdio-discipline)
- [9. Route Dispatch Ordering and Sub-Builder Composition](#9-route-dispatch-ordering-and-sub-builder-composition)
- [10. Deprecated Route Convention](#10-deprecated-route-convention)
- [11. Polling Convention](#11-polling-convention)
- [15. Dual-Format Endpoint Pattern](#15-dual-format-endpoint-pattern-formatstructured)
- [16. Hot-Reload After Store Config Writes](#16-hot-reload-after-store-config-writes)
- [21. Handler Domain Split — One File per API Domain](#21-handler-domain-split--one-file-per-api-domain)
- [22. Path-Traversal Guards Must Come First](#22-path-traversal-guards-must-come-first)
- [23. GUI Port Convention](#23-gui-port-convention--live-3420-vs-dev-3460)

**Reference**

- [24. Known Limitations](#24-known-limitations)

---

## 1. No Build Step

The frontend has **zero build tooling**. All `.js` and `.css` files in `public/` are served as-is by the static file server. There is no bundler, no minifier, no transpiler, no source maps.

**Implications:**
- Do not use `import`/`export` syntax in frontend files.
- Do not use `let`, `const`, arrow functions, template literals, or other ES6+ features in frontend code.
- Do not add a `package.json` to `gui/` or `gui/public/`.
- Do not introduce webpack, vite, rollup, esbuild, or any bundler.
- Cache-busting is done manually via `?v=N` query strings in `index.html` script/link tags.

---

## 2. ES5-Compatible JavaScript (Frontend)

All frontend JavaScript uses **ES5-compatible patterns**:

- `var` instead of `let`/`const`.
- `function` declarations instead of arrow functions.
- String concatenation instead of template literals.
- IIFE module pattern instead of ES modules.
- `Promise` chains with `.then()` / `.catch()` (native Promises are the one ES6 feature used, as all target browsers support them).

**Exception:** `async/await` appears in `api-client.js` internal helper — this is acceptable because the GUI targets modern browsers where async/await has been supported since 2017.

**Rationale:** The codebase was designed for maximum simplicity and zero dependencies. The pattern is intentional — do not "upgrade" to modern syntax without adding a transpilation step.

**Event listener lifecycle on persistent DOM elements:** There are no framework lifecycle hooks. Any module that registers a `click` (or other) listener on a persistent element (e.g., `document.body`, a tab container, a persistent table wrapper) **must** manage the listener reference manually:

```javascript
var csClickHandler = null;

function csInitListeners() {
  csClickHandler = function (e) { /* … */ };
  persistentEl.removeEventListener('click', csClickHandler); // guard against double-init
  persistentEl.addEventListener('click', csClickHandler);
}

function csCleanup() {
  if (csClickHandler) {
    persistentEl.removeEventListener('click', csClickHandler);
    csClickHandler = null;
  }
}
```

Skipping the `removeEventListener` guard causes listeners to accumulate silently each time the tab/view is re-rendered, leading to duplicate event handling that is difficult to diagnose. This pattern is established in `config-stores.js` and `config.js`; all future tab modules must follow it from the start.

---

## 3. Global Namespace Pattern

Frontend modules expose their public API as global variables via IIFEs:

```javascript
var ModuleName = (function () {
  // private
  return { publicMethod: fn };
})();
```

**Rules:**
- Each file exposes exactly one namespace (or a set of bare functions for `utils.js`).
- Dependencies between modules are implicit (load order in `index.html` matters).
- View files expose a `render*` function that the router calls.
- Do not introduce a module loader or import map.

**Cross-module shared state (`globalThis`):** When a view is split into sub-modules that need to share a mutable array or object, the owning module declares it as a `var` and immediately promotes it to `globalThis`:

```javascript
// In the owning module (project-detail.js):
var _pdLogPreviewCleanups = [];
globalThis._pdLogPreviewCleanups = _pdLogPreviewCleanups;
```

Sub-modules then reference the shared state exclusively via `globalThis.*`. All in-place mutations (`.push()`, `.length = 0`) operate on the same array instance.

**Drain invariant:** Drain sites must use `.length = 0` (in-place reset), never `= []` (reassignment). Reassignment would create a new array that the other module's reference does not see, silently breaking the drain contract. See `data-flows.md §3a` for the full project-detail module load-order and shared-state documentation.

---

## 4. Hash-Based Routing Convention

- All client-side routes use `#` prefix (e.g., `#/projects/repo/slug`).
- The router matches routes via regex patterns in declaration order.
- Route parameters are extracted via capture groups.
- All URL parameters passed to API calls must be `encodeURIComponent()`-encoded.
- New routes must be added to **both** `router.js` (dispatch) and the corresponding view file.

---

## 5. View Module Naming

| Convention | Example |
|------------|---------|
| File name | `views/{noun}.js` (hyphenated) |
| Render function | `render{PascalCase}(app, ...params)` |
| First argument | Always the `#app` container element |
| Pattern | `showLoading()` → fetch → build HTML string → set innerHTML |

Views must:
- Call `showLoading(app)` before any async work.
- Handle fetch errors with `showError(app, message)`.
- Use `breadcrumb()` for navigation context.
- Cache project names via `ProjectNameCache.set()` when fetching project data.

---

## 6. CSS Theming System

- All colors are defined as CSS custom properties on `:root`.
- Dark mode overrides properties under `[data-theme="dark"]`.
- Hard-coded hex values in dark overrides are acceptable (and necessary for specific badge backgrounds).
- Never use hard-coded colors in the light-theme base styles — always reference `var(--color-*)`.
- The `theme-init.js` script in `<head>` prevents FOUC by setting the attribute before body renders.

---

## 7. Security Constraints (Backend)

### Path Traversal Prevention

- All URL path parameters (slug, repo, wpId, filename) are validated against allowlist regexes before filesystem access.
- `SAFE_SLUG_REGEX` (`/^[a-z0-9][a-z0-9-]*$/`) for project slugs and repo names.
- `SAFE_ID_PATTERN` (`/^[A-Za-z0-9][\w-]*$/`) for WP IDs and queue entry IDs.
- Static file serving checks `resolve(filePath).startsWith(PUBLIC_DIR)`.
- Invalid parameters always return `NOT_FOUND` — never a different error that could leak information.

### Body Size Limit

- `MAX_BODY_BYTES = 1_048_576` (1 MiB) enforced by `readBody()`.
- Both `Content-Length` pre-check and streaming byte-count check.
- Exceeding the limit throws `PayloadTooLargeError` → HTTP 413.

### Information Hiding

- Ambiguous slug resolutions are downgraded to NOT_FOUND (cross-namespace existence leak prevention).
- Malformed `.meta.json` files log to stderr but return NOT_FOUND to clients.
- Error responses never include internal paths or stack traces.
- A Zod validation failure's rendered `message` (`describeZodIssues()`, `src/gui/errors.ts`) names the invalid field **path** only, never the value that failed validation — including for the Zod issue codes `invalid_value` and `invalid_union`, which can carry the received value. `ApiError.details` — `z.flattenError(error).fieldErrors` where the failure goes through `zodValidationError()`, and the raw Zod issues at the handlers that still pass them, kept for tests and logs only — is never serialized onto the wire by `gui/server.ts`'s `sendError()`; the response body is always `{ error: { code, message } }`.
- **Deliberate, documented exception:** `GET /api/error-codes/providers` returns a plugin provider's file/folder path and the scanned plugin directory path (`gui/api-error-codes.ts` → `ProviderListItem.path`, `plugin_dir`). This is not an oversight — it is justified by `requireLoopbackRequest` (§7, "Request-Level Guards" below) gating every error-code route, and the GUI's Error Codes tab needs the path to let the user locate a misbehaving plugin on disk. Do not flag this as an information-hiding violation in review; do not extend the exception to any other route without updating this entry.

### Request-Level Guards — Loopback-Only, JSON-Only, Fail-Closed Secret Merge

The error-code provider routes (`/api/error-codes/*`, `gui/api-error-codes.ts`) reach third-party plugin code and the user's own stored secrets, over a server that binds every network interface (`server.listen(port, …)` passes no host — see Known Limitations §24) and serves no authentication. Three rules apply, together, to every route in this domain:

1. **Loopback-only.** Every route carries the `requireLoopbackRequest` guard (`gui/route-guards.ts`, run by `dispatchRoute` via `Route.guards` — §9). It checks three things, in order: `req.socket.remoteAddress` must itself be loopback (`127.0.0.0/8`, `::1`, or the `::ffff:`-mapped IPv4 form) — this is the primary, non-spoofable gate, since a client cannot forge which socket the OS handed the server; then `Host` must be a loopback hostname; then, when present, `Origin` must be a loopback hostname at the same port. Any failure is `ApiError('FORBIDDEN')`. The `remoteAddress` check stops a direct, non-browser LAN/network client (the GUI binds every interface, so `Host`/`Origin` alone are fully attacker-controlled on such a client); the `Host`/`Origin` checks stop a hostile web page's cross-origin `fetch` from a browser on the *same* machine, whose `remoteAddress` is genuinely loopback. Neither layer alone covers both attacker classes, and the response-only `Access-Control-Allow-Origin` header does nothing to stop either.
2. **JSON-only.** The two body-carrying routes (`PUT /api/error-codes/config`, `POST /api/error-codes/test`) additionally carry `requireJsonContentType`, rejecting a non-`application/json` body with `ApiError('UNSUPPORTED_MEDIA_TYPE')` (HTTP 415). Pair with `requireLoopbackRequest`, never as a substitute for it — a `Content-Type` check alone does not stop a non-browser client, which is not obligated to send a honest one.
3. **Fail-closed secret merge.** `POST /api/error-codes/test` is the one route in the server that combines a provider's stored secrets with client-supplied settings (`mergeSettingsForTest`, `src/error-codes/settings-schema.ts`). Stored secrets are merged into the tested settings **only when every non-secret field equals its stored value** — any other difference tests the incoming settings only (including any incoming secret), so a stored secret for one destination is never tested against a changed one.

**Anti-pattern:** adding a new error-code route without `requireLoopbackRequest`, or a `PUT`/`POST` one without `requireJsonContentType`, or implementing a settings merge for any future route that does not follow the fail-closed rule above.

**Task routes (`/api/tasks*`, `gui/api-tasks.ts`):** the same two guards apply to mutations, because they change the user's own data on a server with no authentication. `POST /api/tasks`, `POST /api/tasks/order` and `PATCH /api/tasks/:id` carry `requireLoopbackRequest` and `requireJsonContentType` (403 / 415); `DELETE /api/tasks/:id` carries `requireLoopbackRequest`. `GET /api/tasks` is deliberately unguarded, consistent with the other read routes. Task error messages never contain a filesystem path.

### Security Headers

All responses include:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'`

---

## 8. STDIO Discipline

- **`server.ts`**: May write to stdout (it runs as a standalone process, not an MCP server).
- **`api.ts`, `api-knowledge.ts`, `orchestrator-manager.ts`**: Never write to `process.stdout`. Diagnostics go to `process.stderr` only.
- **Rationale:** The MCP server communicates via stdout. Although the GUI is a separate process, handler files are shared — keeping them stdout-free prevents accidental protocol corruption if handlers are ever loaded in the MCP process.

---

## 9. Route Dispatch Ordering and Sub-Builder Composition

Routes in `server.ts` are declared in `buildRoutes()` and matched in declaration order by `dispatchRoute()`. `buildRoutes()` delegates to non-exported domain sub-builders — `buildConfigRoutes`, `buildOrchestratorRoutes`, `buildRepoRoutes`, `buildKnowledgeRoutes`, `buildModelRoutes`, `buildStoreRoutes`, `buildErrorCodeRoutes`, `buildProjectRoutes` — composed via spread. When adding a route, add it to the appropriate sub-builder; the spread ordering in `buildRoutes()` must not be changed, since it is what preserves the section ordering below. Each sub-builder receives only the closure variables its handlers require. The table is organized into three sections:

- **Section A** — Body-parsing routes (`PUT`, `PATCH`, `POST`). These routes use `readJsonBody()` and have no `noBody` flag.
- **Section B** — Keyword-specific body-free routes (`noBody: true`). Both active namespaced (`/:repo/:slug/keyword`) and deprecated flat (`/:slug/keyword`) variants live here. **Section B MUST precede Section C** — this is a load-bearing ordering constraint, not cosmetic. A Section C catch-all regex would shadow keyword-specific routes if declared first.
- **Section C** — Catch-all body-free routes (`noBody: true`). These match any remaining path shapes after Section B has had priority.

When adding new routes:

- More-specific patterns (keyword routes) must appear in **Section B** before the **Section C** catch-alls.
- All parameterised routes must use RegExp with **named capture groups** (e.g., `(?<slug>[^/]+)`) — positional groups are not permitted.
- Namespaced routes (`/:repo/:slug/...`) and legacy flat routes (`/:slug/...`) coexist within the same section — both are equally matched by `dispatchRoute()`.
- Route handlers conform to the `Route` interface defined in `server.ts`. `Route.method` is typed as the `HttpMethod` union (`'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'`) — not `string` — giving compile-time safety for route method values.
- A route may declare `guards?: readonly RouteGuard[]` (`RouteGuard = (req, port) => void`, `gui/route-guards.ts`). `dispatchRoute` runs them in array order after the route matches and before `readJsonBody`; a guard throws `ApiError` to reject. A route with no `guards` is unaffected — this field is purely additive.

---

## 10. Deprecated Route Convention

Legacy non-namespaced routes (e.g., `/api/projects/:slug`) are retained for backward compatibility and marked with `@deprecated` comments. Each deprecated route has a comment pointing to its namespaced replacement. These will be removed in the next major version.

---

## 11. Polling Convention

- Views that need live data set up polling via `Router._setPolling(fn, delayMs)`.
- The router **automatically clears** any active interval on route change.
- The `OrchestratorWidgets.renderLogPreview()` returns a cleanup function for component-level polling. Callers must wrap the push with `if (cleanup)` to defend against a null/undefined return (the current implementation always returns a function, but the guard is kept for contract safety).
- Default intervals: 3–5 seconds for active data, 30 seconds for stale checks.
- **In-place patch pattern (project-detail):** `renderProjectDetail` avoids full-page rebuilds on poll ticks by comparing a stable structure key (`_orchRunsStructureKey`) against the previous tick. If the structure is unchanged, only the status card's `innerHTML` is replaced (`_patchOrchStatusCard`). If the structure changed (new run, run completed, or first tick), a full `renderRunsList` is performed with scroll-position save/restore. See `data-flows.md §9` for details.

---

## 12. Error Handling Convention (Frontend)

- API errors are caught and displayed via `showError(container, message)`.
- Error objects have shape `{ code: string, message: string }`.
- `window.alert()` is used for action failures (kill, dismiss) where the page shouldn't navigate.
- `window.confirm()` gates destructive actions (kill, delete).

---

## 13. HTML Generation Convention

- Views build HTML as concatenated strings (not DOM manipulation).
- Set `container.innerHTML = htmlString` in one assignment.
- Use `escapeHtml()` for ALL user-provided text to prevent XSS.
- Never use `innerHTML` with unescaped user data.
- DOM event listeners (for buttons, forms) are attached AFTER innerHTML is set, using `querySelector` / `getElementById`.
- **Deliberate, documented exception:** `stale-check.js` and `setup-notices.js` build their banners with `document.createElement`/`textContent` instead of a concatenated HTML string. Both render server-supplied strings (version numbers, setup-notice titles/messages, build-failure output) directly into a persistent, route-change-surviving DOM region outside any view's `innerHTML` assignment — `escapeHtml()` + string concatenation would work just as safely, but DOM-building makes "never interpreted as markup" structurally true rather than reliant on remembering the escape call at every call site. Do not flag this as a convention violation in review; do not extend the exception to any view module without updating this entry.

---

## 14. Version Busting Convention

Script and stylesheet references in `index.html` use `?v=N` query parameters for cache busting:

```html
<script src="/api-client.js?v=N"></script>
```

When modifying a frontend file, increment its `?v=N` parameter in `index.html` to ensure browsers pick up the change.

---

## 15. Dual-Format Endpoint Pattern (`?format=structured`)

Some backend endpoints support a `?format=structured` query parameter to switch the response
between a plain-text format and a structured JSON format without breaking existing callers.

**Current endpoints using this pattern:**

| Endpoint | Without parameter | With `?format=structured` |
|----------|-------------------|---------------------------|
| `GET …/chunks/:filename/rendered` | `{ content: string }` — Markdown from `renderChunksToDialogue()` | `{ blocks: DialogueBlock[] }` — typed array from `renderChunksToStructured()` |

**Rules for this pattern:**

1. **Backward-compatible by default.** Omitting the parameter always returns the legacy format.
   Existing callers do not need to be updated.
2. **Format detection is via `URLSearchParams`.** Use
   `new URLSearchParams(qStr).get('format') === 'structured'` — do not parse manually.
3. **Only `format=structured` is a valid structured-mode value.** Any other value falls back to the
   default format; no error is returned for unknown values.
4. **New dual-format endpoints must document both response shapes** in `api-surface.md`
   (routes table row) and the corresponding data flow in `data-flows.md`.

---

## 16. Hot-Reload After Store Config Writes

Every write handler in `api-stores.ts` (`handleAddStore`, `handleImportStore`, `handleUpdateStore`, `handleRemoveStore`, `handleSetDefaultStore`, `handleReorderStores`) **must** call `reloadStoreContext()` after a successful `saveStoresConfig()`. This is mandatory — skipping it leaves the in-memory `StoreRouter` and `MultiStoreManager` stale while the on-disk `stores.json` has been updated, causing subsequent read/write operations to use the wrong store routing.

**`reloadStoreContext()` contract:**
- Calls `loadStoresConfig()` to re-read `stores.json` from disk.
- Constructs `new StoreRouter(config, { skipDirCreate: true })` — the `skipDirCreate` flag prevents `mkdirSync` from throwing when a store path is temporarily unavailable (unmounted drive, offline NFS). Directory creation is the responsibility of `handleAddStore`, not of the reload.
- Calls `setStoreContext(router, manager)` to overwrite the module-level singletons.
- Returns the new `StoresConfig | null` so callers can use it to build the response.

**Failure handling:** If `reloadStoreContext()` throws (unexpected I/O error), the write handler returns a 500. The config file was already saved — the client should retry the read (`GET /api/stores`) to get the current state.

**Test isolation:** Test suites that call `setStoreContext()` directly do not need to call `reloadStoreContext()`. The real-implementation tests for write handlers should verify that the in-memory context reflects the updated config after each mutation.

---

## 18. CSS Class Derivation From API Values Is Only Safe for Zod-Enum-Validated Fields

CSS class derivation from raw API values is only safe when the field is a Zod-enum-validated type. For non-enum fields, apply `escapeHtml()` or a whitelist map.

**Rationale:** The pattern `(field).toLowerCase().replace(/ /g, '_')` generates a CSS class string from a server-supplied value. If the field is a closed Zod enum, the server guarantees the value is one of a finite safe set — class injection is not possible. If the field is a free-form string (`z.string()`), a tampered ledger JSON (or a future schema relaxation) could insert arbitrary characters into a `class=""` attribute, enabling CSS injection or layout-breaking attacks.

**Anti-pattern:**
```javascript
// ❌ WRONG — open string field; output is injected into class="" without escaping
var cls = (someOpenStringField || '').toLowerCase().replace(/ /g, '_');
el.innerHTML = '<span class="badge ' + cls + '">…</span>';
```

**Correct patterns:**
```javascript
// ✅ OPTION A — field is a closed Zod enum (safe by schema contract)
// p.status is WorkPackageStatus — a Zod enum with a fixed value set
var cls = (p.status || '').toLowerCase().replace(/ /g, '_');

// ✅ OPTION B — whitelist map (safe for any field type)
var STATUS_CLASS = { READY: 'ready', IN_PROGRESS: 'in_progress', COMPLETE: 'complete', BLOCKED: 'blocked', CANCELLED: 'cancelled' };
var cls = STATUS_CLASS[p.status] || 'unknown';

// ✅ OPTION C — escapeHtml() before insertion (safe for any field type)
var cls = escapeHtml((someField || '').toLowerCase().replace(/ /g, '_'));
```

**Scope:** Applies to all client-side JavaScript in `gui/public/`. When adding new attribute values derived from API data, determine whether the field is enum-backed before using the raw-derivation pattern.

---

## 19. JSDoc Closure-Dependency Documentation for GUI Helpers

Every closure-scoped helper function in `gui/public/views/*.js` that reads or mutates variables from its enclosing scope MUST include a `Closure dependencies (from <parent>() scope):` JSDoc block listing each closed-over variable with a one-line description of whether it is read-only or mutated by this helper.

**Example:**
```javascript
/** Injects action buttons into the rendered table.
 *
 *  Closure dependencies (from renderOrchestrator() scope):
 *    `expandedIds`   — mutated; toggle clicks update row expansion state.
 *    `refreshQueue`  — read-only; called after Kill/Dismiss actions. */
function _bindQueueActions(container, entries) { /* ... */ }
```

**Rationale:** Vanilla JS files lack module-level imports that make dependencies visible. Without explicit documentation, future contributors cannot determine which outer-scope variables a helper depends on without reading the entire enclosing function.

**Scope:** Applies only to `gui/public/views/*.js` files (vanilla JS, no module system). TypeScript modules in `src/` use explicit imports and do not need this pattern.

---

## 20. API Client Methods That Reject on Server Error Must Carry `@throws` JSDoc

Any method in `gui/public/api-client.js` that can reject its returned Promise with a structured server error object MUST include a `@throws` JSDoc tag documenting the shape of that error:

```javascript
/**
 * @throws {{ code: string, message: string }} On non-ok response from the server.
 */
```

**Scope:** Applies to all methods in the Model Registry group (`getModels`, `saveModels`, `loadDefaultModels`), the Persona group (`getAssignments`, `updateAssignments`, `replaceAssignedModel`, `rebuildPersonas`, `getPersonas`), and any future API method that may reject with a structured error. Methods that never reject with a structured error object (e.g. methods that return `null` on 404) are exempt.

**Rationale:** `api-client.js` has no TypeScript types. Without `@throws` JSDoc, callers have no machine-readable signal that error objects carry `code` and `message` properties — critical for correct `catch` block handling. The tag is the only inline contract available in a plain-JS, no-build-step environment.

**Anti-pattern:**
```javascript
// ❌ WRONG — caller has no documented error shape
getModels: async function () { /* ... */ },
```

**Correct pattern:**
```javascript
// ✅ CORRECT — error shape is documented for callers and tooling
/**
 * @throws {{ code: string, message: string }}
 */
getModels: async function () { /* ... */ },
```

---

## 21. Handler Domain Split — One File per API Domain

Each API domain owns a dedicated handler module imported by `server.ts`. No handler code for these domains may be added to or remain in `gui/api.ts`.

| Module | Owns |
|--------|------|
| `gui/api-knowledge.ts` | `/api/knowledge*` handlers, `KnowledgeUpdateBodySchema`, `KnowledgeMoveBodySchema`, `KnowledgeListParams`, `parseKnowledgeId` |
| `gui/api-repos.ts` | `/api/repos*` handlers, `RepoCreateBodySchema`, `RepoUpdateBodySchema`, `RepoListItem`, `assertNoFolderNameConflicts` |
| `gui/api-stores.ts` | `/api/stores/*` handlers, their Zod body schemas, `StoreListItem` |
| `gui/api-models.ts` | Model registry and persona-assignment handlers |
| `gui/api-tasks.ts` | `/api/tasks*` handlers, `TaskCreateBodySchema`, `TaskUpdateBodySchema`, `TaskReorderBodySchema`, `parseTaskId`, `TaskListResponse` |
| `gui/api-error-codes.ts` | `/api/error-codes/*` handlers, `PutErrorCodeConfigBodySchema`, `TestErrorCodeProviderBodySchema`, `ProviderListItem`, `ErrorCodeConfigResponse`, `TestConnectionResponse` |

**Rationale:** `gui/api.ts` had grown into a maintenance liability. Extracting each domain into its own module isolates ownership and prevents drift back into `api.ts`. Each extracted module re-defines `validationError` locally (importing `ApiError` directly) rather than re-exporting it from `api.ts`.

**Implication for `gui/server.ts`:** Import domain handlers from their own module — never from `./api.js`. All routes are registered in the unified `buildRoutes()` table and dispatched by `dispatchRoute()`.

**Domain-specific notes:**

- **`POST /api/repos` returns 201, not 200.** This is intentional — correct REST practice for resource creation. All other mutation routes return 200. The 201 is set via the `statusCode: 201` field on the route entry and must not be changed.
- **`RepoCreateBodySchema` and `RepoUpdateBodySchema` are `@internal`.** They are exported so tests can construct validated shapes without duplicating schema logic. They are not a stable public API — keep them marked `@internal` when editing `api-repos.ts`.
- **Store route ordering:** literal-path routes (`/api/stores/import`, `/api/stores/order`, `/api/stores/conflicts`) MUST be registered before parameterized `:storeId` routes (`/api/stores/:storeId`, `/api/stores/:storeId/default`) to prevent shadowing.
- **`handleGetStoresEnriched` replaces `handleGetStores`.** `handleGetStoresEnriched(ledgerRoot)` returns `StoreListItem[]` enriched with `is_default`, `is_git`, and optional `ahead`/`behind` fields. Do not re-add a bare `handleGetStores` to `api.ts`.

**Anti-pattern:**
```typescript
// ❌ WRONG — domain handler in api.ts, or re-exported via api.ts
export async function handleListRepos(...) { /* in gui/api.ts */ }
```

**Correct pattern:**
```typescript
// ✅ CORRECT — handler in the dedicated module
// gui/api-repos.ts
export async function handleListRepos(...) { /* ... */ }

// gui/server.ts
import { handleListRepos } from './api-repos.js';
```

---

## 22. Path-Traversal Guards Must Come First

Every GUI API handler that accepts a path segment parameter must call its corresponding guard as the **first** statement (slug) or **second** statement (wpId), before any other processing.

| Guard | Parameter | Placement |
|-------|-----------|-----------|
| `assertSafeSlug(slug)` | project slug or repo name | 1st statement |
| `assertSafeWpId(wpId)` | work-package ID | 2nd statement (after `assertSafeSlug`) |

**Rejection criteria (both guards):** throws `ApiError` with code `NOT_FOUND` (HTTP 404) if the value is empty (`''`), contains a forward slash (`/`), or contains a double dot (`..`).

**Rationale:** Returning `NOT_FOUND` rather than `FORBIDDEN` on traversal attempts is intentional — it avoids leaking structural information about the server's file system, and is consistent with the standard "project not found" response.

**Implementation:** Both guards are module-private (not exported). They must not be bypassed or called after other parameter-dependent operations. `assertSafeSlug` in `gui/api.ts` delegates to `assertSafeSegment()` from `src/utils/path-validator.ts`; the copy in `gui/server.ts` still performs an inline `SAFE_SLUG_REGEX.test()` — see the core manifest's [Known Limitations](../../../../docs/agents/project-manifest/constraints-storage.md#known-limitations).

**Acceptance-criteria wording:** see [Path-Traversal Acceptance Criteria Use 404 Wording](../../../../docs/agents/project-manifest/constraints-testing.md#path-traversal-acceptance-criteria-use-404-wording).

---

## 23. GUI Port Convention — LIVE (3420) vs. DEV (3460)

The GUI server uses **port 3420** as its default. This port is reserved for the **LIVE workspace** — the installed production copy of the MCP server that agents use during active ledger workflows. When running the GUI from the **DEV workspace** (this repository, a feature branch, or any development build), always pass `--port 3460`:

```bash
# ✅ CORRECT — DEV workspace / feature branch
node scripts/run-gui.js -- --port 3460

# ✅ CORRECT — LIVE workspace (default; no flag needed)
node scripts/run-gui.js
```

**Rationale:** The LIVE and DEV workspaces can run simultaneously on the same machine. Without distinct ports, a DEV GUI process silently shadows the LIVE instance (or vice versa), causing agents mid-workflow to read stale or incorrect ledger data from the wrong server.

**Anti-pattern:**
```bash
# ❌ WRONG — launching a DEV GUI on the default port while LIVE is running
node scripts/run-gui.js   # collides with the LIVE instance on port 3420
```

**Port registry:**

| Port | Workspace | When to Use |
|------|-----------|-------------|
| 3420 | LIVE (production install) | Default; leave unset for the installed, workflow-active build |
| 3460 | DEV / feature branch | Always pass `--port 3460` when running from this repository |

---

## 24. Known Limitations

| Limitation | Impact |
|------------|--------|
| No hot reload (frontend) | Must manually refresh browser after frontend JS/CSS changes. |
| No TypeScript on frontend | No type checking for client-side code. |
| Single-threaded server | No worker threads; long handler blocking affects all requests. |
| No WebSocket | Polling-based updates only; no push notifications. |
| CORS locked to localhost | Cannot access from remote machines without modification. |
| Queue file locking gap | TypeScript uses atomic rename; Python uses `.run-queue.lock`. Concurrent writes could race (low risk). |
| No authentication | Local development tool; assumes trusted network. |
| GUI binds every network interface | `server.listen(port, …)` in `gui/server.ts` passes no host, so the server accepts connections on any interface, not just loopback — it relies on the error-code routes' own `requireLoopbackRequest` guard (§7) rather than on the socket binding itself. Binding to `127.0.0.1` was rejected (see the error-code-generator plan's "Rejected Approaches") because it would change every existing route's reachability, outside that plan's blast radius. |
| Markdown rendered without HTML sanitization | All markdown rendering (`work-package.js`, `project-detail-dialogues.js`, plan/synthesis views) passes content through `marked.parse()` without DOMPurify or equivalent. Acceptable because all rendered content is server-authored by MCP tools from agent pipelines. If the system ever accepts markdown from untrusted sources (user-submitted descriptions, external imports), a sanitization step must be added before rendering. User-authored Markdown (task text) is the exception: it must go through `SafeMarkdown` (§26). |

---

## 25. Config Tab Modules

The Configuration view (`views/config.js`) is a tab coordinator with no tabs of its own logic baked in beyond General — every other tab is a companion module loaded before `config.js` (see `index.html`'s script order). `config.js` holds a `CONFIG_TABS` array that is the single source of truth for which tabs exist and how to render, leave and reset each one; it is the only place tab buttons, tab-content dispatch and cross-module cleanup are defined. `config.js` never reads or writes another module's `cs*`/`mr*`/`pm*`/`ec*` fields directly — only through a descriptor's three functions (see below).

**Known tab modules — `CONFIG_TABS` descriptors:**

| Tab key | Module | Dirty tracking | `leave`/`reset` functions |
|---------|--------|-----------------|---------------------------|
| `general` | `config.js` itself | `configDirty.general` | No-op (General has no cached state to release) |
| `stores` | `config-stores.js` | Always `false` — immediate-write pattern, no batch save | `leave`/`reset` both map to `csResetState()` — always resets unconditionally |
| `personaModels` | `config-persona-models.js` | `configDirty.personaModels` | `leave: pmLeaveTab(discarded)` (resets only when `discarded`), `reset: pmResetState()` (always resets, calls `pmLeaveTab(true)`) |
| `modelRegistry` | `config-model-registry.js` | `configDirty.modelRegistry` | `leave: mrLeaveTab(discarded)` (resets only when `discarded`), `reset: mrResetState()` (always resets, calls `mrLeaveTab(true)`) |
| `errorCodes` | `config-error-codes.js` | `configDirty.errorCodes` | `leave`/`reset` both map to `ecResetState()` — always resets unconditionally |
| `tasks` | `config-tasks.js` | `configDirty.tasks` | `leave`/`reset` both map to `ctResetState()` — always resets unconditionally (increments `ctVisit`, removes the form listeners) |

Each descriptor is `{ key, label, render, leave, reset }`. `render(config, models, personas, assignments, stores)` populates `#config-tab-content` and wires its events (a tab ignores arguments it does not need); `leave(discarded)` runs when the tab-bar handler is about to switch away from this tab, after its `confirm()` guard (if the tab was dirty) has already run; `reset()` runs with no arguments from `renderConfigPage()` on every fresh page load. `configFindTab(key)` looks up a descriptor by key.

**Two `leave` semantics, by design:**

- **Always-reset** (Stores, Error Codes): these tabs' `render` arguments are not meaningfully stale across visits, so `leave` and `reset` are the same function and both unconditionally drop cached state.
- **Reset-only-on-discard** (Model Registry, Persona Models): these tabs' `render` arguments (`models`, `personas`, `assignments`) are *not* refreshed by `config.js` after a save — only the tab's own save handler updates its in-memory snapshot. Resetting unconditionally on every leave would re-initialise from the stale page-load arguments on return, discarding a successful save's effect. `leave(discarded)` therefore resets module state (and the visit-spanning edit/collapse state) only when `discarded` is `true`; `reset()` — used for a full page reload, where fresh server data is always about to replace whatever state existed — always resets by calling `leave(true)`.

**The integration points every tab module implements**, established by `config-stores.js` and confirmed again by `config-error-codes.js`, `config-model-registry.js` and `config-persona-models.js` (full detail: `api-surface.md`'s `configDirty` cross-module contract and the "Integration points a future tab module must follow" list under `config.js` — Internal Functions):

1. **`configDirty`** — add a boolean key to the literal in `config.js`; mutate it only from the owning tab module (never reassign the object — see §3's Global Namespace Pattern for why).
2. **`CONFIG_TABS` descriptor** — add `{ key, label, render, leave, reset }` to the array in `config.js`. `reset()` is called by `renderConfigPage()` on every fresh page load; pick the always-reset or reset-only-on-discard shape above depending on whether the tab's `render` arguments go stale after a save.
3. **Cleanup on tab switch** — the tab-bar click handler calls the left tab's `leave(discarded)` unconditionally, after the unsaved-changes `confirm()` guard (if it fired) has already decided `discarded`. This must run regardless of whether the guard's `confirm()` fired, so a user who leaves and returns to the same tab never accumulates duplicate event handling. An always-reset tab (`config-stores.js`'s `csClickHandler` guard, `config-error-codes.js`'s `ecCleanup()`) ignores the `discarded` argument; a reset-only-on-discard tab (`mrLeaveTab`, `pmLeaveTab`) branches on it.
4. **Lazy load** — a tab whose data is not part of the Configuration page's initial load fetches it itself, on first activation, inside its own render-entry function — never by adding it to `renderConfig()`'s `Promise.all`. `config-error-codes.js`'s `ecRenderTab()` is the reference implementation: it checks its own cached state (`ecProviders === null`) before deciding whether to fetch.
5. **Guard async callbacks with a visit token** — a tab module that fires requests (lazy load, save, test, rebuild) holds a monotonic token incremented by its `leave`/`reset` function (point 3). Every request callback captures the token before the request and returns early — in both `.then` and `.catch` — when it no longer matches, so a response that settles after the user left cannot write into the shared `#config-tab-content` or repopulate state that was just cleared. A flag that spans visits by design (`ecSaveInFlight`, `pmIsBuilding`) is still cleared by its own callback before the stale check, even when the response is stale. Reference implementations: `config-error-codes.js` (`ecVisit`), `config-stores.js` (`csVisit`), `config-model-registry.js` (`mrVisit`), `config-persona-models.js` (`pmVisit`), and `strategy.js`'s `refreshSeq`.

**Exception — calls to global GUI-shell state are never visit-gated:** `pmDoRebuild()`'s success callback calls `window.SetupNotices.refresh()` (guarded by the module's presence) immediately, *before* its own `pmVisit` staleness check — unlike every other statement in that callback. This is deliberate: `SetupNotices`'s `#setup-notices` banner is global GUI-shell state, not Persona-Models-tab state, so a stale `pmVisit` (the user left the tab) must not suppress it. Do not move this call below the `pmVisit` check, and do not generalise the pattern to any state inside `#config-tab-content` — only a call into a module outside the tab's own DOM subtree qualifies for this exception. See `data-flows.md` §17 for the full `SetupNotices` lifecycle.

---

## 26. User Markdown Goes Through SafeMarkdown

**Rule:** User-authored Markdown (for example task text) is rendered only through `SafeMarkdown.render()` / `SafeMarkdown.renderInline()` (`public/safe-markdown.js`), never through the global `marked.parse()` / `marked.parseInline()`.

- `SafeMarkdown` uses a private `marked.Marked` instance, so the global `marked` defaults (used by the plan, synthesis and dialogue views) are untouched.
- Raw HTML tokens are escaped, not emitted. `<script>` and `<img onerror>` input renders as visible text.
- Links render as anchors only for `http:`, `https:` and `mailto:` (checked after stripping control characters and whitespace), with `target="_blank" rel="noopener noreferrer"`. Any other scheme, including scheme-less and relative hrefs, renders the link text as plain label text with no anchor.
- Images never produce `<img>`; they render as a link under the same scheme rule, using the alt text as label.
- Code spans are escaped exactly once (no double escaping).
- If `marked` is absent, `render` falls back to escaped text with `<br>` line breaks.
- **Consumers must insert the output via `innerHTML` only, with no second decoding or escaping step.** Do not pass the result through `escapeHtml()` or re-parse it.
- Load order: `safe-markdown.js` must be loaded directly after `libs/marked.min.js` in `index.html`.
- Migrating the dialogue view (which still pre-escapes and uses the global `marked`) to `SafeMarkdown` is out of scope for the task-list work.

---

## 27. Task Colours Render Only Through Tokens and `.tc-{id}` Classes

**Rule:** Task colours are rendered only through the `--task-color-{id}` custom properties and the `.tc-{id}` dot classes in `public/styles.css`. JavaScript, inline styles and other CSS rules must not carry task colour hex values.

- The colour ids and their order come from the server's `TASK_COLOR_IDS`; the GUI applies `class="tc-{id}"` to a dot element and never a literal colour.
- Per-theme colour values live only in the `:root` and `[data-theme="dark"]` token blocks, so re-tuning a colour for a theme is a CSS-only change.
- See `ui-components.md` ("Task Colour Tokens") for the token and class list.

---

## 28. TasksModel Mirrors the Server and Is Held by Parity Tests

**Rule:** `public/views/tasks-model.js` (the `TasksModel` namespace) is pure ES5 with no DOM and no globals. The browser cannot import TypeScript, so it re-implements server logic: the comparator mirrors `compareTasks` (`src/schema/task.ts`); the status, store, tag and colour predicates mirror `matchesFilters` (`src/storage/task-collection.ts`); `normaliseTag`, `colorKey` and `PALETTE` mirror `normaliseTag`, `colorKey` and `TASK_COLOR_IDS`. A change to either side must change the other in the same change.

- `tests/gui/tasks-parity.test.ts` runs `TasksModel.visibleTasks` (empty search) and the server's `matchesFilters` + `compareTasks` over one fixture and requires the same ids in the same order, for every sort and for the status, store, tag and colour filters alone and combined.
- `tests/gui/tasks-palette-pin.test.ts` requires `PALETTE` ids to equal `TASK_COLOR_IDS` in order, a `--task-color-{id}` declaration in both theme blocks and a `.tc-{id}` rule in `styles.css` for every id, and `TasksModel.colorKey` to equal the server `colorKey`.
- **Search differs on purpose:** the client search is multi-term AND over text, `ticket_label` and tags; the server (`searchTasks`, `ledger_search_tasks`) is OR-ranked. The parity test therefore uses an empty search.
- Filtering, sorting and paging run client-side over the full list from `GET /api/tasks`, because cross-page `Alt+Up/Down`, cross-page arrow navigation and "shown on page N" need the whole ordered list.
- Equal priorities cannot be swapped, so `swapWithNeighbour` gives the task that must end up higher `priority + 1`; this relies on both sides agreeing on the tie-breaker.

**Anti-pattern:** editing the comparator, a predicate or the palette on one side only.

---

## 29. Popovers That Re-render Themselves Must Not Rely on a Live Click Target

**Rule:** a popover whose own click handler rebuilds its content (the Tasks colour palette in `filter` mode) detaches the clicked element before the click reaches the document-level outside-click closer. Such a popover must be protected by two independent guards:

1. **Stop propagation** in the popover's own click handler (`paletteClick` calls `e.stopPropagation()` first).
2. **Ignore detached targets** in the document closer: return early when `!document.documentElement.contains(e.target)`, since a target that left the DOM says nothing about where the user clicked.

- The closer closes the palette only for clicks outside `#palette`, the colour dots (`[data-act="color"]`) and the Colour filter button (`#f-color`).
- The palette lives inside `#tasks-root` (not `document.body`) so it disappears with the view; the document and window listeners are removed by `tasksRemoveGlobalHandlers()`.
- While a palette is open the `visibilitychange` refetch is skipped, and a re-render closes a `set` palette whose task is no longer on the page.

**Anti-pattern:** a closer that tests `contains` on the click target only, or a re-rendering popover that does not stop propagation.
