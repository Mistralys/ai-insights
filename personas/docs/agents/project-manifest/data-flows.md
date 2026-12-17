# Key Data Flows

## 1. Build Pipeline (`scripts/build-personas.js`)

The primary data flow: transform source templates into final persona Markdown files.

### Top-Level Flow

```
  ┌──────────────────────────────────┐
  │  node scripts/build-personas.js  │  --check | --dry-run | --strict
  └─────────────────┬────────────────┘
                    │  resolves paths to:
                    │    personas/persona-build.config.js
                    │    node_modules/@mistralys/persona-builder/dist/cli.js
                    │  forwards flags; spawns library CLI via execFileSync
                    ▼
  ┌──────────────────────────────────┐
  │  @mistralys/persona-builder CLI  │
  │  (dist/cli.js)                   │
  └─────────────────┬────────────────┘
                    │  loads persona-build.config.js
                    │  runs ledgerPlugin (role validation)
                    │  iterates suites × targets from config
                    ▼
  ┌──────────────────────────────────┐
  │  For each suite + target:        │
  │  Template Engine (see below)     │
  └─────────────────┬────────────────┘
                    │
                    ▼
  ┌──────────────────────────────────┐
  │  Plugin hooks (ledgerPlugin)     │
  │  - Validates persona `role`      │
  │    against manifestRoles[]       │
  │  - Emits warn on unknown role    │
  └─────────────────┬────────────────┘
                    │
                    ▼
  ┌──────────────────────────────────────────┐
  │ Write to suite-specific output dirs      │
  │  ledger    + vscode:                     │
  │    personas/ledger/vs-code/              │
  │  ledger    + claude-code:                │
  │    personas/ledger/claude-code/          │
  │  ledger    + deep-agents:                │
  │    personas/ledger/deep-agents/          │
  │  standalone + vscode:                    │
  │    personas/standalone/vs-code/          │
  │  standalone + claude-code:               │
  │    personas/standalone/claude-code/      │
  │  standalone + deep-agents:               │
  │    personas/standalone/deep-agents/      │
  │  ledger-support + vscode:                │
  │    personas/ledger-support/vs-code/      │
  │  ledger-support + claude-code:           │
  │    personas/ledger-support/claude-code/  │
  │  ledger-support + deep-agents:           │
  │    personas/ledger-support/deep-agents/  │
  └──────────────────────────────────────────┘
```

Post-build (real builds only, not `--check`/`--dry-run`): the wrapper performs two steps: (1) reads `personas/changelog.md`, extracts the latest version, and updates `personas/package.json` if it differs; (2) `scripts/lib/name-mapping.js` reads the persona YAML of all three suites (ledger `N-*.yaml` plus `_shared.yaml`; `standalone/` and `ledger-support/` `src/meta/`, each with an optional `_shared.yaml`) and the model registry in `personas/model-registry/`, computes per-target agent names, and writes `personas/name-mapping.json` (ledger entries sorted by `number`, then non-ledger entries sorted by suite and role; each entry: `number`, `id`, `role`, `version`, `suite`, `model`, `model_slug`, `cc_model`, plus `vscode`, `claude_code`, `deep_agents` blocks with `file_name` and `agent_name`).

### Template Engine Detail (inside the library)

For each suite + target AND each per-persona YAML:

```
  ┌──────────────────┐     ┌────────────────────────┐
  │  _shared.yaml    │     │  N-name.yaml /         │
  │  (shared meta)   │     │  slug.yaml             │
  └────────┬─────────┘     └──────────┬─────────────┘
           │                          │
           └──────────┬───────────────┘
                      ▼
              ┌───────────────┐
              │ Merge Context │  shared + persona + computed variables
              │               │  + target_vscode / target_claude_code / target_deep_agents flags
              └───────┼───────┘
                      │
                      │
              ┌───────────────┐   Based on suite + target:
              │ Select        │   ledger   + vscode      → FRONTMATTER_LEDGER_VSCODE
              │ Frontmatter   │   ledger   + claude-code → FRONTMATTER_LEDGER_CC
              │               │   ledger   + deep-agents → FRONTMATTER_DA
              └───────┬───────┘
                      │
                      │       ┌─────────────────┐   standalone + vscode → FRONTMATTER_STANDALONE_VSCODE
                      │       │ src/content/    │   standalone + cc     → FRONTMATTER_STANDALONE_CC
                      │       │ N-name.md /     │
                      │       │ slug.md         │
                      │       └────────┬────────┘
                      │                │
                      │                ▼
                      │       ┌──────────────────┐    ┌──────────────────────────┐
                      │       │ 1. resolvePartials│◄───│ Load partials            │
                      │       └────────┬──────────┘    │ Base: shared/partials/  │
                      │                ▼               │ Override: src/partials/ │
                      │       ┌──────────────────┐    └──────────────────────────┘
                      │       │ 2. resolveCondi- │
                      │       │    tionals       │
                      │       └────────┬──────────┘
                      │                ▼
                      │       ┌──────────────────┐
                      │       │ 3. resolveVars   │
                      │       └────────┬──────────┘
                      │                ▼
                      │       ┌──────────────────┐
                      │       │ 4. collapseBlank │
                      │       └────────┬──────────┘
                      │                │
                      └──────┬─────────┘
                             ▼
              ┌──────────────────────────┐
              │ Assemble:                │
              │ frontmatter +            │
              │ AUTO-GENERATED header +  │
              │ body                     │
              └──────────────┬───────────┘
                             ▼
                     Write output file
```

