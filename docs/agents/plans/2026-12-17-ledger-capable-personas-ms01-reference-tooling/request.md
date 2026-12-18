# Project: Ledger-Capable Personas

## Description

Personas will load reference documentation at runtime through the ledger MCP server, instead of carrying it inline. A reference works like a partial: it is shared between personas, but the agent fetches it when a workflow step needs it, rather than having the build bake it into the persona.

Today every piece of knowledge a persona needs has to live inside the persona. Personas run from the global Claude Code and VS Code agent folders and cannot read the AI Insights repository. The only alternative so far has been to copy reference documents into each workspace, which is how the Persona Curator gets its Design Guide in some projects. As a result, the largest standalone personas run to 9–12k words, and most of those words are material used at a single step.

## Context: A Paradigm Change

Standalone personas may now use ledger tools. Until now a standalone persona was defined by not depending on the ledger, and a few of them exist for that reason alone. This request covers the whole change, in three parts, delivered through the milestones below:

- **Reference tooling:** personas fetch reference material through the ledger instead of carrying it inline, starting with the Dependency Curator pilot (the sections from Reference Documents to Design Guide).
- **Persona consolidation:** personas whose only reason to exist was ledger independence are retired or merged into their ledger twin (see Persona Consolidation).
- **Tool grant review:** every persona's tool grants are reviewed against what the ledger now offers it (see Tool Grant Review).

## Milestones

The work runs as incremental milestones. Each one ends in a human verification step: the user confirms the result works before the next milestone builds on it. The order below follows the dependencies; the planner may reorder only where no dependency is broken, and keeps every checkpoint.

1. **Reference tooling:** the reference location, the two ledger tools, build validation, and the preflight and `mcp-unavailable` partials made available to the standalone suite. *Checkpoint:* a test persona fetches a whole reference and a single section on Claude Code and VS Code, and the build fails on each case listed under Build Validation.
2. **Pilot:** the Dependency Curator extraction (see Pilot). *Checkpoint:* the user signs off on the measured result. Milestone 3's Design Guide section and any further extraction wait for this sign-off.
3. **Suite redefinition, Planner retirement and Design Guide:** the new meaning of "standalone", the end of the ZIP download, constraint `c19`, the retirement of `planner`, and the Design Guide section. *Checkpoint:* `1-planner` runs a planning session in a repository with no ledger project, the release workflow no longer builds the ZIP, and the Design Guide section names no ledger tool, field or project path, and still reads correctly for an author whose only retrieval mechanism is a file read, or who has none.
4. **Developer merge** (see Developer). *Checkpoint:* one session in each mode, plus one coordinated pipeline run confirming the rendered workflow persona did not grow.
5. **Documentation merge** (see Documentation). *Checkpoint:* one session in each mode, including a workflow-mode delegation to a README or Manifest Curator, and the fallback on the orchestrator target.
6. **Tool grant review:** runs last, so it covers the final roster after retirement and merges (see Tool Grant Review). *Checkpoint:* the grant matrix sign-off, before any grant is applied.

## Direction: The Ledger Becomes a Requirement

The standalone personas were never fully standalone: they assume the AI Insights project structure and the presence of other personas. So we drop that barrier:

- The ledger MCP server becomes a requirement for every persona that declares references.
- "Standalone" changes meaning from "usable without external requirements" to "not workflow-based". The suite keeps existing; only its definition changes.
- We stop publishing the standalone personas as downloadable artifacts.

## Reference Documents

- Reference documents are Markdown files kept in git in the AI Insights repository. The ledger server reads them from its own checkout, with no database import step. Edits go live when the workspace running the server pulls them, the same way code does.
- References are shared: any persona may declare any reference. They do not belong to one persona.
- Proposed location: `personas/shared/references/`, next to `personas/shared/partials/`. The planner confirms or proposes an alternative.
- Each reference has a stable id (its file name) and is addressable by section, through its headings.
- **A section is its heading plus everything up to the next heading of the same or a higher level**, so it includes its subsections.
- **Heading matching follows one rule, defined once.** The server tool and the build check must agree on how a cited heading string matches a heading (exact text or slug, case, whitespace). The planner picks the rule and where it lives; since the build and the server sit in different packages, the rule is recorded as a sync point (see Implementation Notes).
- **An ambiguous citation is an error.** Where a cited heading matches more than one heading in the reference, the build fails and the tool returns an error rather than picking one. References may repeat headings that no persona cites.

## Ledger MCP Tools

