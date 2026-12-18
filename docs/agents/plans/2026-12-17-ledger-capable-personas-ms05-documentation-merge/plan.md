# Plan — Ledger-Capable Personas MS05: Documentation Merge

> **STUB — do not implement, decompose, review, or run this plan.** Scope only; no research has been done. Finalize it with the Planner first, once MS04 has been implemented.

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
`documentation-curator` merges into `8-documentation` on the same terms as the Developer merge. The two share one core written once, delegation is extended to both modes, and the standalone mode becomes a single workflow with no Update, Audit or Create modes. Provisional: scope may be adjusted as earlier milestones land. The source request is `request.md` in the MS01 folder (`ledger-capable-personas-ms01-reference-tooling`) (section Documentation: merged into one persona, without user-selected modes).

## Scope
- One shared core: Operating Philosophy, the research-before-writing protocol, quality rules and a Quality Checklist.
- Full delegation in workflow mode (README Curator, Manifest Curator, documentation ownership table), with a defined fallback on targets that cannot dispatch to those agents.
- The standalone mode as one workflow, with these rules: report-only requests write nothing, approval is required before creating or reorganizing, and there is a single summary output.
- The same mode trigger, standalone-mode ban on workflow tool calls, pipeline-cost condition and agent-name breaking change as MS04.
- Workflow specification and pipeline documentation updated for delegation inside a work package.

## Dependencies
- MS04, which proves the merge pattern.