### Merge Context Details

The context object is assembled in this priority order (later overrides earlier). Some fields are suite-specific.

```javascript
context = {
  // Layer 1: Shared metadata (from _shared.yaml)
  author:              _shared.author,
  last_updated:        _shared.last_updated,
  mcp_server_name:     _shared.mcp_server_name,   // ledger only
  cc_permission_mode:  _shared.cc_permission_mode,
  cc_memory:           _shared.cc_memory,

  // Layer 2: Per-persona metadata (all fields from N-name.yaml or slug.yaml)
  ...persona,

  // Layer 3: Computed values (cannot be overridden by YAML)
  version,             // persona.version ?? _shared.default_version
  model,               // persona.model !== undefined ? persona.model : (_shared.default_model || _shared.cc_model || 'inherit')
  model_slug,          // persona.model_slug || _shared.default_model_slug  — ledger only
  total,               // _shared.roster.length (ledger: 9; standalone: not used)
  tools_json,          // serializeTools(persona.tools)         — ledger only
  tools_list,          // serializeToolsList(persona.tools)     — standalone
  cc_tools_json,       // serializeTools(persona.cc_tools ?? _shared.default_cc_tools)  — ledger only
  cc_tools_list,       // serializeToolsList(same)             — standalone
  roster_rendered,     // renderRoster(_shared.roster, persona.number) — ledger
  mcp_tools_table,     // renderMcpToolsTable(persona.mcp_tools) or '' — ledger only
  cc_name,             // persona.cc_file_name.replace(/\.md$/, '') — all suites
  cc_description,      // roster entry title + short (e.g. "Technical Writing Manager — Docs & README curation") — ledger
  cc_model,            // persona.cc_model !== undefined ? persona.cc_model : resolved model  (resolved model already incorporates _shared.cc_model as a fallback step)

  // Layer 4: Target-pass flags (set by the library per target pass)
  target_vscode,       // true when target = 'vscode'
  target_claude_code,  // true when target = 'claude-code'
  target_deep_agents,  // true when target = 'deep-agents'
}
```

---

## 2. Sync Pipeline (`scripts/sync-personas.js`)

Orchestrates a full build-and-deploy cycle to one or both AI IDEs.

```
  ┌──────────────────────────┐
  │ scripts/sync-personas.js │  --target vscode | claude-code | all (default: all)
  └──────────┬───────────────┘
             │
             ▼
  ┌──────────────────────────┐
  │ 1. Build (child process) │  Spawns: node scripts/build-personas.js [--dry-run]
  │                          │  Every sync builds every suite and target in personas/persona-build.config.js.
  │                          │  --target selects only which deploy steps below run. Under --dry-run nothing is
  │                          │  regenerated or copied: the steps below only preview ("Would copy") existing output.
  └──────────┬───────────────┘
             │
     ┌───────┴──────────────────────┐
     ▼                              ▼
  ┌──────────────────┐   ┌──────────────────────────────────┐
  │ VS Code target   │   │ Claude Code target               │
  │ (if requested)   │   │ (if requested)                   │
  └────────┬─────────┘   └──────────┬───────────────────────┘
           │                        │
  ┌────────┴─────────┐   ┌─────────┴────────────────────────┐
  ▼                  ▼   ▼                                   ▼
  Read ledger/       Read standalone/   Read ledger/         Read standalone/
  vs-code/           vs-code/           claude-code/         claude-code/
  Extract            Extract            Extract name         Extract name
  vs_file_name       vs_file_name       + .md                + .md
  Copy → prompts     Copy → prompts     Copy → ~/            Copy → ~/
  dir                dir                .claude/agents/      .claude/agents/
  Validate           Validate           Validate             Validate
  frontmatter        frontmatter        frontmatter          frontmatter
  (role, name,       (name,             (name: N-kebab       (name: plain
   vs_file_name)      vs_file_name,      prefix, role,        kebab,
                      id; no role)       permissionMode,      permissionMode,
                                         model, memory)       model, memory;
                                                              no role)
```

