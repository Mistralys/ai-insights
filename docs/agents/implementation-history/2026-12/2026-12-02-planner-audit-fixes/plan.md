# Plan — Planner Audit Fixes

## Plan Audit Cycles
- Audits: none
- Architectural Reviews: none

## Summary

This plan applies the findings of the 2026-12-02 paired audit of the two Planner personas against Persona Design Guide v3.11. The ledger Planner is `personas/ledger/src/content/1-planner.md` (v2.16.0) and the standalone Planner is `personas/standalone/src/content/planner.md` (v2.10.0). The audit gave both **NEEDS WORK**. One Major finding caused that: the Operating Modes section has grown to hold the Synthesis Rework procedure and the whole Milestone Plans reference, so an agent reads about 57 lines before it reaches Inputs (60-Second Rule). The plan moves that material into sections of its own and fixes the Minor findings at the same time. Those findings cover an Outputs list that has drifted from the template, a Findings Integration path that ends without a handoff block, a `Task` grant with no dispatch guidance, versioned agent names in prose, ledger-only text leaking into the standalone, stale `modes` metadata, and four prose passages. The audit's finding IDs (S1–S9, L1–L2, T1) appear in the steps they resolve.

The work is persona source only. It runs in the DEV workspace because the STABLE workspace hosts the live Ledger server and has ledger workflows running.

## Architectural Context

- Both Planners are built by `node scripts/build-personas.js` from a content file plus shared partials in `personas/shared/partials/`. They render into three targets: `claude-code/`, `vs-code/` and `deep-agents/` under each suite directory. Generated files are never edited.
- About 80% of the content is shared through `planner-*` partials. Ledger-only text is gated by `{{#if has_ledger_workflow}}` (plan sections) and `{{#if has_mcp}}` (MCP-backed sections). Both flags are set in `personas/ledger/src/meta/1-planner.yaml` and `personas/standalone/src/meta/planner.yaml`.
- Target-specific text is gated with `{{#if target_claude_code}}` / `{{#if target_vscode}}`. `personas/standalone/src/content/researcher.md` (around L120–125) shows how the shared dispatch partials are included:
  ```
  {{> subagent-briefing}}

  {{#if target_claude_code}}
  {{> subagent-wait-claude-code}}

  {{/if}}
  ```
- `{{agent_<slug>}}` resolves to a display name **with a version suffix** (e.g. `Plan Auditor v1.15.0`). The project rule, recorded in `personas/docs/audits/notes.md` (2026-08-28), is that these variables belong in dispatch instructions, not in prose about the agent.
- `personas/shared/partials/knowledge-ownership.md` is included **only** by the ledger Planner. `personas/docs/agents/project-manifest/api-surface.md` L656 wrongly lists Agent 9 and the Standalone Developer as consumers too.
- The `philosophy-tone` check (`scripts/lib/philosophy-tone.js`) runs as part of the persona build.
- The Plan Refiner (`personas/standalone/src/content/plan-refiner.md`) dispatches the ledger Planner for findings integration and passes the plan path, the findings path, the research brief path and a pass label. It does not parse the Planner's handoff status.

## Approach / Architecture

1. **Move the reference material out of Operating Modes into two new shared partials** (S1, S5). The procedures stay in shared partials, so the twins cannot fork. Operating Modes keeps only what Pattern 3 gives it: the trigger table, the definition of *finalize*, and the mode-detection paragraph.
2. **Reorder both content files** to the guide's section order. Procedure and reference sections (Synthesis Rework, Milestone Plans, Rework Handling) come before the output templates, and the templates come before Core Rules.
3. **Shorten the workflow by removing duplication** (S6). Mode detection is currently stated in the paragraph and again in workflow steps 2–3; it becomes one workflow step that points to the paragraph. The milestone-split step points to *When to split* instead of restating it.
4. **Use the suite's existing dispatch partials** (S4) instead of writing new rules for the Planner.
5. **Make the targeted fixes** (S2, S3, S8, S9, L1, L2, T1) in the files that hold each defect.

## Rationale

The Major finding is one of structure rather than content. Moving the sections fixes it without removing anything, which the guide prefers to deleting ("Extract that detail rather than deleting it"). Cutting content is left to a separate Reduce pass in a fresh session, because the guide forbids combining reduction with audit-driven fixes and because the persona's owner has to make the scope decisions.

