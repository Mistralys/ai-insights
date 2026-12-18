# Plan — Ledger-Capable Personas MS04: Developer Merge

> **STUB — do not implement, decompose, review, or run this plan.** Scope only; no research has been done. Finalize it with the Planner first, once MS03 has been implemented.

## Milestones

| Milestone | Plan | Delivers |
|-----------|------|----------|
| MS01 | `ledger-capable-personas-ms01-reference-tooling` | Reference files, the two ledger reference tools with usage statistics, persona declaration, build validation and a test persona |
| MS02 | `ledger-capable-personas-ms02-dependency-curator-pilot` | Dependency Curator extraction, measured and checked for fetch compliance |
| MS03 | `ledger-capable-personas-ms03-suite-redefinition` | New meaning of "standalone", end of the ZIP download, Planner retirement, Design Guide section |
| MS04 | `ledger-capable-personas-ms04-developer-merge` | `developer` merged into `3-developer` with workflow and standalone modes |
| MS05 | `ledger-capable-personas-ms05-documentation-merge` | `documentation-curator` merged into `8-documentation` with workflow and standalone modes |
| MS06 | `ledger-capable-personas-ms06-tool-grant-review` | Ledger tool grant matrix for the final roster, signed off, then applied |

## Summary
The standalone `developer` merges into `3-developer` as one persona with a workflow mode and a standalone mode, without making every pipeline run pay for the standalone mode. Provisional: scope may be adjusted as earlier milestones land. The source request is `request.md` in the MS01 folder (`ledger-capable-personas-ms01-reference-tooling`) (section Developer: merged into one persona with two modes).

## Scope
- Convergence first: the standalone mode records insights and archives its synthesis through the ledger.
- A mechanical mode trigger: a work package id selects workflow mode, a plan document path selects standalone mode.
- A hard rule against claim, status and pipeline tool calls in standalone mode.
- Keeping pipeline cost flat: the standalone mode's material moves into a reference on Claude Code, and the mode is dropped at build time where the target runs workflow mode alone, if the builder supports this.
- A breaking change: the `developer-standalone` agent name disappears, and every dispatcher and document that names it is updated.

## Dependencies
- MS01 (references) and MS03 (new suite definition).

## Open Questions
- Whether the builder can drop a mode per target, for example on the orchestrator.
