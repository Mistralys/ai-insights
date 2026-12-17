# Project Ledger MCP Server - Changelog

## v2.15.0 - **WIP; UNRELEASED**

**Agents' AX feedback is now persisted instead of living only in chat.** Five new tools record,
list, update, delete and import the `## AX Feedback` reports, kept per repository.

- Tools: Added `ledger_add_ax_feedback` to record one AX feedback report per session.
- Tools: Added `ledger_list_ax_feedback` with aggregates by category, severity, status and agent.
- Tools: Added `ledger_update_ax_feedback` and `ledger_delete_ax_feedback` for batch lifecycle changes.
- Storage: AX feedback lives in a repository-level `.ax-feedback/` store, separate from projects.
- Tools: Added `ledger_import_ax_feedback`, which idempotently imports the standalone AX sink file into the store and is safe to re-run after an interruption.
- Tools: `ledger_update_ax_feedback` accepts `duplicate_of` to retire entries as duplicates of a surviving entry.
- Tools: `ledger_delete_ax_feedback` now also reports `duplicate_pointers_cleared`.
- Tools: Help documentation added for all five tools.
- Tools: `ledger_list_ax_feedback` gains an `entries` view, category/severity/agent/entry-id/`resolved_by` filters, `limit`/`offset` paging, a read-only `sink` status, and per-entry `duplicate_count`, `duplicate_ids` and `distinct_agents`.
- Tools: `ledger_update_ax_feedback` accepts `resolved_by`, the plan name of the plan that closed the entries.

## v2.14.0 - Pipeline Stage Correction, Derived Tool Registry and Completed Help (Breaking-XS)

**A work package's stage list can now be corrected in place by the Project Manager.** Every
registered tool now has complete help documentation, and a gap that let three tools skip schema
validation is closed. A start refused by the rework limit now leaves a record, so a headless run
can act on it.

- Tools: Added a PM-only tool to correct a work package's stage list, guarding completed work.
- Tools: A start refused by the rework limit now persists the counter that tripped it.
- Tools: The Project Manager review payload names the limited stage and its rework count.
- Tools: Derived tool registry replaces the hand-maintained list, closing a schema-validation gap.
- Tools: Completed help documentation for four previously undocumented tools.
- Tools: Starting work now ignores auto-cancelled prerequisite runs, like starting a pipeline.
- Tools: All PM-only admin tools now reject other callers before any I/O.
- Security: Upgraded zod to v4, fixing a memory exhaustion advisory.
- Runtime: Node.js 26 is now the minimum version.
- Runtime: Upgraded Vitest to 5.1, closing its dependency advisories.
- GUI: Repository API validation errors now name the failing field.
- Tests: Added suites that fail when a tool lacks help or schema coverage.
- Tests: Added parity and PM-guard coverage for the start tools and PM-only tools.
- Docs: Workflow specification describes the new tool and rework-limit handling.
- Docs: Workflow specification: repaired 15 broken cross-references.
- Docs: Manifest, agent guide and testing guidance updated for the new tool, registry and zod 4.

### Breaking Changes

Node.js 26 is now the minimum version (`engines.node >=26`). Upgrade your local Node.js; no code
changes are needed.

## v2.13.0 - Task Tools and Name Mapping Tolerance

**Agents can now add, find, update and delete tasks through six new MCP tools.**
Tasks are kept per store, with colours, tags, ticket references and sorting. The server and
GUI also keep running when the persona name mapping is missing.

- Tasks: Added six tools to add, get, list, search, update and delete tasks.
- Tasks: Tools take an optional store id; an unknown id is an error listing the valid ones.
- Tasks: Lists and searches default to open tasks and report any stores they skipped.
- Tasks: Tasks can be given a colour; lists can be filtered by colour or by no colour.
- Tasks: Added ticket references (number or QUEUE-number) with labels and links; http/https only.
- Tasks: Added storage and input schemas, colour palette, tags and sorting.
- Storage: Each store keeps its own task file; an unreadable file is reported, never overwritten.
- Config: The name-mapping file is no longer tracked in Git and reloads live if missing.
- GUI: Added a Tasks tab to browse, search, filter, sort, create, edit and delete tasks.
- GUI: Added a Configuration > Tasks tab for the ticket base URL, default queue and page size.
- GUI: A banner offers a one-click "Build personas" when persona build output is missing.
- CLI: `setup` detects and repairs missing persona build output.

## v2.12.0 - Pluggable Error-Code Allocation