## Considered Alternatives

| Decision | Chosen Shape | Alternatives Considered | Trade-Off Summary |
|----------|--------------|-------------------------|-------------------|
| Where the moved sections live | Two new shared partials, `planner-synthesis-rework.md` and `planner-milestone-plans.md` | One combined partial; inline in each content file | Inline copies would bring back the twin fork the 2026-08-26 audit removed. One combined partial would put two unrelated procedures under one include. |
| S4, dispatch guidance | Include the existing `subagent-briefing` and `subagent-wait-claude-code` partials | Write Planner-specific dispatch rules; remove the `Task` grant | The partials are the suite's single source for these rules, and 15 personas already use them. Removing the grant would go against the project's preference for granting a tool and governing it with a constraint. |
| S6, workflow length | Merge the duplicated mode-detection steps and shorten step 7; leave the remaining length to the Reduce pass | Extract an Operational Protocol; record the length in `design_notes` | `design_notes` is only for deviations forced by a deployment constraint, and none applies here. Extracting a protocol would add structure where the Reduce pass is expected to remove some. |
| L2, agent names | Write plain display names in prose; keep versioned variables only in the `## Plan Audit Cycles` counter lines | Remove the versions everywhere | In the counter lines the version is the record of which reviewer version ran, so it is intended there. |

## Pattern Alignment

- Follows the existing `planner-*` partial pattern: shared content in partials, ledger-only text behind `has_ledger_workflow` / `has_mcp`.
- Follows the `researcher.md` way of including `subagent-briefing` (all targets) and `subagent-wait-claude-code` (Claude Code only).
- New partials that emit their own `##` heading follow `planner-scope-overview.md` and `knowledge-ownership.md`.
- No departures.

## Structural Improvements

| Structure | Observation | Decision | Reason |
|-----------|-------------|----------|--------|
| `personas/shared/partials/planner-operating-modes.md` | Holds the mode table plus two unrelated procedures | Promoted to steps 1–3 | This is the Major finding. |
| Workflow steps 2–3 in both content files | Repeat the mode-detection paragraph | Promoted to step 6 | Two places stating the same thing drift apart. |
| Outputs bullet list in both content files | Copies the Plan Output Template and has drifted from it twice (2.6.0 and now) | Promoted to step 7 | A pointer cannot drift. |
| Milestone machinery spread over about 9 sections; Scope Overview stated in 5 places | The persona states one capability in many places | Rejected | Reduction territory. It needs the owner's scope decisions and a fresh session; see Human Actions. |

## Detailed Steps

All paths are relative to the `ai-insights` repository root.

1. **Create `personas/shared/partials/planner-synthesis-rework.md`** (S1, T1). Move into it, unchanged except as noted, the `### Synthesis Rework Mode` block and its `#### Integrating Into an Existing Plan` sub-block from `planner-operating-modes.md`.
   - Headings become `## Synthesis Rework` and `### Integrating Into an Existing Plan`. Drop the "When in Synthesis Rework mode:" lead-in only if the heading makes it redundant.
   - The internal reference "deferred-item triage (step 8)" stays valid, because the numbered list moves with it.
   - T1: in the "Target is a full plan" bullet, wrap the sentence `Integration is not a review: any `## Plan Audit Cycles` counters stay as they are.` in `{{#if has_ledger_workflow}}…{{/if}}`, with the space that precedes it placed inside the conditional so the standalone bullet ends cleanly:
     ```
     …another audit and design review pass.{{#if has_ledger_workflow}} Integration is not a review: any `## Plan Audit Cycles` counters stay as they are.{{/if}}
     ```

2. **Create `personas/shared/partials/planner-milestone-plans.md`** (S1). Move into it the `### Milestone Plans` block from `planner-operating-modes.md`, with its heading changed to `## Milestone Plans`. The bold paragraph labels stay as they are (`**When to split.**`, `**Naming.**`, `**Stubs.**`, `**Overview.**`, `**Finalizing a stub.**`, `**Changing the milestone list.**`).

