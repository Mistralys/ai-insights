# Plan — Ledger-Capable Personas MS03: Suite Redefinition

> **STUB — do not implement, decompose, review, or run this plan.** Scope only; no research has been done. Finalize it with the Planner first, once MS02 has been implemented.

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
The standalone suite changes meaning from "usable without external requirements" to "not workflow-based". The ZIP download ends, the standalone Planner is retired, and the Persona Design Guide gains a ledger-neutral section on externalized reference material. Provisional: scope may be adjusted in light of the pilot results. The source request is `request.md` in the MS01 folder (`ledger-capable-personas-ms01-reference-tooling`) (sections Suite Redefinition, Planner (Standalone): retired, Design Guide).

## Scope
- New meaning of "standalone" in the suite README and suite descriptions, and constraint `c19` rewritten to match.
- End of the standalone ZIP download: the packaging step, the release attachment and the release-note section are removed, and the generated-artefacts documentation and any download instructions are updated.
- Retirement of `planner`, after confirming that `1-planner` works in a repository with no ledger project. Its partials are folded back or kept with one consumer, and everything that points at it is cleaned up.
- The Design Guide section on externalized reference material, valid for authors without the ledger or without any retrieval mechanism.

## Dependencies
- MS02 signed off: the Design Guide section draws on the pilot's result.

## Open Questions
- Delete `package-personas.js` and its CLI command, or keep them for local use.
- Whether `mcp_server_name` moves into the standalone shared metadata, with exempt personas opting out (this may instead sit with MS06).
