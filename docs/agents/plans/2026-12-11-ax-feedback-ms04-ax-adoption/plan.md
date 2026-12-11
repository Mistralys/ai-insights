# Plan — AX Feedback MS04: AX Adoption

> **STUB — do not implement, decompose, review, or run this plan.** Scope only; no research has been done. Finalize it with the Planner first, once MS03 has been implemented.

## Milestones

| Milestone | Plan | Delivers |
|-----------|------|----------|
| MS01 | `ax-feedback-ms01-persistence` | Repository-level AX store in the ledger with add, list, update and delete tools; the transient standalone sink; the reworked AX partial; the Synthesis AX section; the build check |
| MS02 | `ax-feedback-ms02-ax-curator` | A new AX Curator persona: imports and deduplicates the sink into the ledger store, then resets the sink; maintains entries (resolve, dismiss, delete) |
| MS03 | `ax-feedback-ms03-remediation-mode` | A thin AX Remediation mode for the Planner: plans fixes for curated open entries and emits a reconciliation table the AX Curator executes |
| MS04 | `ax-feedback-ms04-ax-adoption` (this plan) | The official AX launch: AX for the personas that do not carry it yet (Release Engineer, Git Committer, QA, Security Auditor, Reviewer, ledger Documentation, Workspace Architect) and user-facing documentation |
| MS05 | `ax-feedback-ms05-gui` | AX in the MCP server GUI: browse and maintain a repository's entries |

## Summary

AX started as a trial in ten personas and has proven its value. This milestone is the official launch: it extends AX to the remaining personas so that every agent that works in a repository can report friction, and it documents AX for users. With the persistence layer, the Curator and the remediation mode in place, each added persona is a configuration change plus a workflow step, and the launch also settles what AX looks like to people who read the project's documentation.

## Scope

- AX for Release Engineer, QA, Security Auditor, Reviewer and the ledger Documentation role, recording through the ledger tool.
- AX for Git Committer and Workspace Architect, recording through the standalone sink; the Workspace Architect also applies the sub-agent relay rule, since it dispatches other AX-carrying personas.
- Placing the AX step in each persona's workflow, and keeping it clear of verdict-affecting findings, which belong in the persona's own report and never in AX.
- The persona-side bookkeeping each addition brings: changelog entries, manifest tables, and the build check's coverage.
- User-facing documentation of AX as a launched feature: what it is, where entries are stored, how the sink is imported and curated, how remediation plans use it, and how to switch the ignore rule on in other repositories.
- A decision on the launch boundary: whether further personas beyond the seven named ones carry AX.

## Dependencies

- MS01: the partial, the `ax_agent` / `ax_ledger` fields, the build check and the tools.
- MS02: the AX Curator, so that the entries the new standalone personas write to the sink have a defined path into the ledger.
- MS03: the remediation mode, so that the launch documentation can describe the full loop from report to remediation.

## Out of Scope

- AX in the MCP server GUI — MS05.
- Changes to how entries are stored or curated — MS01 and MS02.

## Open Questions

- Which further personas, if any, join AX at launch: the Planner, Project Manager, Claude Coordinator, the other ledger-support personas, the remaining standalone personas, the AX Curator itself?
- Where in each persona's workflow does AX belong, given roles whose last step is a gate decision (QA, Security Auditor, Reviewer)?
- Does the launch need a user-facing opt-out (a persona-level switch or a server-side off switch), now that every agent carries AX?
- Where does the user-facing documentation live: the README, a quickstart, or a dedicated guide?