3. **Reduce `personas/shared/partials/planner-operating-modes.md`** (S1, S6) to the mode table, the **Finalize** paragraph and the **Mode detection** paragraph.
   - In the table, change "(see Finalizing a Stub)" to "(see Finalizing a stub, under Milestone Plans)". In the Synthesis Rework row, add "(see Synthesis Rework)".
   - In the Findings Integration row, change the Trigger cell to match the new Mode detection paragraph: `An `audit.md`, `design-review.md`, or `scenario-coverage.md` file sits beside the target plan and the user asks for its findings to be integrated`. Without this, the table and the paragraph state the trigger two different ways.
   - Replace the Mode detection paragraph with this text, which absorbs workflow steps 2–3:
     > **Mode detection:** A `synthesis.md` the user attaches, references or opens (or a path ending in `/synthesis.md`) starts **Synthesis Rework** without further prompting, and a `plan.md` path given with it names the integration target. A `plan.md` path given alone is opened first: a stub marker under its title starts **Stub Finalization**, with the stub's `## Scope` and `## Dependencies` as the request. An `audit.md`, `design-review.md` or `scenario-coverage.md` beside the target plan starts **Findings Integration** when the user asks for those findings to be integrated; the plan already exists, so the work is revision rather than production. Where the intent is ambiguous, the Planner confirms with the user before proceeding. Anything else is **Normal Planning**.

4. **Include the new and the dispatch partials, and reorder both content files** (S1, S4, S5). The resulting section order is:
   - **Ledger** (`personas/ledger/src/content/1-planner.md`): Mission (with `agent-roster`) → `planner-philosophy` → `planner-operating-modes` → Inputs (with Capabilities) → Outputs (with Output Location) → MCP Tools — Strategy & Project History (pre-flight partials and the fallback paragraph, unchanged) → `knowledge-ownership` → `subagent-briefing` → `{{#if target_claude_code}}subagent-wait-claude-code{{/if}}` → `planner-synthesis-rework` → `planner-milestone-plans` → Rework Handling → `refinement-pass-label` → `planner-research-brief-template` → `planner-output-template` → `planner-scope-overview` → `planner-core-rules` → `planner-quality-checklist` → Workflow.
   - **Standalone** (`personas/standalone/src/content/planner.md`): the same order without the agent roster, the MCP Tools section, `knowledge-ownership` and `refinement-pass-label`.
   - Use the include form shown in Architectural Context for the two dispatch partials.

5. **Add a dispatch capability** (S4) to `### Capabilities` in both content files:
   > - **Sub-Agent Dispatch:** Hand a bounded research question to a sub-agent — a persona such as the Researcher, or a generic agent — where answering it inline would crowd the Research phase. Briefing a Sub-Agent below covers what the prompt carries.

   No `subagents` YAML list is added. The content names no specific `{{agent_slug_*}}`, which is the reason given in ledger changelog 2.12.0.

6. **Rework the workflow in both content files** (S6, S9a).
   - Merge steps "Detect mode" and "Check for findings files" into one step:
     > **Detect mode.** Apply Mode detection (see Operating Modes) to what the user provided. Synthesis Rework and Stub Finalization run the phases below; Findings Integration follows Rework Handling instead. Otherwise this is Normal Planning.
   - Replace the "Check for a milestone split" step body with:
     > **Check for a milestone split.** Estimate the work-package count from the scope sketch and state it to the user. Where When to split (see Milestone Plans) calls for milestones, draft the list — number, name, and one line on what each delivers — and confirm it with the user before researching further. Where the estimate passes 14 without a clean cut, say that this is why the request stays one plan. In Stub Finalization, this step checks instead whether the existing milestone list still fits (see Changing the milestone list). After a split, the Research Brief covers MS01 and any milestone the user asked to have planned in full.
   - Renumber. The ledger workflow becomes 17 steps and the standalone 13. Update every in-text step reference. The known one is ledger "Reconcile the insights you cited", which reads "step 8's searches"; that becomes "step 7's searches". Search both files for `step ` afterwards to catch any others.

7. **Replace the Outputs body in both content files** (S2). Keep `### Output Location` as it is apart from step 9's change. The new body:
   > Saved in the plan folder (see Output Location):
   >
   > - **Research Brief** (`research-brief.md`) — verified codebase facts, file paths, type signatures, patterns, and constraints from the Research phase, built from the Research Brief Template.
   > - **Plan** (`plan.md`) — built from the Plan Output Template, whose sections are the plan's contents. A milestone stub is built from the Stub Plan Template instead and has no research brief.
   >
   > In the response:
   >
   > - **Scope Overview** — what the plan leaves out, after a full plan is written or a revision changes its boundary (see Scope Overview). Never written into `plan.md`.
   > - **Handoff block** — the final workflow step, or the last Rework Handling step after a findings integration.

   The ledger version may add one clause after "Plan": "including the Knowledge Base Reconciliation table that the Ledger Knowledge Curator acts on". Use the plain name, never the variable.