Two new tools. They are tools, not MCP resources: resources are mostly attached by the user in Claude Code and Copilot, whereas a tool can be called by the model on all three targets.

- `ledger_list_references()`: lists the available references with their ids, headings and a one-line summary. It takes no persona filter: filtering would make the server read persona metadata, a second coupling between `mcp-server/` and `personas/`, and a persona already names its references in its triggers.
- `ledger_get_reference(id, section?)`: returns a whole reference, or a single section addressed by heading.

Fetching by section is the point of the design: a persona pays for a reference only in the sessions that reach the step needing it, and only for the part it needs. Both tools get `ledger_help` entries.

## Persona Integration

- **Declaration:** A persona declares the references it uses in its metadata, e.g. `references: [design-guide, dependency-scoring]`.
- **Trigger stays inline:** The workflow step that needs a reference names it, e.g. "Load `dependency-scoring#rubric`". The persona keeps the trigger and the reference holds the material.
- **What may move out:** Material consulted at one specific step, such as templates, rubrics, catalogs, lookup tables and long worked examples.
- **What never moves out:** Mission, Operating Philosophy, Rules & Constraints, Workflow, and the triggers themselves. A constraint behind a tool call is only seen by an agent that already decided to look.
- **Ledger health check:** Every persona that declares references runs the ledger MCP health check (the `ledger_ping` preflight the ledger Planner and others use) as its first workflow step, so ledger problems surface at session start rather than midway through the work. The preflight partials currently live in `personas/ledger/src/partials/`; the standalone suite needs access to them, presumably by moving them to `personas/shared/partials/`.
- **Unavailable ledger stops the session:** Where the server or a reference cannot be reached, the persona tells the user and stops. It never continues from its own knowledge, since that produces confident output built on material it never read. The existing `mcp-unavailable` partial is the place to state this.
- **Tool grants:** A persona declaring references gets the reference tools and `ledger_ping` on both the Claude Code and VS Code targets, along with the `mcp_server_name` frontmatter.

## Build Validation

The persona build checks references the same way it checks partials. It fails when:

- a declared reference id does not exist;
- a `id#section` cited in the persona does not match a heading in that reference, or matches more than one;
- a persona cites a reference it does not declare;
- a persona declares references but lacks the health check preflight or the tool grants.

Without this check, a heading renamed in a reference breaks personas silently at runtime. That is the main new risk this design introduces.

Out of scope: version pinning between a built persona and the server's copy of a reference. Personas and other global artefacts are published from STABLE only, and the live server reads its references from the STABLE checkout, so the installed personas and the references they cite always come from the same checkout. DEV builds validate against DEV's own copy and never publish. We revisit pinning only if drift actually occurs.

## Pilot: Dependency Curator

The first extraction is a pilot on the Dependency Curator, the largest standalone persona at about 12k words:

1. Persona Curator Reduce pass, run in a fresh session, which identifies the material to move out.
2. The material moves into one or more references, and the persona keeps the triggers.
3. Measure: rendered persona size before and after, and a test run of the persona's main modes to confirm behaviour holds.
4. Check fetch compliance: in the test runs, on both Claude Code and VS Code, the agent calls `ledger_get_reference` at every step whose trigger names a reference, rather than skipping the step and working from its own knowledge. The stop rule covers an unreachable ledger, not a skipped fetch, so the whole design rests on this behaviour. A skipped fetch is a pilot failure to resolve before anything else builds on the tooling.

The Design Guide change and any further extractions wait for the pilot's result.

## Design Guide

After the pilot, the Persona Design Guide gains a section on externalized reference material.

**The guide is a published artifact, and its consumers typically have no ledger.** Unrelated downstream projects sync it and overwrite their copy each time, so the section records only principles that hold without the ledger MCP server. Not naming the ledger is not enough: every principle has to make sense to an author whose only retrieval mechanism is reading a file, fetching a document, or a tool of their own, and to an author who has none at all.

- **What the section covers:** when material qualifies for extraction (consulted at one identifiable step or in one mode), the trigger staying inline, what never moves out (Mission, Philosophy, Rules & Constraints, Workflow, the triggers), checking that the retrieval mechanism works at session start, and stopping rather than continuing from the agent's own knowledge when the material cannot be fetched.
- **Conditional on a retrieval mechanism:** the section applies where the persona's deployment can actually fetch material at runtime. Where it cannot, such as a persona pasted into a system-prompt field with no tools, the material stays inline and the guide's existing advice applies unchanged. The section says this explicitly, so no consumer reads it as a call to externalize.
- **Stays out of the guide:** the ledger and its tool names (`ledger_get_reference`, `ledger_ping`), the `references:` metadata field, the `id#section` citation syntax, the persona build's validation rules, the `personas/shared/references/` location, and the word counts and personas of this project. These belong in the personas manifest (`api-surface.md`, `constraints.md`). The guide may say in general terms that, where a build exists, it should validate citations against the referenced material.

