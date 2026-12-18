# Plan — Ledger-Capable Personas MS02: Dependency Curator Pilot

> **STUB — do not implement, decompose, review, or run this plan.** Scope only; no research has been done. Finalize it with the Planner first, once MS01 has been implemented.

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
A trial run of the reference tooling on a single persona, the Dependency Curator (the largest standalone persona, about 12k words). It shows whether extraction pays off and, above all, whether agents actually fetch the references their triggers name. The source request is `request.md` in the MS01 folder (`ledger-capable-personas-ms01-reference-tooling`) (section Pilot: Dependency Curator).

## Scope
- A Persona Curator Reduce pass, run in a fresh session, that picks the material to move out. The request's candidates are the Ecosystem Reference, the Decision Ledger format, the three mode-specific output templates and the Health Rating rubric.
- Moving that material into one or more references, with the triggers left in the persona.
- Fixing the side finding: the AX Feedback section is rendered three times, once per mode.
- Measuring the rendered persona size before and after.
- Test runs of the persona's main modes, to confirm its behaviour holds.
- Checking fetch compliance on Claude Code and VS Code against the recorded usage statistics: every step whose trigger names a reference has a matching fetch. A skipped fetch is a pilot failure.

## Dependencies
- MS01: reference tools, usage statistics, persona declaration and build validation.

## Out of Scope
- Every other persona. Further extractions get a milestone only once the pilot is signed off, guided by the statistics.
- The Design Guide section, which waits for the pilot sign-off (MS03).

## Open Questions
- The before/after size comparison needs a capture of the rendered persona taken before any change. Decide where to store it.
