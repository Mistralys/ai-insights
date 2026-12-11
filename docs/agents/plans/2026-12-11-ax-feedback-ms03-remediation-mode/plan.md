# Plan — AX Feedback MS03: AX Remediation Mode

> **STUB — do not implement, decompose, review, or run this plan.** Scope only; no research has been done. Finalize it with the Planner first, once MS02 has been implemented.

## Milestones

| Milestone | Plan | Delivers |
|-----------|------|----------|
| MS01 | `ax-feedback-ms01-persistence` | Repository-level AX store in the ledger with add, list, update and delete tools; the transient standalone sink; the reworked AX partial; the Synthesis AX section; the build check |
| MS02 | `ax-feedback-ms02-ax-curator` | A new AX Curator persona: imports and deduplicates the sink into the ledger store, then resets the sink; maintains entries (resolve, dismiss, delete) |
| MS03 | `ax-feedback-ms03-remediation-mode` (this plan) | A thin AX Remediation mode for the Planner: plans fixes for curated open entries and emits a reconciliation table the AX Curator executes |
| MS04 | `ax-feedback-ms04-ax-adoption` | The official AX launch: AX for the personas that do not carry it yet (Release Engineer, Git Committer, QA, Security Auditor, Reviewer, ledger Documentation, Workspace Architect) and user-facing documentation |
| MS05 | `ax-feedback-ms05-gui` | AX in the MCP server GUI: browse and maintain a repository's entries |

## Summary

This milestone gives the Planner an explicit AX Remediation mode, so AX topics are worked on only through dedicated AX plans and ordinary planning never touches AX. The mode reads the curated open entries of the repository, plans the fixes they call for, and names the entries each plan resolves in a reconciliation table that the AX Curator executes after the run. The Planner itself never mutates AX.

## Scope

- A new Planner operating mode, entered only by an explicit request for AX remediation, with its own place in the Planner's mode list and workflow.
- Reading the repository's open AX entries through the MS01 list tool, relying on MS02 for import, deduplication and closing, so the mode itself does no curation.
- Research that checks each entry against the current repository, so entries that no longer hold are listed for closing instead of planned.
- Plans that turn the remaining entries into ordinary work (new scripts, persona or partial changes, documentation), grouped by theme and weighed by severity and recurrence.
- A plan section naming the AX entries the plan resolves, with the AX Curator as executor, modelled on the existing Knowledge Base Reconciliation section; plans carry no entry-maintenance steps.
- The Planner's output template, quality checklist and mode documentation updated to match.
- Confirmation that normal planning, synthesis rework and findings integration stay untouched by AX.

## Dependencies

- MS01: the list tool with its repository scope and status filter, and the AX store's entry ids.
- MS02: the AX Curator, which imports the sink before remediation reads the store and executes the reconciliation table afterwards.

## Out of Scope

- Importing, deduplicating or closing entries by the Planner — owned by the AX Curator (MS02).
- AX for the personas that do not carry it yet, and user-facing AX documentation — MS04.
- Showing or editing AX in the MCP server GUI — MS05.

## Open Questions

- Which Planner variants get the mode: the ledger Planner, the standalone Planner, or both?
- How does the mode behave when the sink still holds un-imported lines: refuse and ask for an import first, or plan from the ledger alone?
- Does a remediation plan name entries by id only, or also quote them so the plan stays readable once the entries are closed?
