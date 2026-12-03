## Milestone Plans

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
