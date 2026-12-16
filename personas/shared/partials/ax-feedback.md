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
```