The section also covers writing new personas, not only extracting from existing ones. Beyond the pilot, each remaining extraction in this project saves a modest 300–1,700 words. The larger gain is prevention: where a retrieval mechanism exists, material consulted at one step has a default home from the first draft.

## Implementation Notes

- The new tools change what the running Ledger server reads, and STABLE hosts the live server. Implementation belongs in the DEV workspace (see `live-workspace.md`).
- Reference files read by the server, and the declaration checked by the persona build, form a new sync point between `mcp-server/` and `personas/`. It belongs in `cross-system-dependencies.md`, together with the heading-matching rule shared by the build check and the server tool.
- That personas and other global artefacts are published from STABLE only is today an owner practice, not written down in the repository. `live-workspace.md` records it, since the version-pinning decision under Build Validation depends on it.

## Suite Redefinition

In scope for this plan; it runs as part of Milestone 3.

- The standalone suite's README and suite descriptions state the new meaning: not workflow-based, rather than free of external requirements.
- The standalone personas are no longer published as a download. Once they depend on the ledger they are not guaranteed to work outside AI Insights. Today the release workflow (`.github/workflows/release-personas.yml`) runs `scripts/package-personas.js` and attaches `dist/ai-insights-personas-*.zip` to the GitHub release, with a "Standalone ZIP Files" note in the release body. The packaging step, the attachment and the note are removed; the GitHub release itself stays. The planner decides whether `package-personas.js` and its `scripts/cli.js` command are deleted or kept for local use. Either way `generated-artefacts.md` is updated, along with any documentation that tells users to download the ZIP.
- The Persona Curator and the Recipe Curator leave the download along with the rest. Downstream projects keep getting the Design Guide itself, which is synced and linked from the quickstarts independently of the ZIP.

## Persona Consolidation

A standalone persona that exists only because its ledger twin needs the ledger is now redundant. Each standalone persona with a ledger twin is settled as follows.

### Planner (Standalone): retired

`planner` is retired. Its changelog describes it as "ledger-independent planning for non-ledger workflows". All seven partials it includes are also included by `1-planner`, and it has no partials of its own, so the ledger Planner already covers it.

- **Check before retiring:** confirm that `1-planner` works in a repository with no ledger project. Its preflight is the verify-without-detect variant, and planning sessions outside a ledger project must keep working.
- **Partials:** the seven `planner-*` partials go back into the ledger Planner, or stay partials with one consumer. The planner decides which.
- **Extraction Candidates:** the `planner-operating-modes` row assumes two Planners. After retirement it has one consumer, and its saving shrinks to match.

### Developer: merged into one persona with two modes

`developer` (Standalone) and `3-developer` merge into one persona with a **workflow** mode and a **standalone** mode. This runs as Milestone 4.

- **Why it fits:** the two already share 12 partials. Only the ledger twin has the pipeline machinery: preflight, claiming, pipeline comments, handoff blocks and the roster. Only the standalone twin has file-based insight capture, the research brief, sub-agent dispatch and synthesis.
- **Convergence first:** with ledger access, the standalone mode moves insight capture to `ledger_add_insight` and synthesis archival to `ledger_import_standalone`. That shrinks what is left of the standalone mode before the merge.
- **Mechanical mode trigger:** a brief carrying a work package id selects workflow mode, and a plan document path selects standalone mode. The persona never infers its mode from the content of the task.
- **Workflow tools stay out of standalone mode:** a hard rule forbids claim, status and pipeline tool calls in standalone mode. A session in the wrong mode would otherwise change ledger state.
- **Pipeline cost:** `3-developer` runs in every coordinated and orchestrated pipeline (about 5,500 words rendered). The standalone mode must not add to every pipeline run. On Claude Code, only the reference route achieves this: coordinated pipelines dispatch the same `3-developer.md` file a user launches by hand, so that target needs both modes, and the standalone mode's material moves into a reference fetched at the mode's first step. Dropping the mode at build time is an option only for targets that run workflow mode alone, such as the orchestrator; the planner checks whether the builder supports it there.
- **Breaking change:** `developer-standalone` disappears as an agent name. The merged persona's version reflects that, and every place that dispatches to or documents `developer-standalone` is updated.