**Agents can now request a real error-code base number instead of guessing one.**
Allocation runs through a configurable provider, with two built-in providers and support for
third-party plugins. Any provider, network or configuration failure falls back to a logged
temporary code, and agents can list the temporary codes still outstanding.

- Tools: Added error-code generation and temporary-code listing tools.
- Providers: Added built-in file and Errorcode Incrementor providers, plus plugin support.
- Providers: Failures fall back to a logged temporary code instead of an error.
- Providers: Fixed the connection test consuming a code and corrupt counters restarting the sequence.
- Providers: Counter names such as `__proto__` are stored like any other name.
- Providers: The error-code data folder resolves the same for tools and GUI on every platform.
- Storage: A corrupt temporary-code log is repaired in place; numbering continues with a warning.
- Storage: Temporary-code file is owner-only, and concurrent writers no longer clash.
- Config: The temporary prefix must be 1–6 digits; invalid values fall back to 777.
- Plugins: Symlinked plugins are followed; a dangling link is reported as a load error.
- Plugins: A failing or hanging plugin (10 s timeout) no longer blocks startup.
- GUI: A rejected config save names the failing field and why, without echoing your input.
- GUI: A slow response from a tab you left no longer overwrites the tab you're on.
- GUI: Persona Models and Model Registry keep their data when you leave the tab and return.
- GUI: The Error Codes tab ignores a second save while one is pending and warns after a repair.
- Docs: Tool help, manifest and README document both tools and the temporary-code format.

## v2.11.0 - Outcome Summaries and Stricter Chain Validation

**A work package whose verifier stage cannot be fixed now fails at creation, not at run time.**
Agents can also supply the project outcome summary themselves, and artifact-declaration
warnings now follow each pipeline type's policy.

- Tools: Work package creation rejects chains where a verifier has no stage able to fix it.
- Tools: Standalone import and synthesis refresh accept an agent-supplied outcome summary.
- Tools: Artifact-declaration warnings now follow each pipeline type's policy.
- Tools: Reviewer, Release Engineer and Documentation may declare an empty modified-files list.
- Tools: Unmatched acceptance-criteria updates now surface in the result and leave an audit comment.
- Tools: Synthesis refresh no longer clears a stored summary it cannot replace.
- Tools: Outcome summaries are found under level-2 and level-3 headings anywhere in synthesis.md.
- Tools: Agent registry looks for agents in the shared persona deploy folder.
- GUI: Obsolete persona model assignments show a banner with an option to remove them.
- GUI: Saving persona model assignments now names every unknown persona.
- Docs: Tool help, manifest and workflow specification describe the new rules.

## v2.10.1 - Synthesis Updates for Every Runner

`ledger_update_synthesis` no longer requires the `standalone` runner — any COMPLETE project
tracked by the ledger (standalone, claude-code, or orchestrator) can now have its outcome
summary and archived synthesis.md refreshed after synthesis.md is edited post-archival. The
90-day staleness guard and all other guards are unchanged, and the update path still never
writes the project's `runner` field.

- Tools: Removed the standalone-only runner guard from `ledger_update_synthesis`.
- Docs: Updated the tool description and help text to describe the runner-agnostic behavior.
- Docs: `ledger_update_synthesis` parameter descriptions no longer call the target a standalone plan folder — these are the hints an agent sees at call time. `ledger_import_standalone`'s own descriptions still say standalone, which remains correct.
- Tests: Replaced the runner-rejection test with coverage proving a non-standalone project
  updates successfully and its `runner` value is left untouched.

## v2.10.0 - Active Duration Tracking & Numeric Input Tolerance

Project duration now reflects actual active work instead of wall-clock time, and several
tool and GUI inputs are more forgiving of string-encoded numbers, fixing failures some
clients hit when passing numeric values as strings.

- Tools: Numeric parameters like confidence, limit, and offset now accept string-encoded values.
- Tools: Confidence values are now validated to stay within the 0–1 range.
- GUI: Duration displays now show active work time instead of wall-clock, moved to a tooltip.
- GUI: Editing a knowledge entry now accepts a string-encoded confidence value.
- Scripts: `backfill-duration` now also backfills active time and pipeline run counts.
- Docs: Updated tool help and the manifest with the newly accepted input formats.

## v2.9.0 - Curated Project Titles

**Projects can now carry an agent-curated display title, replacing slug-derived title-casing
with a human-readable name curated by the agent that creates or imports the project.**

- Tools: Added a `title` parameter to project init and import tools for curated display names.
- Schema: Title and summary fields now trim surrounding whitespace before validation.
- GUI: Fixed the Model Registry save button becoming unresponsive.
- Tests: Expanded lifecycle and standalone-import coverage for the new title field.

