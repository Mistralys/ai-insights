# Plan — Ledger-Capable Personas MS06: Tool Grant Review

> **STUB — do not implement, decompose, review, or run this plan.** Scope only; no research has been done. Finalize it with the Planner first, once MS05 has been implemented.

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
Every persona on the final roster is reviewed for the ledger tools it should be granted. A grant needs a workflow step that uses it. The review produces a grant matrix that the user signs off before any grant is applied. Provisional: scope may be adjusted as earlier milestones land. The source request is `request.md` in the MS01 folder (`ledger-capable-personas-ms01-reference-tooling`) (section Tool Grant Review).

## Scope
- A grant matrix (persona × tool, with the workflow step that justifies each grant) across all three suites. The Recipe Curator and the Persona Curator are exempt.
- Particular scrutiny for grants that write to the ledger.
- After sign-off, the grants applied on both targets, with `mcp_server_name` where a persona gains its first ledger tool.
- The standalone and ledger-support READMEs updated to draw the line between workflow-based and not workflow-based.

## Dependencies
- MS03, MS04 and MS05: the review covers the roster after retirement and merges.

## Open Questions
- The matrix sign-off is a human decision that falls inside the work, so the finalizing session has to split this milestone around it: either the matrix is produced before the run, or it becomes two plans.
