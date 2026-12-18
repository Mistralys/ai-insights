# Plan — Ledger-Capable Personas MS01: Reference Tooling

> **STUB — do not implement, decompose, review, or run this plan.** Scope only; no research has been done. Finalize it with the Planner first, once the MERGING branch has been merged into main and DEV has been synced with it.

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
Personas gain the ability to load shared reference material at runtime through the ledger MCP server instead of carrying it inline. This milestone delivers the whole mechanism, server side and persona side, with usage statistics on every fetch, so it can be tested end to end with a test persona before any real persona is changed. The source request is `request.md`, next to this plan (sections Reference Documents, Ledger MCP Tools, Persona Integration, Build Validation, Implementation Notes).

## Scope
- Reference documents: Markdown files in git, read by the server from its own checkout; each one has a stable id (its file name) and is addressable by section. A section is its heading plus everything up to the next heading of the same or a higher level.
- One heading-matching rule, defined once and shared by the server tool and the build check; an ambiguous citation is an error on both sides.
- Two ledger tools, `ledger_list_references()` and `ledger_get_reference(id, section?)`, each with a `ledger_help` entry.
- Usage statistics, recorded on every call to either tool: timestamp, tool, reference id, section, outcome (hit, not found, ambiguous) and the calling persona. The persona is passed as a **required** argument, because an optional one would rarely be provided. Recording only: the store is in a documented, readable format that the user reads by hand. There is no read tool and no GUI screen.
- Persona declaration of references in metadata, with the trigger staying inline in the workflow step that needs it, and passing the persona name.
- The ledger preflight and `mcp-unavailable` partials made available to the standalone suite, with the stop rule: an unreachable ledger or reference stops the session.
- Automatic tool grants (reference tools, `ledger_ping`, `mcp_server_name`) on Claude Code and VS Code for every persona that declares references.
- Build validation failing on: an unknown reference id; a cited section matching no heading or more than one; a cited reference that is not declared; a declaring persona missing the preflight or the grants.
- Documentation of the new sync point between the MCP server and the persona build (with the heading rule), and of the owner practice that personas are published from STABLE only.
- A test persona with a small test reference, used for the checkpoint.

## Dependencies
- The MERGING branch (AX feedback milestones, which touch many personas) is merged into main and DEV is synced with it. Research for this milestone runs against that state.

## Out of Scope
- Extracting material from any real persona — MS02 does this for the Dependency Curator.
- A tool or GUI screen for reading the statistics — the user reads the store by hand for now.
- Version pinning between built personas and the server's copy of a reference — out of scope in the request.

## Open Questions
- Confirm the reference location: the request proposes `personas/shared/references/`, next to `personas/shared/partials/`.
- Choose the heading-matching rule (exact text or slug, case, whitespace) and the module it lives in, given that the build and the server are separate packages.
- Choose where the statistics store lives (repository-level like the AX feedback store, or global) and its retention.
- Choose whether the test persona is temporary or stays as a build fixture.
- Expected size is 12–14 work packages. If research shows more, check with the user before splitting.