8. **End Rework Handling with a handoff** (S3). Add a final step after "Present the Scope Overview", with its own handoff block. A findings integration usually runs inside a Plan Refiner loop, where more audit passes may follow. A `READY_FOR_PM` or `COMPLETE` status would tell a reader the plan is ready while that loop is still running, so the rework path uses a status of its own, `REVISED`.
   - Ledger:
     ````
     8. **Handoff.** End the response with:
        ```
        AGENT: Planner
        STATUS: REVISED
        RECOMMENDED_WORKFLOW: {ledger | standalone}
        RATIONALE: {One sentence explaining the recommendation}
        ```
        `REVISED` means the findings are integrated; whether the plan is ready for the Technical Program Manager is decided by whoever requested the integration. Take `RECOMMENDED_WORKFLOW` and `RATIONALE` from the plan's `## Recommended Workflow` section.
     ````
   - Standalone:
     ````
     7. **Handoff.** End the response with:
        ```
        AGENT: Planner
        STATUS: REVISED
        ```
        `REVISED` means the findings are integrated; whether the plan is ready to implement is decided by whoever requested the integration.
     ````
   - `REVISED` exists only in the persona's handoff text. The Planner does not pass its handoff status to any Ledger server tool. The server maps the Planner role to `READY_FOR_PM` by role (`mcp-server/src/utils/constants.ts`), and that mapping stays as it is. No server, workflow manifest or workflow specification change follows from this step.

9. **Prose fixes** (S9b–d), applied in the file named for each:
   - Mission, ledger content file. Replace the second and third sentences with: `The plan is complete, coherent, and structured enough for the Technical Program Manager to turn into work packages.` The wording keeps the standard the plan is held to, instead of stating as fact that the plan already meets it.
   - Mission, standalone content file. Replace the second sentence with: `The plan is complete, coherent, and structured enough for a developer agent or a person to implement without guesswork.`
   - Output Location, both content files. Replace the **Synthesis rework** paragraph with: `**Synthesis rework:** A rework plan takes the original plan's name with `-rework-{COUNTER}` appended, starting at 1 and counting past any folder that already exists. Where a target plan accompanies the synthesis, no new folder is created: the items go into that plan.`
   - `personas/shared/partials/planner-core-rules.md`, Acceptance Oracles, second bullet. Replace it with: `- Record where the snapshot goes: a location the run itself will not clean or overwrite, such as a gitignored directory inside the repository or a directory outside every repository the plan changes.`

10. **Add the refinement pass label input** (L1), ledger content file only. Add to Inputs:
    > - **Optional: Refinement pass label:** The model label a Plan Refiner dispatch names, used to update the per-model tally in `## Plan Audit Cycles` (see Refinement Pass Label).

11. **Use plain agent names in prose** (L2). Replace each variable below with the plain display name. These are `Plan Auditor`, `Plan Architect Reviewer`, `Usage Scenarios Curator`, `Ledger Knowledge Archiver` and `Ledger Knowledge Curator`, from each persona's YAML `name`.
    - `personas/ledger/src/content/1-planner.md`: the three findings inputs in Inputs, and the Rework Handling lead-in.
    - `personas/shared/partials/knowledge-ownership.md`: both table cells.
    - `personas/shared/partials/planner-output-template.md`: the Knowledge Base Reconciliation authoring note and its `Executed by` cell.
    - `personas/shared/partials/planner-quality-checklist.md`: the reconciliation item.
    - **Leave unchanged:** the two `## Plan Audit Cycles` counter lines in `planner-output-template.md`, and `personas/shared/partials/refinement-pass-label.md`, which the Plan Refiner shares.

12. **Gate the second ledger-only reference** (T1). In `personas/shared/partials/planner-quality-checklist.md`, the synthesis-integration item reads "…each added step names it too, any `Plan Audit Cycles` counters are unchanged, and the handoff asks…". Gate the clause together with its trailing comma and space, so that both suites read cleanly:
    ```
    …each added step names it too, {{#if has_ledger_workflow}}any `Plan Audit Cycles` counters are unchanged, {{/if}}and the handoff asks…
    ```
    This is the first inline conditional in the planner partials. The template engine supports it: a tag written inline removes only the tag itself (see the Whitespace rule in `personas/docs/agents/project-manifest/api-surface.md`). Step 16 reads the rendered sentence in both suites. The step 1 gate follows the same pattern, with the space before the gated sentence placed inside the conditional.

