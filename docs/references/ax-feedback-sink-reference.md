# AX Feedback Sink — Reference

> Reference specification for the transient `ax-feedback.jsonl` sink that standalone personas append AX feedback to.

**Version:** 1.1
**Last Updated:** 2026-12-17
**Author:** Sebastian Mordziol
**Applies to:** Standalone personas that include the shared `ax-feedback` partial (`personas/shared/partials/ax-feedback.md`) and the Ledger AX Curator, which consumes the file through `ledger_import_ax_feedback`. Ledger personas record AX through `ledger_add_ax_feedback` and do not use the sink.

**Changelog**

- v1.1 - 2026-12-17: Added the Import section; Consumer Rules rewritten as the contract of `ledger_import_ax_feedback`. Writer Rules unchanged.
- v1.0 - 2026-12-16: Initial release.

See also: [AX Feedback Guide](ax-feedback-guide.md) for the full loop from reporting to remediation.

## Purpose

Standalone personas are deliberately not ledger-aware, so the `## AX Feedback` block they emit would live only in chat. The sink is a transient inbox that keeps a durable copy until the Ledger AX Curator imports it into the ledger's repository-level AX store. It is an inbox, not a store: nothing but `ledger_import_ax_feedback` reads it, and only that tool empties it after import.

## Location

One fixed, repository-wide file, relative to the repository root (the workspace root the persona works in):

```
docs/agents/ax-feedback.jsonl
```

The file is local and transient. It is gitignored (`/docs/agents/ax-feedback.jsonl*` in the repository `.gitignore` and in `docs/references/gitignore-template.txt`; the wildcard covers a rename-aside copy a consumer makes), never committed, and carries no plan identity. It is not part of any plan folder's archival set, and `insights.jsonl` is not involved.

## Line Format

One JSON object per line. The schema is flat and string-only. Each key maps to one ledger field, so import needs no renaming.

| Key | Required | Ledger field | Meaning |
|---|---|---|---|
| `agent` | yes | `agent` | The persona's `ax_agent` value |
| `agent_version` | no | `agent_version` | The persona version (`{{version}}`) |
| `date` | yes | report `recorded_at` (date part) | `YYYY-MM-DD` of the session |
| `category` | yes | `category` | `tooling`, `context`, `instructions`, `handoff`, `codebase`, `other`, or `none` for a session without friction |
| `severity` | for friction lines | `severity` | `low`, `medium`, `high` |
| `evidence` | yes | `evidence` | The evidence sentence (`No friction encountered.` for `none`) |
| `improvement` | no | `improvement` | The suggested improvement |
| `loc` | no | `loc` | Where the friction happened: tool, command, document or file |

Example line (friction):

```jsonl
{"agent": "Changelog Curator", "agent_version": "2.9.0", "date": "2026-12-11", "category": "tooling", "severity": "medium", "loc": "scripts/check-version-sync.js", "evidence": "Ran check-version-sync.js and git describe three times to find the module's WIP version.", "improvement": "A script that takes a module name and prints its WIP changelog version and last release tag."}
```

Example line (no friction):

```jsonl
{"agent": "Changelog Curator", "agent_version": "2.9.0", "date": "2026-12-11", "category": "none", "evidence": "No friction encountered."}
```

## The `none` Convention

A session that looked for friction and found none writes one line with `category` set to `none` and `evidence` set to `No friction encountered.`. It differs from a session that never reported. The import turns it into a report with an empty `entries` array. Recording is optional, so a session may also write nothing.

## Writer Rules

- Append only; never rewrite, truncate or delete lines, and never empty the file.
- Create the file and the `docs/agents/` directory when absent.
- Write one line per AX bullet, or one `none` line when there was no friction.
- Appends are not locked. Appends by several agents at once may lose or garble a line, which is tolerated because AX is advisory.
- A failed append is reported on the `Recorded:` line of the chat block and never blocks the handoff.

## Import

The Ledger AX Curator imports the sink with the server tool `ledger_import_ax_feedback`. The tool resolves the sink and set-aside paths itself from server constants under the repository root; the caller passes no path.

- **Set-aside:** the tool renames the sink to `docs/agents/ax-feedback.jsonl.importing` before reading it, so writers keep appending to a fresh sink while the import runs. An existing set-aside is never renamed over; it is resumed instead (and reported as more pending when a fresh sink exists too).
- **Parsing:** lines are parsed leniently. A line that is not a JSON object or lacks a required key or valid value is skipped and reported with its line number, reason and truncated text, never fatal. Unknown keys are ignored.
- **Normalisation:** an unknown `category` is imported as `other` and counted as normalised. `none` lines become reports with an empty `entries` array.
- **Grouping:** friction lines are grouped into one report per (agent, agent version, date) in order of first appearance, dated `{date}T00:00:00Z`, with status `open` and no project. Groups are chunked at the per-report entry maximum; each `none` line is its own empty report.
- **Idempotency:** each line has an identity key (agent, agent version, date and, for friction, category, severity, evidence, improvement, loc). Items already in the store are matched by multiset on that key, so each stored entry or empty report cancels at most one line. Re-running an interrupted import adds nothing twice.
- **Recovery:** if a run fails after the set-aside, the next call resumes the set-aside, imports only what is missing and then removes it. The set-aside is deleted only after a successful import.
- **Accepted limits:** an entry deleted from the store between a failed run and its resume is re-imported; a sink line's local date may differ from the UTC date of an equivalent entry added through `ledger_add_ax_feedback`, so the two are not treated as the same.
- **Size cap:** a sink or set-aside larger than 1 MiB, or one that is not a regular file (symlinks included), is refused and left untouched.

## Consumer Rules

These are the contract of `ledger_import_ax_feedback`:

- Consumption is lenient: lines that do not parse as JSON objects or lack a required key are skipped and reported, never fatal.
- Unknown keys are ignored; an unknown `category` is imported as `other`.
- The tool claims the file by renaming it aside and removes the set-aside only after the import succeeded; nothing else empties the sink.
- The import is idempotent on the line identity key; a failed run is recovered by calling the tool again.
