# AX Feedback Guide

> User guide to AX (agent experience) feedback: how agents report friction, where the reports live, and how you turn them into fixes.

**Version:** 1.0
**Last Updated:** 2026-12-17
**Author:** Sebastian Mordziol
**Applies to:** The ledger pipeline personas, the standalone personas that include the shared `ax-feedback` partial, the Ledger AX Curator and the Planner's AX Remediation mode.

## What AX Is and Why

AX is the agent's view of its own working conditions. At the end of a session, an agent looks back for friction: a confusing tool, missing context in the plan or the repository, an unclear instruction, an ambiguous handoff, or a codebase quirk that cost it time or accuracy. It reports what it found as an `## AX Feedback` block, with a category, a severity, one sentence of evidence and, where useful, a suggested improvement.

The purpose is a feedback loop. Agents notice the friction that a human reader of the finished diff never sees. Collected over many sessions, those reports show which tools, documents and personas need work, and they feed back into planning.

Recording is optional. An agent that cannot record still shows the block in its reply, and a failed recording never blocks a handoff. Findings that affect a verdict (a QA failure, a review rejection, a security finding) never go into AX. They belong in the agent's normal findings.

## Which Personas Carry AX

| Group | Personas | Where the report is recorded |
|---|---|---|
| Ledger pipeline | Developer, QA, Security Auditor, Reviewer, Release Engineer, Documentation, Synthesis | The ledger AX store, through `ledger_add_ax_feedback` |
| Standalone | Developer (standalone), Changelog Curator, Comms Curator, Dependency Curator, Documentation Curator, Git Committer, README Curator, Unit Test Auditor, Web GUI Specialist, Workspace Architect | The AX sink file `docs/agents/ax-feedback.jsonl` |

Ledger personas are ledger-aware, so they write straight into the store, tied to the project they worked on. Standalone personas are deliberately not ledger-aware, so they append to the sink, a transient inbox that waits for the Ledger AX Curator. A sub-agent records its own report; the dispatching agent adds only a one-line pointer to it.

## Where Entries Live

- **Store:** AX reports are kept per store and per repository, in `{store}/.ax-feedback/{repoName}.json`. See the [Multi-Store Guide](multi-store-guide.md) for store setup and locations. Read them with `ledger_list_ax_feedback`.
- **Sink:** `docs/agents/ax-feedback.jsonl` in the repository that the standalone persona worked in. It is local, transient and never committed. Its line format is specified in the [AX Feedback Sink Reference](ax-feedback-sink-reference.md).

## Importing and Curating

The Ledger AX Curator is a user-invoked persona and the only holder of the AX update, delete and import tools. It has three tasks:

1. **Import:** moves the sink lines into the AX store (`ledger_import_ax_feedback`). The import is idempotent and recovers from an interrupted run by being called again.
2. **Maintenance:** retires duplicate entries and audits open entries against the repository, closing those that are already fixed.
3. **Reconciliation:** given a finished plan or its `synthesis.md`, closes the entries that the plan names as addressed.

Run the Curator after a batch of standalone sessions, and again after a plan that addressed AX entries has finished.

## Planning Fixes

To turn open AX entries into work, ask the Planner for an AX Remediation plan. In that mode the Planner reads the repository's open AX entries and the sink status through `ledger_list_ax_feedback`, groups them and plans the fixes like any other plan. When the plan is done, the Curator's Reconciliation closes the entries it addressed.

## Seeing AX in a Synthesis

The Synthesis persona reads the AX reports recorded for a project and adds them to the project's `synthesis.md` as an `### AX Feedback` section. The section reports on the agent experience of that project and does not re-litigate the work. When nothing was recorded, it says so in one line.

## Enabling the Sink in Another Repository

The sink file must stay out of version control. In a repository that runs standalone personas, add this rule from [`gitignore-template.txt`](gitignore-template.txt) to its `.gitignore`:

```
/docs/agents/ax-feedback.jsonl*
```

The wildcard also covers a rename-aside copy made during import. The Git Committer never stages the sink, even where the rule is missing.

## See Also

- [AX Feedback Sink Reference](ax-feedback-sink-reference.md): line format, writer rules and import contract
- [Multi-Store Guide](multi-store-guide.md): where the AX store lives
- [Workflow and Ledger Reference](workflow-and-ledger.md): the personas of the ledger workflow