13. **Update the metadata** (S8). In both YAML files:
    - Add `Stub Finalization` to `modes`, after Normal Planning.
    - Prepend a changelog entry: ledger `2.17.0 (2026-12-02)`, standalone `2.11.0 (2026-12-02)`. Describe the change: milestone and synthesis sections moved out of Operating Modes; the sub-agent briefing and waiting sections included; the Outputs list replaced by template pointers; the rework path ends with its own `REVISED` handoff; plain agent names in prose; plus the standalone's ledger-only references now gated.
    - Do **not** change `audit_guide_version` / `audit_date`. Only a passing re-audit writes them.

14. **Open a WIP entry in the personas changelog.** In DEV, v3.41.0 is already released: the top heading of `personas/changelog.md` is the finalized `## v3.41.0 - Milestone Planning and Pipeline Stage Repair` (commit 775f1b03), and `personas/package.json` is at `3.41.0`. Following the Changelog Convention (`docs/agents/project-manifest/constraints.md`, item 9):
    - Add a new top entry `## v3.42.0 - **WIP; UNRELEASED**` above v3.41.0, with one line in the existing style, for example: `- Planner: Restructured after its v3.11 audit — milestone and synthesis sections leave Operating Modes; rework ends with its own handoff.`
    - Set `version` in `personas/package.json` to `3.42.0`, so `check-version-sync.js` passes.
    - Where a `**WIP; UNRELEASED**` entry already exists when the run starts, add the line to that entry instead and leave the version alone.

15. **Update the manifest** (`personas/docs/agents/project-manifest/`):
    - `api-surface.md`, Shared Partials table:
      - Add rows for `planner-synthesis-rework.md` (Agent 1, Planner (Standalone); emits `## Synthesis Rework`; gates the audit-counter sentence on `has_ledger_workflow`) and `planner-milestone-plans.md` (same consumers; emits `## Milestone Plans`).
      - Narrow the `planner-operating-modes.md` row to the mode table, the *finalize* definition and the detection rule.
      - Correct the `knowledge-ownership.md` row: Agent 1 is the only consumer. Remove the sentence about Agent 9 and the Standalone Developer, and note that the custodians are named in plain text, not with variables.
      - Update the `planner-output-template.md` row: it no longer embeds `{{agent_ledger_knowledge_curator}}`.
      - Update the `planner-quality-checklist.md` row: it no longer embeds the variable, and it gates the counter clause on `has_ledger_workflow`.
      - Add "Agent 1, Planner (Standalone)" to the consumer lists of `subagent-briefing.md` and `subagent-wait-claude-code.md`.
    - `api-surface.md`, the two `has_ledger_workflow` rows (the metadata schema near L262 and the feature-flag table near L513): both say the flag gates only sections of `planner-output-template.md`. Add that it also gates the audit-counter sentence in `planner-synthesis-rework.md` and the counter clause in `planner-quality-checklist.md`.
    - `file-tree.md`: add the two new partials beside the other `planner-*` entries.

16. **Build and verify.** Run the checks for a persona source change from `docs/agents/project-manifest/development-commands.md` → Verification by Change Type:
    - `node scripts/build-personas.js` (a real build)
    - `node scripts/build-personas.js --check`
    - the workspace-root `npm test`
    - `node scripts/check-version-sync.js`

    Then read `personas/ledger/claude-code/1-planner.md` and `personas/standalone/claude-code/planner.md` end to end, and diff each against its `vs-code` and `deep-agents` counterparts. The only expected differences are the pre-flight header and the `Waiting for a Sub-Agent` section, which appears on the Claude Code target only. Check every "(see …)" cross-reference against a heading that exists.

## Dependencies

- Steps 1–3 come before step 4, because step 4 includes the partials they create.
- Step 6 depends on step 3, because the merged workflow step points to the new Mode detection paragraph.
- Step 12 and the T1 part of step 1 are independent of each other.
- Step 15 follows steps 1–12. Step 16 runs last.

## Required Components