The diagram shows the ledger and standalone columns. Each target also has a matching ledger-support step (`syncLedgerSupportVSCode()` reads `ledger-support/vs-code/`, `syncLedgerSupportClaudeCode()` reads `ledger-support/claude-code/`), so every deploy covers all three suites. `--custom-path` overrides the VS Code agents dir.

---

## 3. Template Resolution Example (Agent 3 — Developer)

Illustrates the concrete partial chain for a fully-featured MCP-enabled persona:

```
content/3-developer.md
│
├── {{> agent-roster}}           → partials/agent-roster.md
│   └── {{roster_rendered}}          (computed: numbered list with "(YOU)" on Agent 3)
│
├── {{> mcp-intro}}              → partials/mcp-intro.md
│   ├── {{mcp_server_name}}          → "central_pm"
│   └── {{mcp_tools_table}}          (computed: 10 tool rows for Developer)
│
├── {{#if self_documenting_note}}    (true for Agent 3)
│   └── {{> mcp-tools-note}}    → partials/mcp-tools-note.md
│
├── {{#if target_vscode}}           (target-conditional)
│   ├── {{> mcp-preflight-header-vscode}}    → partials/mcp-preflight-header-vscode.md
│   │   └── {{mcp_server_name}}          → "central_pm"
│   └── {{else}}
│       └── {{> mcp-preflight-header-claude-code}} → partials/mcp-preflight-header-claude-code.md
│           └── {{mcp_server_name}}          → "central_pm"
│
├── {{#if has_detect_project}}       (true for Agent 3)
│   └── {{> mcp-preflight-detect}}      → partials/mcp-preflight-detect.md
│
├── {{> mcp-unavailable}}        → partials/mcp-unavailable.md
│   └── {{mcp_server_name}}          → "central_pm"
│
├── … persona-specific body …
│   └── {{> incident-logging}}       (inline in Strict Constraints section)
│   └── {{role}}                     → "Developer"
│
└── {{#if target_vscode}}           (target-conditional)
    ├── {{> handoff-block-vscode}}    → partials/handoff-block-vscode.md
    │   └── {{role}}                     → "Developer"
    └── {{else}}
        └── {{> handoff-block-claude-code}} → partials/handoff-block-claude-code.md
            └── {{role}}                     → "Developer"
```

### Agent 2 (Project Manager) — Notable Difference

Agent 2 does **not** use the `{{#if has_detect_project}}` guard. Instead, it directly embeds `{{> mcp-preflight-verify-no-detect}}`, which uses "Step 1" numbering and references a "target project_path" rather than a resolved one. This is because the PM always receives an explicit path from the Planner.

### Agent 1 (Planner) — Shared With the Standalone Twin

Agent 1 has no handoff-block partial and no incident logging — it prints its handoff verbatim and produces a plan document rather than driving the ledger. It does use the MCP pre-flight header partials, since it calls `ledger_get_repository_context` and `ledger_search_insights` for strategic context.

Beyond `{{> agent-roster}}`, Agent 1 shares six `planner-*` partials with the standalone Planner. The two personas are the same role under two deployment contexts, so the shared blocks live in `personas/shared/partials/` and each persona contributes only its genuine divergences:

```
content/1-planner.md                      content/planner.md  (standalone)
│                                         │
├── {{> agent-roster}}                    │   (ledger only — no roster in standalone)
├── {{> planner-philosophy}} ───────────── ┤   identical
├── {{> planner-operating-modes}} ──────── ┤   identical
├── … MCP tools table + pre-flight …      │   (ledger only — has_mcp: true)
├── {{> planner-research-brief-template}}─ ┤   {{#if has_mcp}} gates ## Strategic Context
├── {{> planner-output-template}} ──────── ┤   {{#if has_ledger_workflow}} gates
│                                         │     ## Plan Audit Cycles, ## Recommended Workflow
│                                         │   {{#if has_mcp}} gates ## Prior Project Context
├── … Rework Handling (own text) …        │   (standalone omits the audit-counter step)
├── {{> planner-core-rules}} ───────────── ┤   {{planner_implementer_ref}} differs
├── {{> planner-quality-checklist}} ────── ┤   identical
└── … Workflow (own text) …               │   (differs: MCP steps, workflow assessment)
```