### Documentation: merged into one persona, without user-selected modes

`documentation-curator` (Standalone) and `8-documentation` merge into one persona with a **workflow** and a **standalone** mode, on the same terms as the Developer: the same mechanical trigger, the same ban on workflow tool calls in standalone mode, the same pipeline-cost condition, and the same breaking change for the `documentation-curator` agent name. This runs as Milestone 5, after the Developer merge has proven the pattern.

**One core, written once.** The two share only two partials today, but the overlap in substance is large, and the ledger agent has the weaker version of every shared part:

- **Operating Philosophy:** the curator has six principles, and the ledger agent has none.
- **Research before writing:** the curator's Documentation Research protocol (scope, read, verify against source, compile a brief, then write) replaces the ledger agent's shorter Gap Analysis. The docblock-to-README lookup is already in both, worded separately.
- **Quality rules:** documentation only, nothing speculative, verify before documenting, no stale counts, keep the existing style. The ledger agent has only the stale-counts rule as a partial.
- **Quality Checklist:** the ledger agent has none.
- **Delegation:** the ledger agent delegates only to the CTX Architect. The curator also routes to the README and Manifest Curators, and through the documentation ownership table.

**Delegation in both modes.** The workflow mode gains the curator's full delegation: to the README and Manifest Curators and through the documentation ownership table, not only to the CTX Architect. Routing a README overhaul or a manifest update to its owner is part of documentation work, inside a pipeline as much as outside it. Two consequences for the planner:

- A documentation pass inside a work package can now update a README or the project manifest through a sub-agent. The workflow specification and the pipeline documentation describe this.
- The ledger personas also run under the orchestrator (deep-agents target). Each new delegation has to work on every target the persona builds for, and the targets that cannot dispatch to a given sub-agent need a defined fallback, such as reporting the routed item in the pipeline comments.

Only the workflow mode has the work package input, reviewer `documentation-forward` items, observation capture, artifact and acceptance-criteria declaration, rework handling, PASS/FAIL, the ledger loop and the handoff.

**No Update, Audit or Create modes.** Switching between them made sessions awkward, and the request is normally clear about what is wanted. Standalone mode becomes a single workflow: session conditionals, research scoped from the request, then act, self-check, delegate, summarize. The three modes were each protecting something, and that protection moves into rules that hold in every session:

- **Report-only requests write nothing.** Where the request asks for a check or a report, no file is modified and no owning agent is dispatched. The persona asks only where the request does not say whether it wants changes or a report. Asking for a mode at the start of every session goes away.
- **Approval before creating or reorganizing.** This is already a standalone Core Rule, independent of mode, and it carries over unchanged.
- **One summary.** The Update Summary and the Audit Report merge into one output whose sections appear when they apply. Findings, severities and undocumented areas come in when nothing was changed. Changed files and routed documents come in when something was.

### Naming

The merged personas keep their ledger names (`3-developer`, `8-documentation`) and stay in the ledger suite. Standalone use goes through the agent launcher in Claude Code and through name completion in VS Code, so the numbered names do not get in the way.

### Removing a persona

Retiring or merging a persona covers everything that points at it: the suite README catalogue, `shared/workflow-manifest.json`, the hub manifests that name it (`cross-system-dependencies.md`, `plan-folders.md`), `mcp-server/AGENTS.md`, the visual workflow guide, and any persona that dispatches to it. Its generated files have to be removed from the global agent folders as well, since a rebuild does not delete them. Implementation history stays as it is.

## Tool Grant Review

Every persona in all three suites is reviewed for the ledger tools it should be granted. The question for each one is which tools it would actually call at an identifiable workflow step. A grant without a step that uses it is noise, so "it might be useful" is not enough.

Ledger tools likely to matter outside the workflow suites:

- `ledger_ping`, `ledger_help`: come with any ledger grant.
- `ledger_list_references`, `ledger_get_reference`: personas that declare references (covered above).
- `ledger_search_insights`, `ledger_list_insights`: personas that benefit from the knowledge base before acting, such as plan review, research and implementation.
- `ledger_add_insight`: personas that produce reusable findings.
- `ledger_generate_error_code`, `ledger_list_temporary_error_codes`: already granted to the Developer and Web GUI Specialist.
- `ledger_add_task`, `ledger_search_tasks`: personas that find out-of-scope follow-up work, such as auditors and reviewers.
- `ledger_import_standalone`, `ledger_update_synthesis`: the Developer's end-of-plan synthesis and archival.

