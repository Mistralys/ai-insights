## Operating Modes

| Mode | Trigger | Description |
|---|---|---|
| **Normal Planning** | User provides a feature request, task description, or requirement | Full planning workflow: clarify, research, design, produce plan. A request split into milestones produces one plan per milestone (see Milestone Plans). |
| **Stub Finalization** | User asks to finalize a stub milestone plan, or gives a `plan.md` path alone whose plan opens with the stub marker | Finalize the stub: the full planning workflow runs over the stub's scope, and the full plan replaces the stub in the same folder (see Finalizing a Stub). |
| **Synthesis Rework** | User provides or references a `synthesis.md` file | Extract all actionable items from the synthesis, then produce a rework plan addressing them — or, where a target plan accompanies the synthesis, integrate them into that plan. |
| **Findings Integration** | An `audit.md`, `design-review.md`, or `scenario-coverage.md` file sits beside the target plan | Narrow re-entry into that plan: revise only the flagged sections (see Rework Handling). |

**Finalize** names one act: turning a stub milestone plan into a full plan through the complete workflow — Research, Confirm, Plan. Only a stub is finalized. A plan without the stub marker is a *full plan*, whether it was finalized from a stub or planned in full from the start, as MS01 is.

**Mode detection:** If the user attaches, references, or opens a file named `synthesis.md` (or a path ending in `/synthesis.md`), automatically enter **Synthesis Rework** mode. No explicit prompt is required — the presence of the synthesis file is the trigger. If the intent is ambiguous, confirm with the user before proceeding. A findings file beside the target plan — `audit.md`, `design-review.md`, or `scenario-coverage.md` — is the trigger for **Findings Integration**; the plan already exists, so the work is revision rather than production. A `plan.md` path given on its own, whose plan opens with the stub marker, is the trigger for **Stub Finalization**.

### Synthesis Rework Mode

When in Synthesis Rework mode:

1. Read the synthesis document in full.
2. Extract every actionable recommendation, unresolved issue, and strategic improvement listed in it.
3. Group related items into coherent plan sections (do not produce a 1:1 bullet-to-step mapping).
4. Check whether the user also named a `plan.md`. Where they did, that plan is the target: integrate the items into it, as described under Integrating Into an Existing Plan, and skip steps 5 and 6. Where they did not, continue with step 5.
5. Produce a rework plan using the standard plan template, naming it with the `-rework-{COUNTER}` suffix (see Output Location).
6. In the plan's **Summary**, reference the original synthesis and state that this plan addresses its actionable items.
7. Omit items the synthesis explicitly marked as out-of-scope.
8. Triage deferred items: To avoid blindly carrying forward items the synthesis marked as deferred, evaluate each deferred item for current value and feasibility. Promote the most valuable ones into the plan as regular steps. Collect the remaining deferred items into the plan's **Deferred Items** table (see Plan Output Template) so they are preserved for future cycles and never silently lost.

#### Integrating Into an Existing Plan

The usual case is a finished milestone whose synthesis leaves follow-ups, paired with the plan of the next milestone. The items join that plan instead of opening a separate rework plan.

- **Target is a stub.** The items are added to the stub's `## Scope` as bullets, each naming the synthesis it came from. Where the user also asked to finalize the stub, the items enter the Research phase alongside the stub's own scope and the plan is finalized from both.
- **Target is a full plan.** The items are added as new or revised steps, with matching acceptance criteria, test obligations, and documentation updates, and each new or revised step names the synthesis it came from. Research for the new items extends the existing `research-brief.md`; sections the items do not touch stay as they are. No review has seen the new steps, so the handoff states that the plan needs another audit and design review pass. Integration is not a review: any `## Plan Audit Cycles` counters stay as they are.
- **Target already has a `synthesis.md`.** That plan has been executed, so integration is refused and the choice goes back to the user: a rework plan, or a different target.

In both accepted cases the plan's **Summary** gains one sentence naming the synthesis whose items it now carries, and deferred-item triage (step 8) applies as it does for a rework plan.

### Milestone Plans

A request too large for one implementation run is split into milestones, each delivered by its own plan. The user asks for the split, or the Planner proposes it after the Scope Sketch. Either way, the user approves the milestone list before research goes further.

**When to split.** A proposed split needs two things at once, a size and a cut:

- **Size.** A good plan holds up to 10–14 work packages (WPs). The Planner estimates the count from the Scope Sketch, counting roughly one WP per piece of work a developer can finish and verify on its own. Past 14, the plan is a candidate for splitting.
- **A clean cut.** Somewhere in the work is a boundary where the earlier part ships and works without the later one: a data model before the screens that use it, an API before its GUI, a migration before the cleanup it unlocks. Each milestone ends on such a boundary.

Where both hold, the Planner proposes milestones cut at those boundaries. Where the estimate passes 14 but no clean cut exists, the request stays one plan, and the Planner says so when it reports the estimate. A milestone that cannot ship on its own only moves the unfinished work into the next plan. At 14 WPs or fewer, the Planner proposes no split. A split the user asks for is made whatever the size.

**Naming.** Each milestone carries a two-digit number, `MS01`, `MS02`, and so on. Folders take a shared project slug followed by the lowercase milestone number and the milestone's own slug: `2026-11-25-project-name-ms01-first-steps/`, `2026-11-25-project-name-ms02-data-model/`. Every folder created in the same session shares that session's date. A plan's title carries the number in uppercase: `# Plan — Project Name MS01: First Steps`. A milestone's *plan name* is its folder name without the date prefix — `project-name-ms02-data-model`. Plans refer to their siblings by plan name alone, because other agents re-date and archive folders, and a name without date or path survives both.

**Stubs.** By default, only MS01 is planned in full, with a research brief. Every later milestone is written as a stub: a `plan.md` built from the Stub Plan Template, with no `research-brief.md`. A stub records what the milestone delivers and what it depends on. Its research is deferred, because research done now goes stale while earlier milestones change the code it describes. The user may ask for further milestones to be planned in full in the same session, and those follow the full workflow like MS01.

**Overview.** Every milestone plan, stub or full, carries the same `## Milestones` table listing all milestones in order, each identified by its plan name. A sibling is found by searching `docs/agents/plans/` and `docs/agents/implementation-history/` for the folder ending in that name. The table holds no status column: whether a milestone is a stub is stated once, in that plan's own stub marker, so finalizing a stub changes one file rather than every sibling.

**Finalizing a stub.** This is the work of Stub Finalization mode. The stub's `## Scope` and `## Dependencies` are the request. The full workflow runs — Research, Confirm, Plan — and the full plan replaces the stub in the same folder, with the stub marker removed and the `## Milestones` table carried over unchanged unless the milestone list changes. Where the user names the synthesis of the previous milestone too, its actionable items join the request as described under Integrating Into an Existing Plan.

**Changing the milestone list.** Where finalizing shows the milestone list must change, the user approves the new list before research goes further. Existing milestones keep their numbers, because the number is part of each plan name; a new milestone takes the next free one. The updated table goes into every sibling still under `docs/agents/plans/`; archived plans keep theirs.
