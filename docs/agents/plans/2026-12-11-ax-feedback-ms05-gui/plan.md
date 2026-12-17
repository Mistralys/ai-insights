# Plan — AX Feedback MS05: GUI

> **STUB — do not implement, decompose, review, or run this plan.** Scope only; no research has been done. Finalize it with the Planner first, once MS04 has been implemented.

## Milestones

| Milestone | Plan | Delivers |
|-----------|------|----------|
| MS01 | `ax-feedback-ms01-persistence` | Repository-level AX store in the ledger with add, list, update and delete tools; the transient standalone sink; the reworked AX partial; the Synthesis AX section; the build check |
| MS02 | `ax-feedback-ms02-ax-curator` | A new AX Curator persona: imports and deduplicates the sink into the ledger store, then resets the sink; maintains entries (resolve, dismiss, delete) |
| MS03 | `ax-feedback-ms03-remediation-mode` | A thin AX Remediation mode for the Planner: plans fixes for curated open entries and emits a reconciliation table the AX Curator executes |
| MS04 | `ax-feedback-ms04-ax-adoption` | The official AX launch: AX for the personas that do not carry it yet (Release Engineer, Git Committer, QA, Security Auditor, Reviewer, ledger Documentation, Workspace Architect) and user-facing documentation |
| MS05 | `ax-feedback-ms05-gui` (this plan) | AX in the MCP server GUI: browse and maintain a repository's entries |

## Summary

This milestone brings AX into the MCP server GUI, so a person can see what agents reported for a repository and keep the list healthy without calling tools. It covers browsing and filtering a repository's entries and the lifecycle actions on them, and it sits beside the GUI's existing views of tasks and project knowledge.

## Scope

- A GUI view of a repository's AX entries, with filtering by status, category, severity, agent and project, and a view of the aggregates the list tool already provides.
- Lifecycle actions in the GUI on single entries and on selections: resolve with a note, dismiss, reopen and delete.
- A way to reach a project's own AX entries from that project's detail page.
- Use of the list tool's server-side support from MS03: the `entries` view, filters and paging, the recurrence fields (`duplicate_count`, `duplicate_ids`, `distinct_agents`), the `sink` status as an "import pending" hint, and `resolved_by` as a link from a closed entry to its plan.
- The GUI's own manifest, API and verification path, which the MCP server GUI keeps separate from the server's.

## Dependencies

- MS01: the repository-level store, its entry ids and statuses, and the four tools.
- MS02: the AX Curator, so the view shows curated entries and the GUI does not need to replicate import or deduplication.
- MS04: the launch, so the view has entries from every persona to show.

## Out of Scope

- Importing the standalone sink from the GUI — the AX Curator owns import (MS02).
- A cross-repository or global AX view — AX is repository-specific by design.

## Open Questions

- Is the first version read-only with lifecycle actions added later, or does it ship with the actions?
- Does the GUI read and write the store directly or go through the tool layer, and how does it follow the existing Tasks and Knowledge views in that respect?
- How does a person choose the repository: the existing repository selector, or a per-repository tab?
- Should an entry be convertible into a ledger task from the GUI?