Exempt from the review: the **Recipe Curator** and the **Persona Curator**. Unrelated projects without the ledger use them (see Not Candidates and Deferred).

The review produces a grant matrix (persona × tool, with the workflow step that justifies each grant). **The matrix is a sign-off checkpoint:** the user reviews and approves it before any grant is applied. Grants that write to the ledger (`ledger_add_task`, `ledger_add_insight` and the like) need particular attention. Once approved, the matrix is applied in the persona metadata on both targets, together with `mcp_server_name` where a persona gains its first ledger tool.

Build and documentation consequences:

- Personas constraint 14 (anchor `c19`) states that standalone personas "have no MCP server dependency". It needs rewriting to match the new definition. The planner decides whether `mcp_server_name` moves into the standalone `_shared.yaml`, with the two exempt personas opting out, or stays a per-persona field.
- The standalone and ledger-support READMEs describe the split between the suites by MCP dependency. Both are updated: the line now falls between workflow-based and not workflow-based.

## Deferred

- **Design Guide via the reference tool:** The Persona Curator keeps loading the Design Guide from a copied file, and the guide sync to downstream projects stays as it is. Downstream consumers do not run the ledger, so downloading the guide remains their only way to get it. Revisit once the reference tooling is in place.

## Extraction Candidates

Survey of the rendered Claude Code output of all 45 personas (2026-12-17). The test for a candidate: the agent consults the material at one identifiable step or in one mode, not throughout the session. Size alone does not qualify a section. Word counts are approximate and measured on the rendered output.

### Shared Partials

A shared partial counts once for each persona that includes it, so extracting it saves words in every one of them.

| Partial | Words | Used by | Candidate material | Assessment |
|---|---|---|---|---|
| `browser-tool` | 1,190 | 9 personas | The Commands table and Usage Notes (~800). The intro and Constraints stay. | Strong. Only sessions that drive a browser read it. The command's own `--help` may already cover part of it, so some lines could simply be deleted instead of extracted. |
| `documentation-ownership` | 780 | 3 personas | The document → owning agent routing table | Strong. Consulted only when content has to be routed to another owner. |
| `planner-operating-modes` | 1,390 | 2 Planners | Synthesis Rework Mode and Milestone Plans (~1,060) | Good. Each applies only in sessions that take that path. |
| `release-history-archiving` | 440 | Changelog and WhatsNew Curators | The whole partial | Good. Archive mode only. |

### Individual Personas

| Persona | Words | Candidate material | Est. saving |
|---|---|---|---|
| Dependency Curator (pilot) | 12,000 | Ecosystem Reference (1,080), Decision Ledger format (850), the three mode-specific output templates (1,720), Health Rating rubric (Audit mode only, ~600) | ~4,200 (35%) |
| Ledger Doctor | 5,000 | The repair catalogue, 13 repairs (1,740). Each repair is looked up after the diagnosis names the anomaly. | ~1,700 (35%) |
| Manifest Curator | 8,900 | The Curation Log format (890) and the Discrepancy Report template (300, Audit only) | ~1,200 (13%) |
| Workspace Architect | 6,200 | Amend Routing (450, Amend mode only). The Plan File format (1,100) is read in most sessions, so it is a weak candidate. | ~450–1,550 |
| Git Committer | 4,650 | Plan Folder File Classes (390) and Generated Artefact Classes (490): classification tables used at one step | ~880 (19%) |
| Agents.md Curator | 4,950 | AGENTS.md Specification (310) and Generated Artefacts Routing (325) | ~630 (13%) |
| Usage Scenarios Curator | 5,000 | Generate and Verify output formats (~270 each, one used per mode) | ~270 |
| Ledger Orchestrator Runner | 3,000 | Common Errors and Fixes (290), a symptom lookup table | ~290 |

### Not Candidates

- **Material used in every session:** the Planner's Plan Output Template, the Plan Auditor's phase checks, the Changelog and WhatsNew formatting rules, the Coordinator's Monitoring Protocol.
- **Constraint and dispatch partials:** `subagent-briefing` and `subagent-wait-claude-code` (15 personas each). They act at dispatch time and are always in force.
- **Persona Curator:** downstream projects without the ledger use it, so it waits on the deferred Design Guide item.
- **Recipe Curator:** its formats are domain conventions used every session, and it has no reason to depend on the ledger.

### Side Finding

The Dependency Curator renders its AX Feedback section three times, once inside each mode's workflow (~110 words each). This is a separate defect from reference extraction, and the pilot can fix it at the same time.