- New: `personas/shared/partials/planner-synthesis-rework.md`, `personas/shared/partials/planner-milestone-plans.md`
- Modified: `personas/shared/partials/planner-operating-modes.md`, `planner-core-rules.md`, `planner-output-template.md`, `planner-quality-checklist.md`, `knowledge-ownership.md`
- Modified: `personas/ledger/src/content/1-planner.md`, `personas/standalone/src/content/planner.md`
- Modified: `personas/ledger/src/meta/1-planner.yaml`, `personas/standalone/src/meta/planner.yaml`
- Modified: `personas/changelog.md`, `personas/package.json`, `personas/docs/agents/project-manifest/api-surface.md`, `personas/docs/agents/project-manifest/file-tree.md`
- Included unchanged: `personas/shared/partials/subagent-briefing.md`, `personas/shared/partials/subagent-wait-claude-code.md`
- Regenerated by the build: all six rendered Planner files, `personas/name-mapping.json`, and `docs/references/agents-overview.md` (which carries the `modes` metadata changed in step 13)

## Assumptions

- The DEV workspace holds the same versions of these files as STABLE on 2026-12-02 (ledger Planner v2.16.0, standalone v2.10.0); this was checked on 2026-12-02. One known difference: in DEV, personas v3.41.0 is already released, which step 14 accounts for. Where it doesn't, apply each step to the matching text and leave out a step whose defect is already fixed.
- `planner-philosophy.md` is not touched. The audit's Philosophy Tone Pass found nothing to rewrite.

## Constraints

- Never edit generated output under `personas/*/claude-code/`, `vs-code/` or `deep-agents/`.
- No git write operations. The user commits.
- `personas/docs/persona-design-guide.md` is a published artifact and is out of bounds for this plan.

## Out of Scope

- The Reduce pass over both Planners — it needs the owner's decisions on which modes and capabilities stay, and it has to run in a fresh session apart from audit-driven fixes (see Human Actions).
- Further shortening of the workflow beyond step 6 — after the merge, the remaining step count is a Minor finding that does not block a PASS, and the Reduce pass is the right place to cut it.
- Versioned names in `refinement-pass-label.md` and in the Plan Audit Cycles counter lines — there the version is the record of which reviewer version ran, and the Plan Refiner shares that partial.
- The `MCPSearch` fallback named in the shared Claude Code pre-flight partial — it is shared by many personas and was not part of this audit.

## Human Actions

| # | Action | When | Why an agent cannot do it |
|---|--------|------|---------------------------|
| 1 | Run a Persona Curator **Reduce** pass over both Planners in a fresh session, and answer its scope questions (milestone machinery, Scope Overview surfaces, mode count) | After the run | The persona's owner decides which modes and capabilities stay, and the guide requires a session that did not write the changes |
| 2 | Run a Persona Curator **Audit** of both Planners against the current guide in a fresh session; a PASS writes the audit stamps | After the run | The user decides when the audit gate runs, and it runs after the Reduce pass so the stamp covers the final text |
| 3 | Bring the changes from DEV into STABLE and deploy the personas | After the run | Merging and deploying to the live workspace is the user's decision |

## Acceptance Criteria

- AC-01: In both rendered Claude Code files, `## Operating Modes` contains only the mode table, the **Finalize** paragraph and the **Mode detection** paragraph, with no `###` or `####` sub-heading. `## Synthesis Rework` and `## Milestone Plans` exist as sections of their own.
- AC-02: The rendered section order of both personas matches step 4.
- AC-03: Rework Handling in both rendered files ends with a **Handoff** step whose block carries `STATUS: REVISED`. The main workflow handoff still carries `READY_FOR_PM` (ledger) and `COMPLETE` (standalone). No file under `mcp-server/` or `shared/` changes.
- AC-04: The Outputs section of both rendered files lists the Research Brief, the Plan, the Scope Overview and the handoff block, and no longer lists plan sections one by one.
- AC-05: None of the three standalone rendered files contains the string `Plan Audit Cycles`.
- AC-06: In the three ledger rendered files, no version suffix follows `Ledger Knowledge Curator`, `Ledger Knowledge Archiver` or `Usage Scenarios Curator`. `Plan Auditor v` and `Plan Architect Reviewer v` appear only in `## Plan Audit Cycles` counter lines and in the Refinement Pass Label example.
- AC-07: The ledger Inputs section lists `Optional: Refinement pass label`.
- AC-08: Both personas render `## Briefing a Sub-Agent` on all three targets and `## Waiting for a Sub-Agent` on the Claude Code target only. Capabilities lists **Sub-Agent Dispatch**.
- AC-09: The ledger Workflow has 17 numbered steps and the standalone 13. Every in-text step reference and every "(see …)" reference resolves to an existing step or heading.
- AC-10: Both YAML `modes` fields list four modes. The new changelog entries are 2.17.0 (ledger) and 2.11.0 (standalone). `audit_guide_version` and `audit_date` are unchanged. `personas/changelog.md` has a `## v3.42.0 - **WIP; UNRELEASED**` top entry (or the line sits in an already-open WIP entry), and `personas/package.json` matches its version.
- AC-11: `planner-philosophy.md` is byte-identical to its state before the run.
- AC-12: `node scripts/build-personas.js`, its `--check` run, the workspace-root `npm test` and `node scripts/check-version-sync.js` all pass.
- AC-13: `api-surface.md` and `file-tree.md` reflect the two new partials, the corrected `knowledge-ownership.md` consumers, and the Planners as consumers of the two dispatch partials.

