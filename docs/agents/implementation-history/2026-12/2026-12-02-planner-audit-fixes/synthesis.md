# Synthesis — Planner Audit Fixes

## Outcome Summary

Applied the findings of the 2026-12-02 paired audit to the ledger Planner (now v2.17.0) and the standalone Planner (now v2.11.0). The Synthesis Rework procedure and the Milestone Plans reference moved out of Operating Modes into two new shared partials, so Operating Modes now holds only the mode table, the Finalize paragraph and the Mode detection paragraph. The Minor findings were fixed in the same pass: the Outputs list now points to the templates, Rework Handling ends with its own `STATUS: REVISED` handoff, sub-agent dispatch guidance is included, agent names are plain text in prose, and the ledger-only text is gated out of the standalone. The work was done by the Persona Curator, which does not write synthesis files, so this document was written afterwards from the files on disk. The build, `--check`, `npm test` and version-sync runs were not re-run for this document, and the Reduce pass and re-audit remain open as Human Actions.

## Completion Status

- Date: 2026-12-02
- Status: COMPLETE
- Completed by: Persona Curator (implementation); synthesis written afterwards by the Ledger Synthesis Maintainer from the files on disk
- Archived in Ledger: 2026-12-02

## Work Performed

Findings are referenced by the plan's audit IDs.

### Structure (S1, S5, S6)

- Two new shared partials hold the moved material: `planner-synthesis-rework.md` (`## Synthesis Rework` and `### Integrating Into an Existing Plan`) and `planner-milestone-plans.md` (`## Milestone Plans`).
- `planner-operating-modes.md` is reduced to the mode table, the **Finalize** paragraph and the **Mode detection** paragraph. The rendered `## Operating Modes` of both Planners has no `###` or `####` sub-heading. The table cross-references now read "see Finalizing a stub, under Milestone Plans" and "see Synthesis Rework". The Findings Integration trigger matches the Mode detection paragraph.
- Both content files follow the section order set in plan step 4. The rendered ledger file runs Mission → Operating Philosophy → Operating Modes → Inputs → Outputs → MCP Tools → Knowledge Base Ownership → Briefing a Sub-Agent → Waiting for a Sub-Agent → Synthesis Rework → Milestone Plans → Rework Handling → Research Brief Template → Plan Output Template → Scope Overview → Core Rules → Quality Checklist → Workflow. The standalone follows the same order without the ledger-only sections.
- The duplicated mode-detection workflow steps were merged into one **Detect mode** step, and the milestone-split step now points to *When to split*. The rendered workflows have 17 steps (ledger) and 13 (standalone). The ledger step reference now reads "step 7's searches".

### Targeted fixes

- **S4, dispatch:** both Planners include `subagent-briefing` (all targets) and `subagent-wait-claude-code` (Claude Code only), and list a **Sub-Agent Dispatch** capability. No `subagents` YAML list was added.
- **S2, Outputs:** both Outputs sections now list the Research Brief, the Plan, the Scope Overview and the handoff block, with pointers to the templates instead of copies of the plan sections.
- **S3, Rework Handling handoff:** both Rework Handling sections end with a **Handoff** step carrying `STATUS: REVISED`. The ledger variant also carries `RECOMMENDED_WORKFLOW` and `RATIONALE`, taken from the plan's `## Recommended Workflow`. The main workflow handoffs still end in `READY_FOR_PM` (ledger) and `COMPLETE` (standalone).
- **S9, prose:** the Mission sentences in both Planners and the **Synthesis rework** paragraph in Output Location carry the new wording. The second Acceptance Oracles bullet in `planner-core-rules.md` carries the wording from step 9; it was read in the rendered ledger and standalone files.
- **L1:** the ledger Inputs list the optional refinement pass label.
- **L2:** agent names in prose are plain text. In the rendered ledger file, `Plan Auditor v1.15.0` and `Plan Architect Reviewer v2.7.0` remain only in the `## Plan Audit Cycles` counter lines and the Refinement Pass Label example, as planned.
- **T1:** the ledger-only `Plan Audit Cycles` sentence in the "Target is a full plan" bullet and the counter clause in the synthesis-integration checklist item are gated on `has_ledger_workflow`. In the rendered standalone file both read as clean sentences, and the string `Plan Audit Cycles` does not appear in the standalone Claude Code file. The ledger file keeps both clauses.
- **S8, metadata:** both YAML files list four `modes` (Stub Finalization added). They carry changelog entries 2.17.0 (ledger) and 2.11.0 (standalone). `audit_guide_version` (`3.4`) and `audit_date` (`2026-08-31`) are unchanged in both.

### Changelog, version and manifest

- `personas/changelog.md` has a `## v3.42.0 - **WIP; UNRELEASED**` entry above v3.41.0, with one Planner line. `personas/package.json` is at `3.42.0`.
- `api-surface.md` Shared Partials table: rows added for the two new partials; `planner-operating-modes.md` narrowed; `knowledge-ownership.md` now lists Agent 1 as the only consumer and notes the custodians are named in plain text; `planner-output-template.md` and `planner-quality-checklist.md` rows describe the plain-name and gating changes; `subagent-briefing.md` and `subagent-wait-claude-code.md` list the standalone Planner as a consumer (Agent 1 was already listed).

## Verification

Checked in this session by reading the files, not by running anything:

- Both rendered Claude Code files (`personas/ledger/claude-code/1-planner.md`, `personas/standalone/claude-code/planner.md`) read end to end, covering AC-01 to AC-09: section order, Operating Modes content, REVISED handoff in Rework Handling, Outputs, `Plan Audit Cycles` absent from the standalone, version suffixes, the refinement label input, the sub-agent sections, and step counts. The "(see …)" references and step numbers looked at in that read resolved to existing headings and steps.
- Both YAML files, `personas/changelog.md`, `personas/package.json`, and the `api-surface.md` Shared Partials rows (AC-10, part of AC-13).

**Not confirmed here** — a later session should run or check these before the changes are relied on:

- `node scripts/build-personas.js`, its `--check` run, the workspace-root `npm test` and `node scripts/check-version-sync.js` (AC-12). The rendered files carry the new versions and content, so a build has run, but its results were not seen.
- The diff of each Claude Code file against its `vs-code` and `deep-agents` counterpart.
- `planner-philosophy.md` being byte-identical to its state before the run (AC-11), and `git diff --stat -- mcp-server shared` being empty (AC-03).
- The two `has_ledger_workflow` rows in `api-surface.md` and the `file-tree.md` entries for the two new partials (rest of AC-13).

## Deviations and Observations

- The v3.42.0 changelog line reads "Planner: Audit fixes — milestone and synthesis sections leave Operating Modes; rework handoff." This is shorter than the plan's example wording; it is in the existing one-line style.
- In the standalone file, the workflow's step 13 handoff code fence is indented three spaces. The plan did not ask for a change there, and it was not changed.

## Deferred Items

None recorded. The plan's Out of Scope items (the Reduce pass, further shortening of the workflow, the versioned names in `refinement-pass-label.md` and the counter lines, and the `MCPSearch` fallback) stay out of scope.

## Open Actions for the User

These are the plan's Human Actions. None had been done when this synthesis was written.

1. Run a Persona Curator **Reduce** pass over both Planners in a fresh session (milestone machinery, Scope Overview surfaces, mode count).
2. Run a Persona Curator **Audit** of both Planners in a fresh session, after the Reduce pass. A PASS writes `audit_guide_version` and `audit_date`.
3. Bring the changes from DEV into STABLE and deploy the personas.
