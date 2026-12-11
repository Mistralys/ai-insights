# Plan — AX Feedback MS02: AX Curator

> **STUB — do not implement, decompose, review, or run this plan.** Scope only; no research has been done. Finalize it with the Planner first, once MS01 has been implemented.

## Milestones

| Milestone | Plan | Delivers |
|-----------|------|----------|
| MS01 | `ax-feedback-ms01-persistence` | Repository-level AX store in the ledger with add, list, update and delete tools; the transient standalone sink; the reworked AX partial; the Synthesis AX section; the build check |
| MS02 | `ax-feedback-ms02-ax-curator` (this plan) | A new AX Curator persona: imports and deduplicates the sink into the ledger store, then resets the sink; maintains entries (resolve, dismiss, delete) |
| MS03 | `ax-feedback-ms03-remediation-mode` | A thin AX Remediation mode for the Planner: plans fixes for curated open entries and emits a reconciliation table the AX Curator executes |
| MS04 | `ax-feedback-ms04-ax-adoption` | The official AX launch: AX for the personas that do not carry it yet (Release Engineer, Git Committer, QA, Security Auditor, Reviewer, ledger Documentation, Workspace Architect) and user-facing documentation |
| MS05 | `ax-feedback-ms05-gui` | AX in the MCP server GUI: browse and maintain a repository's entries |

## Summary

This milestone adds the custodian of the ledger's AX store: a new AX Curator persona. It moves the AX lines that standalone personas left in the transient repository sink into the ledger, removing duplicates and resetting the sink, and it keeps the store healthy afterwards by resolving, dismissing and deleting entries. It is the only role that mutates AX entries, as the Knowledge Curator and Archiver are for insights.

## Scope

- A new custodian persona for the ledger AX store, with the standing ownership of the update and delete tools that MS01 left unassigned.
- An import mode: read the standalone sink, set it aside so agents appending meanwhile write to a fresh file, remove exact and semantic duplicates (against the sink itself and the entries already in the ledger), record the result through the MS01 tools, and delete the set-aside copy only after a clean import. A failed run must be safe to repeat.
- A maintenance mode: audit open entries for staleness against the current repository (for example, a suggested script that now exists), then resolve, dismiss or delete, with a resolution note naming the change that closed the entry.
- A reconciliation mode that closes the entries a finished plan names, serving the reconciliation table of MS03.
- The ownership bookkeeping that comes with a new custodian: the build check's list of personas allowed to hold the lifecycle tools, the cross-system ownership row, and the persona manifests.

## Dependencies

- MS01: the repository-level store, the four tools, the sink reference and its fixed path, the ignore rules, and the build check with its ownership list.

## Out of Scope

- The Planner's AX Remediation mode and the reconciliation table in plans — MS03.
- AX for the personas that do not carry it yet, and user-facing AX documentation — MS04.
- Showing or editing AX in the MCP server GUI — MS05.

## Open Questions

- Does the import go through `ledger_add_ax_feedback`, or does it need an import-specific parameter or tool for provenance and idempotency (for example an id derived from the line's content)?
- How do flat sink lines become reports: one report per agent and date, or per line?
- Who dispatches the Curator: only the user, or also the end of a ledger or standalone run? Any dispatch must stay optional and never block a run.
- Does the Curator need a place in the workflow role registry, or is it a support persona outside the pipeline roles?
- Do deletions need user confirmation, as the Knowledge Curator requires?
- Is the staleness audit part of the maintenance mode or a mode of its own?
