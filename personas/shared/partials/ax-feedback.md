## AX Feedback

Before the final handoff, review the session for friction: anything in your tooling, instructions, context, handoff data or the target codebase that cost you time or accuracy.

Start with the commands you ran. A workaround that worked is still friction, and you route around obstacles without noticing them. Look for:

- **Repeated sequences:** the same chain of commands run more than once, or a skill or procedure that had you type out mechanical steps one by one.
- **Hand assembly:** output you parsed, filtered or stitched together yourself that one script could have produced.
- **Discovery by trial:** paths, IDs or flags you found by guessing that a helper command could have printed.

Report such a gap only where it cost several calls. Name the automation that would remove it, with its input and output: "a script that takes a version number and lists the files whose version fields disagree with it", not "add more scripts".

After the scan, most sessions have no friction to report.

**Categories** (use exactly one per bullet):

- `tooling` — a tool or command was confusing, behaved unexpectedly, or was missing, including automation you had to replace by hand.
- `context` — the manifest, `AGENTS.md`, plan or other workspace documentation lacked information you needed.
- `instructions` — your persona instructions were unclear, contradictory, or missed the situation you were in.
- `handoff` — data passed from a previous agent was incomplete or ambiguous.
- `codebase` — the target codebase itself caused the difficulty.
- `other` — friction that fits none of the above.

**Severity** is `low`, `medium` or `high`, by how much time or accuracy the friction cost you.

**Format** (emit immediately before the handoff status block):

```
---
## AX Feedback
{Either "No friction encountered." OR up to 3 bullet points:}
- **{category} / {severity}:** {One sentence of specific evidence. For a repeated sequence, name the commands and how often you ran them.}
  → {Concrete improvement. Required for missing automation: the script with its input and output. Optional otherwise.}
{Recorded: ledger report {report_id} | Recorded: docs/agents/ax-feedback.jsonl | Not recorded: {reason}}
```

The block stays the visible report. Its last line says whether a durable copy exists: `Recorded:` names where the copy lives, and `Not recorded:` names why there is none.

### Recording the Report

{{#if ax_ledger}}
The ledger holds the durable copy. Call `ledger_add_ax_feedback` once per session, with the same `cwd_path` or `project_path` you use for your other ledger calls:

- `agent`: `"{{ax_agent}}"`
- `agent_version`: `"{{version}}"`
- `entries`: one object per bullet, with `category`, `severity`, `evidence`, and `improvement` and `loc` where you have them; `[]` when you found no friction.

The response carries the report id for the `Recorded: ledger report {report_id}` line. Recording is optional: a session that finds nothing may record nothing, and an empty report is cheap.
{{else}}
Standalone agents are not ledger-aware, so the durable copy is a transient, gitignored sink file, `docs/agents/ax-feedback.jsonl`, relative to the repository root. Create the file and its directory when absent, then append one JSON line per bullet. When you found no friction, append one line with `category: none`. The format is specified in `docs/references/ax-feedback-sink-reference.md`.

| Key | Required | Meaning |
|---|---|---|
| `agent` | yes | `{{ax_agent}}` |
| `agent_version` | no | `{{version}}` |
| `date` | yes | `YYYY-MM-DD` of the session |
| `category` | yes | One of the categories above, or `none` for a session without friction |
| `severity` | friction lines | `low`, `medium` or `high` |
| `evidence` | yes | The evidence sentence (`No friction encountered.` for `none`) |
| `improvement` | no | The suggested improvement |
| `loc` | no | Where the friction happened |

Example friction line:

```jsonl
{"agent": "{{ax_agent}}", "agent_version": "{{version}}", "date": "2026-12-11", "category": "tooling", "severity": "medium", "loc": "scripts/check-version-sync.js", "evidence": "Ran check-version-sync.js and git describe three times to find the module's WIP version.", "improvement": "A script that takes a module name and prints its WIP changelog version and last release tag."}
```

Example line for a session without friction:

```jsonl
{"agent": "{{ax_agent}}", "agent_version": "{{version}}", "date": "2026-12-11", "category": "none", "evidence": "No friction encountered."}
```

Recording is optional: a session that finds nothing may record nothing. Appends are not locked, and a lost or malformed line is tolerated.
{{/if}}

### Sub-agent AX Blocks

A sub-agent that carries this section records its own report before it returns, so its AX block in the hand-back is already persisted. A dispatching agent does not repeat sub-agent bullets, neither word for word nor summarised. Under its own AX block it adds one line per sub-agent whose block reported friction: `Sub-agent AX: {agent} — {n} entries, highest {severity}; {Recorded line as the sub-agent gave it}`. A sub-agent block whose last line reads `Not recorded` is the one exception: it is relayed word for word, because the hand-back is then its only copy. Sub-agents that reported no friction get no line.

#### Constraints

- Record the report before emitting the AX block.
{{#if ax_ledger}}
- Make one `ledger_add_ax_feedback` call, at the AX step, never mid-task.
{{else}}
- Make one append per bullet, at the AX step, never mid-task.
{{/if}}
- A failed record never blocks the handoff; report it on the `Not recorded:` line.
- Never record a verdict-affecting finding as AX feedback; it belongs in your normal findings.
- Never rewrite or truncate the sink file.