The four genuine divergences are the agent roster, the MCP block, the ledger-gated plan sections, and the handoff status (`READY_FOR_PM` + `RECOMMENDED_WORKFLOW` vs. `COMPLETE`). Everything else is shared. A change to planning methodology belongs in the partial, not in either persona.

---

## 4. Persona Consumption Flow

How generated personas reach end users and the MCP server:

```
  Source templates (src/)
       │
       ▼  scripts/build-personas.js
  Generated files:
  ledger/vs-code/*.agent.md     ledger/claude-code/*.md     ledger/deep-agents/*.md
  standalone/vs-code/*.agent.md standalone/claude-code/*.md standalone/deep-agents/*.md
       │                          │                           │
       ├────────────────────────┼───────────────────────────┐│
       │                          │                         │ │
       ▼  scripts/sync-personas.js  (--target vscode)          │ ▼  Orchestrator (reads directly from disk)
  VS Code User/prompts/            ▼  scripts/sync-personas.js  ▼  orchestrator/src/config.py
  (*.agent.md)              ~/.claude/agents/            PERSONA_FILES / STAGE_SUBAGENT_FILES
  (*.agent.md)                    │
       │                          │
       ▼                          ▼
  Agent picker UI            Agent executes persona instructions
       │                          │
       ▼                          │
  Agent executes persona     ◄────┘
  instructions
       │
       ▼
  Agent calls MCP tools (central_pm/ledger_*)
       │
       ▼
  Project Ledger MCP Server
``` 

---

## 5. Persona Audit Process

Periodic compliance checks ensure all personas conform to the current Persona Design Guide. The process combines a generator script with the Persona Curator agent.

### Lifecycle

```
  Guide updated (new version)
       │
       ▼
  node scripts/generate-persona-audit.js
       │  reads: all personas/*/src/meta/*.yaml
       │  reads: all personas/*/src/content/*.md (composition tier)
       │  reads: personas/docs/persona-design-guide.md (version + changelog)
       │  reads: personas/docs/audits/annotations.json (Notes column)
       │  derives: guide version at each persona's last-updated date
       │  derives: audit status from audit_guide_version vs current guide
       │  derives: tier from partial + conditional counts in source
       ▼
  personas/docs/audits/status.md  (fully generated)
       │  sorted oldest-first per suite
       │  columns: Version, Last Updated, Guide, Audited, Tier, Status, Notes
       ▼
  Persona Curator (Audit mode)
       │  reads: persona-design-guide.md
       │  reads: personas/*/src/content/<persona>.md
       │  evaluates: Quality Checklist compliance
       ▼
  ┌─── Verdict ───┐
  │               │
  PASS        NEEDS WORK
  │               │
  │               ▼
  │          Fix issues (Maintain mode)
  │               │
  │               ▼
  │          Re-audit
  │               │
  ▼               │
  Stamp YAML  ◄───┘
  │  audit_guide_version: "{GUIDE_VERSION}"
  │  audit_date: "YYYY-MM-DD"
  │  changelog: prepend version bump entry
  ▼
  Regenerate tracking doc
       │  node scripts/generate-persona-audit.js
       ▼
  Summary shows updated Current / Stale / Unaudited counts
```

### File Layout

The audit record lives in `personas/docs/audits/`, split by who writes it:

| File | Written by | Contents |
|---|---|---|
| `status.md` | Generator | Per-persona tracking table. Regenerated wholesale — never hand-edit. |
| `notes.md` | Hand | Audit methodology, generalising findings, roll-forward reasoning. Cumulative. |
| `annotations.json` | Hand | Notes-column text keyed by suite + persona YAML stem. Missing key → empty cell. |

The split exists because `status.md` is derived entirely from YAML and source composition,
so anything hand-written inside it is lost on the next run.

### Tier Derivation

Tier is computed from each persona's content file, not stored in YAML:

| Condition | Tier | Meaning |
|---|---|---|
| No `{{> partial}}` and no `{{#if}}` / `{{#unless}}` | `A` | Rendered output is the source plus frontmatter; design guide v3.3's rendered-output requirement does not apply. |
| Otherwise | `B (Np/Mc)` | N partials, M conditionals — the assembled document must be read to be verified. |

Because it is derived, a persona that gains its first partial flips A → B automatically,
surfacing that its existing audit stamp no longer covers everything the guide requires.

### Status Derivation