## v2.8.0 - Multi-Store Ledger and Observation Routing

**This release introduces the multi-store storage layer, allowing users to register multiple
ledger roots for cross-device sync via the new Stores GUI tab.** Knowledge insight IDs are
migrated from integers to UUID v4. Observations can now include a `loc` field pointing to the
affected file or module, enabling the insight channel consolidation in ledger personas.

- Storage: Added multi-store layer with store router, registry, manager, and cross-store
  undeclared repo scanning.
- Storage: Centralized project-directory discovery shared across all tools and scripts.
- GUI: Added Stores CRUD tab with hot-reload backend for managing store configurations.
- GUI: Multi-store API handlers for repositories and knowledge operations.
- GUI: Sortable repository list, project filter, breadcrumb navigation, and modal dialogs.
- GUI: Fixed Windows path handling in project resolution.
- Schema: Added `duration_ms` to project metadata; auto-computed on synthesis and import.
- Knowledge: Migrated insight IDs from integers to UUID v4; fixed multi-store pagination.
- Tools: Added `ledger_ping` health-check tool.
- Tools: Added `title` and `description` fields to work packages.
- Tools: Added optional `loc` parameter to `ledger_add_observation` for file/module context.
- Tools: Added `insight_pipeline_type` to the observation routing model.
- Tools: Removed `work_package_file`; sorted repositories in list responses.
- Tools: Fixed release engineering PASS routing stalling on multi-stage pipelines.
- Tools: Standalone imports optionally archive `usage-scenarios.md`.
- Tools: `ledger_get_next_action` now includes `plan_path` in every JSON response.
- Scripts: Added `backfill-duration` command for populating duration on existing projects.
- Tests: Added coverage for multi-store, duration, knowledge pagination, import flows,
  and `loc` field persistence on observations.

## v2.6.0 - Project Summary Field and Structured Dialogues

**This release adds `project_summary` to lifecycle tools, displaying it as a synopsis on the
project detail page.** The dialogue chunk renderer gains structured format support, enabling
richer output in work-package panel views.

- GUI: Extended chunk renderer with structured format support for improved dialogue output.
- GUI: Project detail page shows a synopsis from `project_summary` when set.
- GUI: Updated styles and dialogue views to support the new rendering modes.
- Tools: Added `project_summary` parameter to project init and import tools.
- Schema: Added `project_summary` to project metadata and root index schemas.
- Tests: Added coverage for structured format routing, dialogue rendering, and project summary.

## v2.5.0 - Synthesis Update Tool and Dialogue Renderer
- Tools: Added `ledger_update_synthesis` to refresh archived synthesis after post-import edits.
- Tools: Guarded by status check, runner check, and 90-day staleness window.
- GUI: Introduced `renderChunksToDialogue()` for chat-style WP chunk panel rendering.
- GUI: Extracted chunk-accumulation logic into standalone `chunk-accumulator.ts` module.
- GUI: Fixed tool call list not rendering in the orchestrator run log view.
- Dependencies: Updated packages to resolve security warnings.

## v2.4.1 - Insight Search
- Tools: Added multi-term support to searching insights.

## v2.4.0 - Standalone Import and Project Dialogues
- Tools: Added `ledger_import_standalone` to import standalone plan folders into the ledger.
- Tools: Added synthesis log parser for extracting structured data from standalone run logs.
- GUI: Added standalone runner display on the project list view.
- GUI: Fixed silent failure in the Kill button for active orchestrator runs.
- GUI: Removed noisy ENOENT messages when scanning projects without metadata folders.
- GUI: Added Project Dialogues section to the project detail view for PM and Synthesis transcripts.
- GUI: Added admin delete button for queued orchestrator runs.
- GUI: Suppressed terminal window when launching orchestrator processes on Windows.
- GUI: Adjusted badge colors to differentiate standalone runner from completed project state.
- Tests: Added test coverage for standalone import, synthesis parser, and utility modules.
- Tests: Added Project Dialogues API and view test suites.
- GUI: Preflight now displays the resolved project path.
- Core: Fixed a Windows-specific LangGraph-induced path issue breaking paths with drive letters.
- Core: Fixed path mixups between the project and AI Insights.
- Core: Removed project path fallback when it cannot be auto-detected.
- Docs: Updated project manifest for standalone import feature.

---

Older versions are archived in [../docs/changelog-history/mcp-server](../docs/changelog-history/mcp-server).
Most recent archive: [v2.3](../docs/changelog-history/mcp-server/v2/v2.3.md).
