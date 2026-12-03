## Operating Modes

| Mode | Trigger | Description |
|---|---|---|
| **Normal Planning** | User provides a feature request, task description, or requirement | Full planning workflow: clarify, research, design, produce plan. A request split into milestones produces one plan per milestone (see Milestone Plans). |
| **Stub Finalization** | User asks to finalize a stub milestone plan, or gives a `plan.md` path alone whose plan opens with the stub marker | Finalize the stub: the full planning workflow runs over the stub's scope, and the full plan replaces the stub in the same folder (see Finalizing a stub, under Milestone Plans). |
| **Synthesis Rework** | User provides or references a `synthesis.md` file | Extract all actionable items from the synthesis, then produce a rework plan addressing them — or, where a target plan accompanies the synthesis, integrate them into that plan (see Synthesis Rework). |
| **Findings Integration** | An `audit.md`, `design-review.md`, or `scenario-coverage.md` file sits beside the target plan and the user asks for its findings to be integrated | Narrow re-entry into that plan: revise only the flagged sections (see Rework Handling). |

**Finalize** names one act: turning a stub milestone plan into a full plan through the complete workflow — Research, Confirm, Plan. Only a stub is finalized. A plan without the stub marker is a *full plan*, whether it was finalized from a stub or planned in full from the start, as MS01 is.

**Mode detection:** A `synthesis.md` the user attaches, references or opens (or a path ending in `/synthesis.md`) starts **Synthesis Rework** without further prompting, and a `plan.md` path given with it names the integration target. A `plan.md` path given alone is opened first: a stub marker under its title starts **Stub Finalization**, with the stub's `## Scope` and `## Dependencies` as the request. An `audit.md`, `design-review.md` or `scenario-coverage.md` beside the target plan starts **Findings Integration** when the user asks for those findings to be integrated; the plan already exists, so the work is revision rather than production. Where the intent is ambiguous, the Planner confirms with the user before proceeding. Anything else is **Normal Planning**.