## Testing Strategy

The change is persona text and has no code paths. Verification is the build pipeline: template resolution, the philosophy tone check and the version sync check. On top of that come string checks on the rendered output and a full read of the rendered output, as the design guide's Verifying Rendered Output section requires.

## Test Plan

- `node scripts/build-personas.js --check` — every template reference resolves and the philosophy tone check passes — AC-11, AC-12
- Workspace-root `npm test` — the root script tests, including `scripts/tests/philosophy-tone.test.js` — AC-12
- `node scripts/check-version-sync.js` — the changelog and package versions agree — AC-10, AC-12
- `grep -c "Plan Audit Cycles" personas/standalone/{claude-code,vs-code,deep-agents}/planner*.md` returns 0 for each file — AC-05
- `grep -nE "(Knowledge Curator|Knowledge Archiver|Scenarios Curator) v[0-9]" personas/ledger/*/1-planner*.md` returns nothing; `grep -nE "(Plan Auditor|Architect Reviewer) v[0-9]"` hits only counter and example lines — AC-06
- `grep -n "^## " personas/{ledger/claude-code/1-planner.md,standalone/claude-code/planner.md}` — the heading order matches step 4 — AC-01, AC-02, AC-08
- `grep -n "Waiting for a Sub-Agent" personas/*/{vs-code,deep-agents}/*planner*` returns nothing — AC-08
- Full read of both Claude Code rendered files, with a check of every step number and "(see …)" reference — AC-03, AC-04, AC-07, AC-09
- `grep -n "STATUS: REVISED" personas/{ledger/claude-code/1-planner.md,standalone/claude-code/planner.md}` hits once per file, inside Rework Handling — AC-03
- The checklist's synthesis-integration item and the "Target is a full plan" bullet read as clean sentences in both rendered suites, with no doubled or missing space or comma — step 12, AC-05
- `git diff --stat -- mcp-server shared` is empty — AC-03

## Documentation Updates

- `personas/docs/agents/project-manifest/api-surface.md` — Shared Partials table rows (step 15)
- `personas/docs/agents/project-manifest/file-tree.md` — two new partials (step 15)
- `personas/changelog.md` — new v3.42.0 WIP entry, and `personas/package.json` version (step 14)
- `personas/docs/audits/status.md` — not edited by hand. It is regenerated after the re-audit in Human Actions row 2.

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| **Broken cross-references after the move** ("see Finalizing a Stub", "When to split, under Milestone Plans", step numbers) | Step 6 and step 16 check every "(see …)" reference and every step number against the rendered file. |
| **The merged Detect mode step loses the "user asks for integration" condition for findings files** | The condition now sits in the Mode detection paragraph (step 3), and the workflow step points there. |
| **The inline `{{#if}}` gating in the checklist sentence renders broken grammar in one suite** | Step 12 requires reading the sentence in both suites. Split it into two items if the inline form reads badly. |
| **The DEV copy has diverged from STABLE** | See Assumptions. Each step names the defect it fixes, so it can be applied to the matching text. |

## Recommended Workflow
- **Workflow:** standalone
- **Rationale:** The change touches persona sources within one module and is checked by the build and a read of the rendered output, so it needs no separate QA, security or review stages.