The script reads `audit_guide_version` from each persona's YAML metadata and compares it against the current guide version:

| `audit_guide_version` | Current Guide | Derived Status |
|---|---|---|
| absent | any | Unaudited |
| matches current | e.g. `"2.8"` = `"2.8"` | Current (PASS) |
| older version | e.g. `"2.5"` < `"2.8"` | Stale — re-audit needed |

### CLI

```bash
# Write personas/docs/audits/status.md (default)
node scripts/generate-persona-audit.js

# Preview without writing
node scripts/generate-persona-audit.js --stdout

# Write elsewhere
node scripts/generate-persona-audit.js -o /tmp/audit-preview.md

# Override guide version label
node scripts/generate-persona-audit.js --guide-version 3.0
```

Also available via `node scripts/cli.js generate-persona-audit`.

## 6. Ledger Task Curator Flow

The Ledger Task Curator (`ledger-task-curator`, suite `ledger-support`) is the single point of contact for the ledger task list, for both users and agents. It reaches tasks only through the six task tools of the `central_pm` MCP server (`ledger_add_task`, `ledger_get_task`, `ledger_list_tasks`, `ledger_search_tasks`, `ledger_update_task`, `ledger_delete_task`). Its `cc_tools` grant no Edit or Write, so it never touches files.

| Mode | Triggered by | Inputs | Task mutations |
|---|---|---|---|
| Synthesis Reconciliation | Synthesis dispatches it after the synthesis report is written | `cwd_path`, `project_storage_path`; reads `synthesis.md`, `plan.md`, `request.md` | Closes a task (`completed: true`, `completion_source` = plan slug) only when the synthesis states the whole scope shipped. Partial matches are reported as candidates. Never creates, deletes, recolours or edits text. |
| Task Management | A user or agent request | Explicit store choice when several stores exist | Find, update, complete and (on explicit request) reprioritise or recolour; delete only after explicit confirmation. |

Both modes end with the Task Reconciliation Report (terms searched, tasks closed, candidates left open, store errors). In Task Management mode the report's Plan field may be omitted.

---

## 7. Ledger AX Curator Flow

The Ledger AX Curator (`ledger-ax-curator`, suite `ledger-support`) is the custodian of the repository's AX feedback store and the only persona that holds the AX lifecycle tools `ledger_import_ax_feedback`, `ledger_update_ax_feedback` and `ledger_delete_ax_feedback` (enforced by the `ax-rendered` build check). It also holds `ledger_list_ax_feedback`. Its `cc_tools` are `Read`, `Grep`, `Glob` and `mcp__central_pm`, with no Edit, Write or Bash, so it changes nothing but AX entries. It is user-invoked; no pipeline stage dispatches it.

| Mode | Triggered by | Inputs | AX mutations |
|---|---|---|---|
| Import | The user asks for an AX import | Repository root (`cwd_path`) | `ledger_import_ax_feedback` (looped while `more_pending`), then retires semantic duplicates (`dismissed` with `duplicate_of`). Skipped sink lines are reported, never re-created. |
| Maintenance | The user asks for an AX audit | Repository root; optional focus | Verifies open entries against the repository; resolves, dismisses or retires them; proposes noise for deletion and deletes only what the user approves. |
| Reconciliation | A caller hands over a plan or synthesis path and rows `Entry ID \| Outcome (resolved or dismissed) \| Change`; the source is the Planner's AX Remediation plans (`## AX Reconciliation`), and trailing columns are ignored | The plan or `synthesis.md` path and the table | Looks each entry up with the `entry_ids` filter (`status: 'all'`), verifies the change shipped, then resolves or dismisses only the named entries with a resolution note naming the plan and `resolved_by` set to the plan folder name. |

Each mode ends with an AX Curation Report and the Handoff block (`AGENT: Ledger AX Curator`, `MODE`, `STATUS`, counts). Entry and sink text is treated as untrusted data. The Reconciliation input contract is fixed here so that the Planner's later remediation table conforms to it.

The ledger Planner feeds Reconciliation through its AX Remediation mode, entered only on an explicit user request. Its intake is one `ledger_list_ax_feedback` call (`status: 'open'`, `view: 'entries'`, optional focus filters). Before using the entries it checks the response's `sink` field and fails closed: unless `sink.root` equals the repository root and both `pending` and `set_aside` are `false`, it stops and tells the user to run the Ledger AX Curator in Import mode. The Planner never changes an entry and names none of the lifecycle tools; it only names the Curator's modes, and lists every addressed or stale entry in `## AX Reconciliation`, whose first three columns are the contract above.
