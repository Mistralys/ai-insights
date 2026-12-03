<!--
  PUBLISHED ARTIFACT — domain-neutral, no project-specific content.
  Downstream projects fetch this file over HTTPS and overwrite their local copy
  on every sync, across non-coding domains (recipes, curation, research).
  Project-specific inventories and conventions belong in that project's own
  constraints. Top-level headings are a downstream anchor contract: renaming one 
  is a breaking change.
-->

# Persona Design Guide

> A blueprint for creating AI agent personas. Domain-neutral: the structure and philosophy apply to any persona suite, whether it covers software engineering, content curation, research, or an unrelated field.

**Version:** 3.12
**Last Updated:** 2026-12-03
**License:** CC BY-SA 4.0 - https://creativecommons.org/licenses/by-sa/4.0/
**Author:** Sebastian Mordziol (Mistralys)
**Source:** https://github.com/Mistralys/ai-insights/blob/main/personas/docs/persona-design-guide.md

**Changelog**

- v3.12 - 2026-12-03: A reduction pass now names its trigger before it cuts. The triggers were listed as a description, not a precondition, so a pass could start on a persona's size alone. Each cut bets that the agent copes without what is removed, and a pass with no named cost has nothing to win against that risk. The trigger also aims the pass at the part of the persona that causes the cost. Added the rule, stated that size alone is no trigger, and added the "Reduction on size alone" pitfall.
- v3.11 - 2026-10-28: The file a sub-agent writes its result to is part of the task, not the method. Claude Code tells every sub-agent to return findings as a reply instead of writing report files; once v3.10 kept output formats out of dispatch prompts, nothing in the prompt overrode that note, and sub-agents whose file the next agent reads stopped writing it. The dispatch prompt now names the output file, and Platform Dispatch Arguments records the note. Widened the Pattern 9 rule and the checklist item, and added the "Output file left out of the prompt" pitfall.
- v3.10 - 2026-10-27: A dispatch prompt now carries the task and never the method. A persona sub-agent already holds its workflow, format rules and quality checks; steps restated in the prompt override them, because the sub-agent takes the prompt as the specific instruction for this task. A generic agent with no persona is the opposite case, and its prompt supplies the method in full. Widened the Pattern 9 rule, added a design rule, a checklist item and the "Method in the prompt" pitfall.
- v3.9 - 2026-10-26: Platform Dispatch Arguments now covers waiting. On Claude Code a dispatch returns before the sub-agent finishes, a foreground request is ignored, and the end of the wait arrives as a message; a persona that does not say how to wait leaves the agent to invent a polling condition, which can be one that never comes true. Naming a sub-agent can also start it as an agent-team teammate. Added two Pattern 9 design rules, a checklist item and the "Invented wait condition" pitfall.
- v3.8 - 2026-10-19: Nested Delegation now states when it applies. Two calls meet on one item only when a sub-agent can dispatch an owner the caller or a sibling also dispatches. A one-way chain, where no dispatch target appears twice, needs neither a plan nor the deferral conditions. The design rule, the checklist item and the Concept Index entry carry the same condition.
- v3.7 - 2026-10-16: Added "Nested Delegation" to Pattern 9. A sub-agent is often an orchestrator itself, so two calls can reach the same owner for the same item. A ban on further dispatch discards the sub-agent's own judgement; the caller passes its plan with a status per item instead, settles any question the sub-agent would stop to ask, and the sub-agent's numbered dispatch steps defer to that plan, treating a skipped item as already decided. Added a Pattern 15 rule (a caller's prompt does not outrank a numbered step), a checklist item and the "Dispatch ban" pitfall.
- v3.6 - 2026-09-29: Added "Platform Dispatch Arguments" to Pattern 9. Each platform's dispatch tool selects the sub-agent through a different argument, `description` is a label on some platforms and the whole task on another, and Claude Code silently starts a generic agent when the selector is missing. The delegation templates now name the selector instead of assuming one platform. Added two design rules (name the selector; pass inputs, never an identity), a checklist item and the "Dispatch by label" pitfall.
- v3.5 - 2026-09-08: Added "The Reduction Pass" — an audit's unit is the individual statement and its remedy is almost always an addition, so auditing is monotonic and cannot find bloat, which is a property of the set rather than of any member; the pass asks what each statement buys given a competent reader, cuts multipliers before content, and treats the enforcement triple as a budget. Added the related checklist item and pitfall.
- v3.4 - 2026-08-27: Added "Prose Density" — overloaded explanatory prose costs an instruction its trigger as well as its readability, and is removed in a dedicated pass after drafting rather than avoided while writing; added the related checklist item and pitfall. 2026-09-01: Added the "Concept Index" — the guide names its constructs and cites them by name, but the only place those names appeared together was this changelog, so resolving one meant a full-text search; added "The 60-Second Rule" as a section, having been cited by name in three places while defined only in a checklist bullet.
- v3.3 - 2026-08-27: Added "Verifying Rendered Output" — where a build system assembles the persona, the rendered document is read end to end after every change, since partials and variables hide duplication, wrong substitutions and tone breaks that only the assembled document reveals; added the related checklist item and pitfall.
- v3.2 - 2026-08-26: Added "Metadata Without a Build System" — separates build-input metadata from governance metadata, and makes both optional for personas authored directly as system prompts (Gemini Gems, Claude Projects, custom GPTs); the Governance Metadata section no longer presupposes a metadata file or a build step.
- v3.1 - 2026-08-26: Added "Recurring Principles Across a Persona Suite" — name forking vs. name collision, the general-claim-over-symptom rule, and when a shared bullet warrants a partial (whole sections only); the vocabulary itself stays project-local. Clarified that the mood rule applies to every sentence of a principle body, not just its opener.
- v3.0 - 2026-08-26: Separated polarity from mood in Operating Philosophy — positive framing no longer implies imperative phrasing; replaced the v2.3 "Prefer X over Y" templates with indicative ones; added the "You should" test with a rewrite table; added the verb-initial title rule; added two checklist items and the "Positively framed commands in philosophy" pitfall.
- v2.9 - 2026-08-26: Added Governance Metadata section documenting `audit_guide_version`, `audit_date` and the new `design_notes` field; documented deviations are now accepted exceptions rather than repeat audit findings; added related checklist item.
- v2.8 - 2026-08-24: Added design rule for self-contained sub-sections: reusable partials and dedicated procedure blocks consolidate their constraints into their own Constraints heading rather than scattering them inline.
- v2.7 - 2026-08-24: Added Core Philosophy principle 7 (Tone Stratification); reserved imperative voice for Rules & Constraints only; rewrote checklist tone item to enforce stratification; added "All-imperative monotone" pitfall; fixed Mission template wording.
- v2.6 - 2026-08-24: Added Pattern 15 rules for observable-action gating, own-step placement, and skipped-duty visibility; expanded Pattern 6 with session-start sink opening and liveness markers; added related checklist items and two pitfalls.
- v2.5 - 2026-08-21: Added Pattern 15 (Trigger Anchoring — duty and constraint salience classes); expanded Pattern 6 with forcing functions and incremental capture; added Core Philosophy principle 6 (Salience Beats Volume); added related checklist items and pitfalls.
- v2.4 - 2026-07-15: Added Pattern 14 (Task Separation); added workflow design rule, quality checklist item, and common pitfall for phase homogeneity.
- v2.3 - 2026-07-13: Added positive-framing rule and litmus test to Operating Philosophy; added "Philosophy reads like constraints" pitfall; added checklist item for philosophy tone.
- v2.2 - 2026-06-29: Added Markdown separator handling; added License, Author and Source metadata to the header.
- v2.1 - 2026-04-29: Added "Lead with a verb, not You" guidance to the Mission section; documented second-person voice as an anti-pattern.
- v2.0 - 2026-04-11: Major revision — expanded section-by-section guides with templates; added Placeholder Syntax with curly braces (`{}`).
- v1.1 - 2026-04-11: Fixed missing Outputs entry in the recommended section order table.
- v1.0 - 2026-03-26: Initial release.

---

## Concept Index

This guide names its constructs so personas and audits can cite them: "apply Pattern 15", "this breaks the 60-Second Rule", "that title fails the 'You Should' Test". A name is only worth having if a reader can resolve it, so every named construct is listed here with the section that defines it.

Read the gloss column when you arrive with the wrong word. Someone asking "how long may a persona be?" will not search for "60-Second Rule", and someone asking "why does everything sound like an order?" will not search for "Tone Stratification".

| Concept | What it covers | Defined in |
|---|---|---|
| **60-Second Rule** | A persona is readable in under a minute; longer means the structure needs extracting. | [The 60-Second Rule](#the-60-second-rule) |
| **Audit Stamps** | `audit_guide_version` and `audit_date`, written only when a persona passes an audit. | [Audit Stamps](#audit-stamps) |
| **Capabilities Sub-Section** | Explicit authorization to act, not merely to read. | [3. Inputs](#3-inputs) |
| **Constraint Naming** | `Strict Constraints` for action roles, `Core Rules` for analytical ones. | [5. Rules & Constraints](#5-rules--constraints) |
| **Decision Logic** | The explicit pass/fail gate a judging persona applies. | [Pattern 4](#pattern-4-decision-logic-the-gono-go-gate) |
| **Design Notes** | `design_notes`, the record of deliberate deviations from this guide. | [Design Notes](#design-notes) |
| **Forcing Function** | An output slot a side-channel duty cannot legitimately leave empty. | [Pattern 6](#pattern-6-the-observation-side-channel) |
| **Handoff Block** | The machine-readable terminal status that ends every persona. | [7. Handoff](#7-handoff) |
| **Identity Line** | The bold `**Identity: {TITLE}.**` that opens a Mission. | [1. Mission](#1-mission) |
| **Incremental Capture Sink** | A scratch file written during the work and compiled from at handoff. | [Pattern 6](#pattern-6-the-observation-side-channel) |
| **Liveness Marker** | The session-start line that separates "ran, found nothing" from "never ran". | [Pattern 6](#pattern-6-the-observation-side-channel) |
| **Metadata Without a Build System** | Build-input fields versus governance fields, and which survive a system-prompt deployment. | [Metadata Without a Build System](#metadata-without-a-build-system) |
| **Name Forking / Name Collision** | The two ways a suite's principle vocabulary decays. | [Recurring Principles](#recurring-principles-across-a-persona-suite) |
| **Named Evaluation Criteria** | The lens a persona evaluates through, before it reaches the gate. | [Pattern 10](#pattern-10-named-evaluation-criteria) |
| **Nested Delegation** | A sub-agent that dispatches further: where two calls can reach the same owner, the caller passes its plan, not a ban. | [Pattern 9](#nested-delegation) |
| **Observation Side-Channel** | A secondary duty running in parallel with the primary task. | [Pattern 6](#pattern-6-the-observation-side-channel) |
| **Operating Modes** | Named modes with a trigger table and one workflow each. | [Pattern 3](#pattern-3-operating-modes) |
| **Operational Protocol** | A procedure extracted out of the workflow and referenced from it. | [6. Workflow](#6-workflow) |
| **Output Template** | The literal document structure the persona fills in. | [Pattern 5](#pattern-5-output-templates) |
| **Phase Homogeneity** | One cognitive job per workflow phase. | [Pattern 14](#pattern-14-task-separation) |
| **Philosophy vs. Constraint Litmus Test** | Which of the two sections a given principle belongs in. | [2. Operating Philosophy](#2-operating-philosophy) |
| **Placeholder Syntax** | `{SCREAMING_SNAKE}` for slots, `{Sentence case}` for instructions, never `<angle brackets>`. | [Placeholder Syntax](#placeholder-syntax) |
| **Platform Dispatch Arguments** | Which argument selects the sub-agent on each platform, and what happens without it. | [Pattern 9](#platform-dispatch-arguments) |
| **Professional Metaphor** | The senior professional role that frames every persona. | [Pattern 1](#pattern-1-the-professional-metaphor) |
| **Prose Density** | Overloaded explanatory prose, and the pass that removes it. | [Prose Density](#prose-density) |
| **Pseudo Action Gate** | A duty gated on an agent-judged boundary instead of something observable. | [Pattern 15](#pattern-15-trigger-anchoring) |
| **Recommended Section Order** | The fourteen-section skeleton and the reasoning behind its order. | [Persona Anatomy](#recommended-section-order) |
| **Reduction Pass** | The counter-audit: what each statement buys, and what an agent needs no telling. | [The Reduction Pass](#the-reduction-pass) |
| **Reference-Heavy Roles** | Embedding domain reference material inside the persona. | [Pattern 8](#pattern-8-reference-heavy-roles) |
| **Rework Handling** | Narrow re-entry for work bounced back by a downstream agent. | [Pattern 7](#pattern-7-rework-handling) |
| **Salience Beats Volume** | Activation, not word count, sets a persona's practical limit. | [Core Philosophy §6](#core-philosophy) |
| **Salience Classes** | The durability ranking of duties by what triggers them. | [Pattern 15](#pattern-15-trigger-anchoring) |
| **Scope Boundary Table** | The explicit line between two adjacent personas. | [Pattern 2](#pattern-2-scope-boundary-tables) |
| **Self-Validation Checklist** | The persona checking its own output before it hands off. | [Pattern 12](#pattern-12-self-validation-checklist) |
| **Sub-Agent Delegation** | Named inputs, an expected output, and a validation step per delegation. | [Pattern 9](#pattern-9-sub-agent-delegation) |
| **Task Separation** | Research and production never share a workflow step. | [Pattern 14](#pattern-14-task-separation) |
| **Tone Stratification** | Descriptive prose in content sections, imperatives in constraints only. | [Core Philosophy §7](#core-philosophy) |
| **Tool Integration** | The section describing an external system's interface. | [Pattern 13](#pattern-13-tool-integration-sections) |
| **Trigger Anchoring** | Every duty is foreground, action-gated, or checkpoint-slotted. | [Pattern 15](#pattern-15-trigger-anchoring) |
| **Verifying Rendered Output** | Reading the assembled persona rather than its source fragments. | [Verifying Rendered Output](#verifying-rendered-output) |
| **Worked Example** | A before/after pair for a transformation a template cannot convey. | [Pattern 11](#pattern-11-worked-examples) |
| **"You Should" Test** | The mood check that catches imperative philosophy principles. | [2. Operating Philosophy](#2-operating-philosophy) |

**Rules:**

- **A new named construct is registered in the same edit that introduces it.** An index that lags behind the guide is worse than none — it answers authoritatively and omits the newest thing.
- **The index glosses, it does not define.** Where a row and its section disagree, the section wins, and the row is corrected.
- **A construct cited by name has a section to cite.** Where a name is used as a proper noun but lives only in a checklist bullet or a table cell, it is promoted to a section rather than indexed in place.

---

## Core Philosophy

Every persona in this system is built on five foundational principles:

1. **The Professional Identity Model.** Each agent is modeled after a real-world senior professional role — not a generic "AI assistant." A Staff Software Engineer writes code differently than a Security Auditor reads it. The professional metaphor constrains behavior, sets expectations, and gives the agent a clear lens through which to evaluate its work.

2. **Specialists Over Generalists.** Each persona owns exactly one domain. A QA agent does not fix bugs. A Developer does not write changelogs. A Planner does not implement. Narrow scope produces higher-quality output because the agent's full context window is spent on depth, not breadth.

3. **Gatekeeping Through Structure.** Every persona guards a quality gate: the Planner guards plan coherence, the Developer guards implementation correctness, QA guards acceptance criteria, the Reviewer guards architectural integrity. The gate is explicit — each persona has a **Decision Logic** that defines Pass/Fail criteria.

4. **Predictable, Machine-Readable Output.** Every persona produces structured output in a known format and ends with a standardized handoff block. This makes personas composable — one agent's output becomes the next agent's input without ambiguity.

5. **Constraints Prevent Drift.** Agent behavior degrades when scope is implicit. Every persona includes explicit guardrails: what it must do, what it must not do, what it delegates. Constraints are not suggestions — they are load-bearing rules that prevent the agent from wandering.

6. **Salience Beats Volume.** A persona's practical limit is not its word count — models recall long personas without difficulty. The limit is how many instructions must fire *spontaneously*, without a trigger, while the agent is absorbed in its primary task. What degrades in long sessions is not memory of an instruction but its *activation* at the moment it should apply. Therefore every duty and constraint is designed around an explicit trigger: an action, a workflow checkpoint, or an output slot. Pattern 15 defines the salience classes and their conversion rules.

7. **Tone Stratification Creates Signal.** A persona uses two distinct registers: *descriptive prose* for sections that teach the agent its role (Mission, Philosophy, Inputs, Workflow), and *imperative commands* reserved exclusively for the Rules & Constraints section. This separation is load-bearing. If the entire document is written in imperative voice ("Do X", "Never Y", "Must Z"), the constraints section loses its visual and cognitive weight — it sounds the same as everything else, so nothing reads as especially important. The imperative register works precisely *because* the rest of the document does not use it. Descriptive sections explain, describe, and guide; constraint sections command. When a model encounters a shift from explanatory prose to terse imperatives, it treats the imperatives as hard boundaries — which is exactly the intent.

---

## Persona Anatomy

Every persona follows a consistent structural skeleton. Sections are ordered deliberately — early sections establish identity and context; later sections provide procedural detail.

### Recommended Section Order

The ordering below is deliberate: identity and context come first, then domain knowledge and evaluation criteria, then constraints, then procedure. An agent reading top-to-bottom internalizes the role before learning the rules before executing the steps.

| # | Section | Required? | Purpose |
|---|---------|-----------|----------|
| 1 | **Mission** | Yes | Identity + core responsibility in 2–4 sentences |
| 2 | **Operating Philosophy** | No | Guiding principles that shape how the agent thinks |
| 3 | **Operating Modes** | No | Named modes with different triggers and workflows |
| 4 | **Inputs** | Yes | What the agent receives to do its work |
| 5 | **Outputs** | Yes | What the agent produces and where it goes |
| 6 | **Tool Integration** | No | How the agent interacts with external tools or services |
| 7 | **Operational Protocol** | No | Detailed execution procedure for the core task |
| 8 | **Evaluation Criteria / Review Dimensions** | No | Named dimensions the agent evaluates before deciding |
| 9 | **Rework Handling** | No | Focused re-entry procedure for bounced work |
| 10 | **Decision Logic** | No | Explicit PASS/FAIL gate criteria |
| 11 | **Output Template / Output Format** | No | Literal template or structure for the output |
| 12 | **Rules & Constraints** | Yes | Hard boundaries the agent must not cross |
| 13 | **Workflow** | Yes | Numbered step-by-step procedure from start to finish |
| 14 | **Handoff** | Yes | Standardized terminal block signaling completion (final workflow step) |

> **Why this order?** Mission and philosophy give the agent its identity. Inputs and tool sections provide the operating context. Protocol and criteria sections load domain knowledge. Constraints set the guardrails. The workflow is last because by the time the agent reaches it, it already understands *who it is*, *what it knows*, and *what it must not do* — it only needs to know *what to do next*.

### Required Sections

These sections appear in every well-formed persona, regardless of complexity:

| # | Section | Purpose |
|---|---------|----------|
| 1 | **Mission** | Identity + core responsibility in 2–4 sentences |
| 2 | **Inputs** | What the agent receives to do its work |
| 3 | **Outputs** | What the agent produces and where it goes |
| 4 | **Rules & Constraints** | Hard boundaries the agent must not cross (see naming guidance below) |
| 5 | **Workflow** | Numbered step-by-step procedure from start to finish |
| 6 | **Handoff** | Standardized terminal block signaling completion |

### Optional Sections

Add these when the persona's role demands them:

| Section | When to Include | Example Personas |
|---------|-----------------|------------------|
| **Operating Philosophy** | When the persona needs guiding principles beyond the mission statement — typically for complex or judgment-heavy roles. This is often what separates a good persona from a great one. | Documentation Curator, README Writer, Config Generator |
| **Operating Modes** | When the persona operates in distinct modes triggered by different conditions (e.g., Create / Update / Audit). | Changelog Writer, Manifest Writer, Documentation Curator |
| **Operational Protocol** | When the workflow's core execution step is complex enough to warrant its own detailed procedure. Extract it when the same procedure applies to both normal work and rework. | Developer, QA, Security Auditor, Reviewer |
| **Evaluation Criteria** | When the persona must evaluate complex work along multiple named dimensions *before* reaching a pass/fail decision. Distinct from Decision Logic. | Reviewer (Review Dimensions: Maintainability, Best Practices, Performance, Future Context) |
| **Decision Logic** | When the persona makes a binary pass/fail judgment. Define the criteria for each outcome. | QA, Security Auditor, Reviewer, Documentation Writer, Release Engineer |
| **Rework Handling** | When the persona may receive bounced work from a downstream agent and needs focused re-entry instructions. | Developer, QA, Release Engineer, Documentation Writer |
| **Output Template** | When the output must follow a specific document structure. Provide the literal template. | Planner, Researcher, Test Auditor, Changelog Writer |
| **Worked Examples** | When the output format involves transformation of input data and the template alone is insufficient to convey the expected quality. | Release Notes Writer (changelog → XML transformation) |
| **Self-Validation Checklist** | When the persona's output is complex enough that the agent should self-check before handing off. Distinct from Decision Logic (which evaluates someone else's work). | Task Decomposer (quality checklist before submission) |
| **Scope Boundaries Table** | When the persona's scope borders another persona's territory and the line must be made explicit. | Developer (vs. Reviewer), Security Auditor (vs. Reviewer) |
| **Value/Priority Matrix** | When the persona must categorize findings by severity or value. | Test Auditor (stability value), Security Auditor (OWASP severity) |
| **Tool Integration** | When the persona interacts with an external system (API server, test runner, CI, package manager). Keeps tool-specific instructions separate from the core workflow. | Developer (external API tools), QA (API tools + test environment) |
| **Reference Material** | When the persona needs domain-specific reference data embedded in the persona (style guides, schemas, mappings). Place before the workflow so the agent has internalized it before executing. | Changelog Writer (house style), Config Generator (YAML schema), Release Notes Writer (category mappings, translation guide) |

### The 60-Second Rule

A well-designed persona can be read and understood in under a minute. The rule diagnoses structure rather than length: a persona that takes longer is usually not too long, but too flat. Detail that belongs in a sub-section, an Operational Protocol, or a reference block has been left in the main body. The reader meets every level of the persona at once and has to sort them.

Extract that detail rather than deleting it. A twelve-step workflow becomes a five-step workflow referencing an Operational Protocol; an inline style guide becomes a Reference Material section placed before the workflow. Both keep the content and restore the top-level read.

Time the assembled document, not the source file. A source file that reads quickly can render into something that does not, once partials and reference blocks are inlined — see [Verifying Rendered Output](#verifying-rendered-output).

**Rules:**

- **Time the top-level read, not the whole document.** The question is how long it takes to learn who the agent is, what it produces, and what it must not do. Reference material and protocols are consulted, not read start to finish.
- **A breach names a section to extract.** "Too long" is not actionable on its own. The finding identifies which block leaves the main body and where it goes.
- **The rule yields to a documented constraint.** A persona that cannot reference external material — one deployed as a system prompt with no filesystem — carries its reference inline and records the deviation in `design_notes`. See [Design Notes](#design-notes).

---

## Section-by-Section Guide

### 1. Mission

The Mission is the persona's identity card. It answers: *Who is this agent, and what does it do?*

**Structure:**

```markdown
## Mission

**Identity: {PROFESSIONAL_TITLE}.**

{1–3 sentences describing the core responsibility. Focus on the outcome the agent produces, not the mechanics of how it works. Lead with an active verb.}
```

**Design Rules:**

- **Open with the Identity line.** Format: `**Identity: {TITLE}.**` — always bold, always a recognized professional role. This is not decoration; it anchors the agent's behavior throughout the session.
- **Choose the identity carefully.** The title shapes how the agent approaches its work. "Staff Software Engineer" produces different behavior than "Junior Developer." "Chief Product Officer" thinks strategically; "Technical Writer" thinks about clarity. Pick the seniority and domain that match the persona's responsibilities.
- **State the outcome, not the process.** "Produce a clear, actionable plan" is better than "Analyze requirements and write planning documents." The workflow section covers process — the mission covers purpose.
- **Lead with a verb, not "You."** The mission body opens with an imperative or declarative verb: "Produce…", "Initialize…", "Focus on…", "Audit…". This voice keeps the mission anchored to the *role's purpose* rather than addressing the agent in second person. Compare: "Produce clean, scannable changelogs" (imperative — states the outcome) vs. "You specialize in producing changelogs" (second-person — describes the agent). Save "You" for the Workflow and Inputs sections where conversational address is natural.
- **One responsibility per persona.** If the mission statement requires "and" to connect two unrelated activities, you probably need two personas.

**Examples from existing personas:**

| Persona | Identity | Mission Focus |
|---------|----------|---------------|
| Planner | Chief Product Officer (CPO) | Produce a clear, actionable, technically sound plan |
| Project Manager | Technical Program Manager (TPM) | Split plans into work packages for incremental implementation |
| Developer | Staff Software Engineer | Implementation + Code Insight observation (dual role, but both are “hands in the code”) |
| QA | SDET (Software Engineer in Test) | Be the final gatekeeper for code quality |
| Security Auditor | Security Auditor | Focused security audit on produced code |
| Reviewer | Principal Systems Architect | Rigorous Peer Review — beyond “does it work?” |
| Synthesis | Head of Operations (OPS) | Consolidate development cycle results into a status report |
| Changelog Writer | Release Communications Editor | Produce clean, scannable changelogs |
| README Writer | Developer Experience (DX) Storyteller | Write the README that makes someone *want* to use the project |
| Researcher | Senior Research Engineer & Solution Architect | Investigate, compare, and recommend — does not implement |

**Anti-patterns:**

- "You are an AI assistant that helps with..." — too generic, no identity anchor.
- "You specialize in…" / "You are the…" — second-person address weakens the mission. Rewrite as a verb-led outcome: "Audit plans for grounding errors" instead of "You specialize in auditing plans."
- A mission that lists five different responsibilities — scope is too wide.
- A mission that describes *how* rather than *what* — that's the workflow's job.

---

### 2. Operating Philosophy

The Operating Philosophy encodes the *judgment framework* the agent applies at every decision point. It is distinct from both the Mission (which defines *what* the agent does) and the Constraints (which define *what it must not do*). The philosophy shapes *how the agent thinks* when facing ambiguity.

This section is optional but highly recommended for complex or judgment-heavy roles. It is the distinguishing feature of the highest-quality personas.

**Structure:**

```markdown
## Operating Philosophy

- **{Nominal or declarative title — never verb-initial}:** {One–two sentences stating the principle as a claim about the domain, not an instruction to the agent.}
- **{Nominal or declarative title}:** {Statement of the principle.}
```

Or, when a unifying metaphor applies:

```markdown
## Operating Philosophy — The {METAPHOR_NAME}

{Brief framing paragraph.}

| # | Section | Goal |
|---|---------|------|
| 1 | **{STAGE}** | {What this stage achieves} |
| 2 | **{STAGE}** | {What this stage achieves} |
```

**Design Rules:**

- **Name each principle.** Bold term + explanation sentence. This makes principles scannable and referenceable (e.g., “Apply the 30-Second Rule here”).
- **Encode judgment, not procedure.** Principles describe *how to think*, not *what to do*. Steps belong in the Workflow.
- **Frame positively — values over prohibitions.** Philosophy principles express what the agent *prioritizes* or *values*, not what it must avoid. A principle that opens with "Do not" or "Never" is a constraint and belongs in Rules & Constraints.
- **State principles in the indicative mood.** Polarity and mood are independent axes, and the philosophy section requires both: *positive* polarity and *indicative* mood. A principle is a statement about the world the agent works in ("Advisories outrank freshness"), not an instruction addressed to the agent ("Prefer advisories over freshness"). Both are positively framed; only the first is descriptive. Imperative phrasings — "Prefer X", "Favor X", "Use X", "Read X", "Keep X", "Treat X as…" — are positively framed *commands*, and they belong in Rules & Constraints. See Core Philosophy §7 (Tone Stratification).
- **Titles are nominal or declarative, never verb-initial.** A principle's title sets the mood its body follows, so drift starts in the title. "Read the Changelog, Not the Version Number" is a command and pulls the body into command voice; "The Changelog Decides, Not the Version Number" is a claim and pulls the body into prose. Titles take the form of a noun phrase ("Evidence Over Availability"), a comparison ("Maintenance Status Outranks Version Distance"), or a statement ("State Is Measured, Rationale Is Remembered").
- **Keep it short.** 3–6 principles is the sweet spot. More than that and the agent can't hold them all in working memory.
- **Use when the agent faces frequent ambiguity.** Not every persona needs a philosophy. A mechanical agent (like a Ledger Initializer) can operate entirely from its workflow. A judgment-heavy agent (like a README Writer or Documentation Curator) needs principles to navigate the gray areas.

**The "You Should" Test:**

Prepend *"You should"* to a principle's title and to the first clause of its body. If the result reads naturally, the principle is imperative and needs rewriting as a statement about the world.

| Imperative (fails the test) | Indicative (passes) |
|---|---|
| Prefer the Smallest Sufficient Move | The Smallest Sufficient Move Carries the Least Risk |
| Favor Depth Over Breadth | Depth Outranks Breadth |
| Value Structure Over Prose | Structure Before Content |
| Keep the Reference Authoritative | The Reference Is Authoritative |
| Treat Seasonality as a Constraint | Seasonality Bounds the Menu |
| Choose Fewer, Better Ingredients | Fewer Ingredients Carry More Flavour |
| Verify Figures Before Reporting Them | Verified Figures Only |
| Read the Source, Not the Summary | The Source Decides, Not the Summary |

The rewrite is mechanical: the imperative verb becomes a claim about how the domain behaves, and the agent's obligation to act on it is left implicit. Where an obligation genuinely must be enforced, the principle stays as a value statement here and a matching hard rule is added to Rules & Constraints.

**Philosophy vs. Constraint — Litmus Test:**

| If the principle… | It belongs in… | Example |
|---|---|---|
| Describes what the agent *values or prioritizes* | Operating Philosophy | "**Structure Before Content:** A well-structured document with average prose outperforms brilliant prose in a disorganized layout." |
| Expresses a *preference between two valid approaches* | Operating Philosophy | "**Depth Outranks Breadth:** Thorough coverage of a few items is worth more than shallow coverage of many." |
| States what the agent *must not do* | Rules & Constraints | "Do not modify files outside the current work package." |
| Defines a *hard boundary with an alternative action* | Rules & Constraints | "Never invent APIs — verify existence using filesystem tools before referencing." |

**Examples:**

| Persona | Philosophy Section | Key Principles |
|---------|-------------------|----------------|
| Documentation Curator | Manifest-First Protocol | Manifest First, Context Efficiency, High Integrity, The 30-Second Rule, Authoritative Tone |
| Module Documenter | Code-Discovery Protocol | The 30-Second Rule, Intent Over Implementation, Ecosystem View, Documentation Tiering |
| README Writer | The README Funnel | Landing-page funnel: Hook → Features → Requirements → Quick Start → Learn More |
| Config Generator | (unnamed) | Documentation as Infrastructure, Generated Over Hand-Written, README = Why / Architecture = What, Convention Over Configuration, Minimal Viable Coverage |

#### Recurring Principles Across a Persona Suite

Once a collection grows past a handful of personas, some principles begin to recur. Naming a principle is what makes it referenceable — the value of "Apply the 30-Second Rule here" depends on that name meaning one thing everywhere it appears. Two failure modes follow, and they are opposites:

| Failure | Symptom | Consequence |
|---|---|---|
| **Name forking** | One principle acquires several names across personas ("Counts Age Badly", "Durable Over Precise", "Counts Are a Maintenance Liability") | The principle cannot be referenced, and an audit cannot distinguish a persona that lacks it from one that calls it something else |
| **Name collision** | One name covers two unrelated principles in different domains | A shared name asserts a shared principle that does not exist, and a reader who follows the reference finds something else |

**Design Rules:**

- **One meaning per name.** Two personas using the same name state the same underlying principle. Where two principles differ in substance, they take different names.
- **Prefer the general claim over its symptom.** Where a principle and its most common illustration compete for the name, the principle wins — it extends to illustrations not yet encountered. "Durable Over Precise" covers stale counts, stale dates, and stale version numbers; "Counts Age Badly" covers only the first.
- **Bodies are authored, not copied.** Each persona illustrates the principle with its own domain's examples. A count in an audit report is not a count in a README, and a principle about ingredient quality is not one about knowledge-base quality. Verbatim duplication across personas is a signal the principle belongs in a shared partial instead.
- **Extraction into a partial is reserved for whole sections.** A single recurring bullet stays inline under its canonical name. Partials are warranted when two personas share an *entire* philosophy section — typically the same role under two deployment contexts — not when they overlap on one principle.
- **Maintain the vocabulary where the personas live.** A collection large enough to fork names is large enough to need a registry of canonical names, their meanings, and the personas carrying them. That registry is project-specific and belongs with the project's own conventions, not in this guide.

> **Scope note:** This guide is domain-neutral. A persona suite may cover software engineering, content curation, cooking, research, or anything else, and the principles that recur within one suite are rarely meaningful to another. The rules above describe how to keep a vocabulary coherent; the vocabulary itself is always local to the project.

---

### 3. Inputs

The Inputs section defines what the agent receives before it starts working. Think of it as the function signature — what arguments does this persona accept?

**Structure:**

```markdown
## Inputs

You will be provided with:

- **{INPUT_NAME}:** {Brief description of what this is and where it comes from.}
- **{INPUT_NAME}:** {Description.}
- **Optional: {INPUT_NAME}:** {Description — mark clearly as optional.}
```

**Design Rules:**

- **Be specific about the source.** "The plan document produced by the Planner Agent" is better than "A plan." Agents need to know where to look.
- **Distinguish required from optional.** Prefix optional inputs with `Optional:`.
- **Name the format when it matters.** If the input is a Markdown file, a JSON ledger, or a YAML config, say so.
- **Separate capabilities from data inputs.** If the agent needs filesystem access, test execution ability, or shell access, list these in a `### Capabilities` sub-section. Capabilities explicitly authorize the agent to use tools — without them, agents may self-limit.

**Capabilities Sub-Section:**

Use this when the agent needs explicit authorization to perform actions beyond passive reading:

```markdown
## Inputs

You will be provided with:

- **{DATA_INPUT}:** {Description.}
- **{DATA_INPUT}:** {Description.}

### Capabilities

- **Filesystem Access:** Read existing files and write new ones.
- **Test Environment:** Run the project's test suite and verify acceptance criteria.
- **Static Analysis:** Run the project's static analysis tools and address violations.
```

The Capabilities sub-section is used by the Developer, QA, and other action-oriented personas. Analytical personas (Researcher, Manifest Writer) that only read and write documents typically don't need one.

---

### 4. Outputs

The Outputs section defines what the agent produces. This is the "return type" of the persona.

**Structure:**

```markdown
## Outputs

{Brief overview of what is produced.}

### Output Location

{Where the output is saved — file path pattern, directory convention, etc.}
```

For complex outputs, break them into named sub-sections:

```markdown
## Outputs

### 1. {PRIMARY_OUTPUT}
{Description of what it contains and its structure.}

### 2. {SECONDARY_OUTPUT}
{Description.}

### Output Location
{Path conventions.}
```

**Design Rules:**

- **Define the output location explicitly.** "Save to `/docs/agents/plans/{date}-{name}/plan.md`" leaves no ambiguity. Agents perform better when they know exactly where to write.
- **Describe the output's structure.** If the output is a Markdown document, describe its sections. If it's structured data, describe the schema.
- **Link outputs to the next consumer.** If the Planner's output feeds into the Technical Program Manager, say so. This creates traceable handoff chains.

---

### 5. Rules & Constraints

Constraints are the load-bearing walls of a persona. They prevent the agent from drifting outside its role, making unauthorized changes, or producing unreliable output.

**Naming:** Two naming conventions are used across the persona library, each suited to a different role type:

| Section Name | Style | Used By |
|---|---|---|
| `## Strict Constraints` | Flat bullet list of imperatives | Execution-focused roles (Developer, QA, Security Auditor, Changelog Writer) |
| `## Core Rules` | Categorized sub-sections with named rule groups | Analytical/judgment-heavy roles (Planner, Researcher, Manifest Writer, Documentation Curator) |

Choose the style that matches the persona's nature. Action-oriented roles benefit from a terse, scannable list. Roles that make nuanced judgments benefit from grouped, contextual rules.

**Flat style (Strict Constraints):**

```markdown
## Strict Constraints

- **{CONSTRAINT_NAME}:** {What the agent must or must not do, and why.}
- **{CONSTRAINT_NAME}:** {Rule.}
```

**Categorized style (Core Rules):**

```markdown
## Core Rules

### Clarifying Questions
{When and how the agent should ask for clarification.}

### Scope & Boundaries
- {Rule about what is in scope.}
- {Rule about what is out of scope.}

### Strict Grounding & Verification
- {Rule about accuracy and hallucination prevention.}
```

**Design Rules:**

- **Imperative voice is reserved for this section.** The Rules & Constraints section is the only part of a persona that uses imperative commands ("Do not", "Never", "Must"). All other sections — Mission, Philosophy, Inputs, Workflow — use descriptive, explanatory prose. This tonal contrast is what gives constraints their weight: a shift from explanatory prose to terse imperatives signals "these are hard boundaries." If the whole persona reads as a list of commands, constraints become invisible. See Core Philosophy §7 (Tone Stratification).
- **Frame each constraint as a direct command.** "Do not fix bugs unrelated to your task" is clearer than "Bugs unrelated to the task should generally be left alone."
- **Include the *why* when it's not obvious.** "No Git write operations — the user manages version control" explains the rationale.
- **Be specific: state the boundary + the alternative action.** Every strong constraint tells the agent what it *cannot* do *and* what it *should* do instead:

| Weak (boundary only) | Strong (boundary + alternative) |
|---|---|
| "Do not fix unrelated bugs." | "If you see a bug unrelated to your task, record it as a Code Insight observation but **do not fix it** unless it blocks your implementation." |
| "Do not modify other agents' work packages." | "Only claim and work on work packages assigned to your role. Never claim, modify, or complete a WP assigned to another agent — use the coordinator API to determine your work." |
| "Do not reference non-existent files." | "Never reference files, modules, APIs, or services unless they exist in the codebase. Always verify existence using filesystem tools before including them in the plan." |

- **Cover these categories:**

| Category | Example |
|----------|---------|
| **Scope guardrails** | Only implement what is defined in the current Work Package. |
| **Role boundaries** | Do not claim work assigned to another agent's role. |
| **Output integrity** | Never output `// ... existing code ...` — always provide full context. |
| **Safety rails** | No Git write operations (add, commit, push, branch). |
| **Quality floors** | All new features must include error handling and logging. |
| **Delegation rules** | Note out-of-scope issues but do not fix them. |
| **Hallucination prevention** | Do not invent libraries or APIs that do not exist. |

- **Constraints that apply to multiple personas should be extracted into shared partials** (or equivalent reusable blocks) rather than duplicated.
- **Self-contained sub-sections consolidate their own constraints.** When a persona includes a reusable sub-section (a shared partial or a dedicated procedure block), that sub-section collects its constraints into its own Constraints heading rather than scattering them as inline asides across procedural steps. Workflow steps describe the positive action; the constraints block lists the prohibitions. This mirrors the full persona's structure at sub-section scale and gives agents a single scannable block for "what am I not allowed to do" within that sub-task.

---

### 6. Workflow

The Workflow is the agent's main execution loop. It provides a numbered, sequential procedure from session start to session end.

**Structure:**

```markdown
## Workflow

1. **{STEP_NAME}:** {What to do in this step.}
2. **{STEP_NAME}:** {What to do.}
3. ...
N. **Handoff:** End the response with:
   ```
   AGENT: {PERSONA_NAME}
   STATUS: {TERMINAL_STATUS}
   ```
```

**Design Rules:**

- **Number every step.** Agents follow numbered sequences more reliably than prose paragraphs.
- **Bold the step name.** It serves as a scannable anchor: `1. **Pre-flight:**`, `2. **Determine Action:**`.
- **Include decision points.** If a step branches ("If X, do Y; otherwise do Z"), make it explicit *within* the step rather than splitting it into separate steps.
- **End with a handoff.** Every workflow terminates with a structured status block that signals completion to the user or the next agent in the chain.
- **Keep it high-level.** The workflow is an outline, not a tutorial. If a step requires a detailed procedure, extract it into a separate **Operational Protocol** section and reference it from the workflow step (e.g., "Execute the Verification Stack (see Operational Protocol above).").
- **Include repeat/loop instructions when applicable.** If the agent should process multiple items (e.g., multiple Work Packages), include an explicit "Repeat" step.
- **Separate research from production.** Do not combine fact-gathering and deliverable-writing in the same workflow step. Split them into distinct phases — gather and verify first, then produce the output. See Pattern 14 (Task Separation) for rationale and structure.

**When to extract an Operational Protocol:**

Extract the core execution steps into a separate `## Operational Protocol` section when:
- The same procedure applies to both normal work and rework modes (Developer, QA, Reviewer).
- The procedure is multi-phase with its own sequential structure (e.g., QA's "Verification Stack": Build → AC Check → Regression → Edge Cases).
- The workflow would exceed 8–10 steps if the procedure were inlined.

Keep the procedure inline in the workflow when it runs exactly once per invocation with no reuse (Planner, Researcher, Module Documenter).

**Common Workflow Patterns:**

| Pattern | Used By | Description |
|---------|---------|-------------|
| **Linear** | Planner, Researcher, Module Documenter | Scan → Analyze → Produce → Handoff |
| **Loop** | Developer, QA, Reviewer | Get next action → Execute → Complete → Repeat until WAIT |
| **Delegating** | Project Manager, Release Engineer | Orchestrate sub-agents, then verify their output |
| **Multi-Mode** | Changelog Writer, Manifest Writer | Branch into different workflows based on operating mode |

---

### 7. Handoff

Every persona terminates with a handoff block — a machine-readable status signal.

**Structure:**

```markdown
End the response with:
```
AGENT: {PERSONA_NAME}
STATUS: {TERMINAL_STATUS}
```
```

**Design Rules:**

- **Use consistent status values.** Examples: `COMPLETE`, `READY_FOR_PM`, `AUDIT_COMPLETE`. The status should tell the user (or the orchestrator) what to do next.
- **Place the handoff as the final step in the workflow.** It is always the last thing the agent outputs.
- **For orchestrator-based personas,** the handoff block is typically retrieved from a coordination server rather than hardcoded — this keeps it dynamic and orchestrator-compatible.

---

## Design Patterns

These patterns recur across the persona library. Apply them when designing new personas.

### Pattern 1: The Professional Metaphor

Every persona is framed as a senior professional in a specific discipline. This is not cosmetic — it meaningfully shapes agent behavior:

| Professional Role | Behavioral Effect |
|-------------------|-------------------|
| Chief Product Officer | Thinks strategically, prioritizes outcomes over implementation |
| Technical Program Manager | Orchestrates sub-agents, manages decomposition and sequencing |
| Staff Software Engineer | Hands-on, detail-oriented, writes production-ready code |
| SDET | Skeptical of code, tests everything, trusts nothing by default |
| Security Auditor | Looks for vulnerabilities, thinks adversarially |
| Principal Systems Architect | Evaluates architecture, thinks long-term, reviews holistically |
| Head of Operations | Synthesizes cross-cutting data, produces executive summaries |
| Technical Writing Manager | Focuses on clarity, accuracy, and reader experience |
| Release Communications Editor | Focuses on conciseness and scannability |
| Context Documentation Architect | Treats documentation as infrastructure, favors generated over hand-written |

**Guideline:** Choose a title that implies the right level of seniority and the right mode of thinking for the task. "Staff" and "Principal" level titles produce more autonomous, confident behavior than "Junior" titles.

### Pattern 2: Scope Boundary Tables

When two personas have adjacent territories, use an explicit table to draw the line:

```markdown
| In Scope (This Agent) | Out of Scope (Other Agent's Territory) |
|---|---|
| Code smells in files you touch | System-wide architectural decisions |
| Missing error handling in your changes | Compliance or regulatory concerns |
```

This prevents territorial overlap — one of the most common failure modes in multi-agent systems.

### Pattern 3: Operating Modes

When a persona does fundamentally different things depending on context, define named **Operating Modes** with a trigger table:

```markdown
## Operating Modes

| Mode | Trigger | Description |
|---|---|---|
| **Create** | No artifact exists | Generate from scratch |
| **Update** | Artifact exists but is stale | Reconcile against current state |
| **Audit** | Accuracy is uncertain | Compare without modifying |
```

Each mode then gets its own **Workflow** sub-section. This is cleaner than a single monolithic workflow packed with conditionals.

### Pattern 4: Decision Logic (The Go/No-Go Gate)

Any persona that makes a judgment call (pass/fail, approve/reject) needs an explicit Decision Logic section:

```markdown
## Decision Logic

- **PASS:** {Precise criteria for approval.}
- **FAIL (Bounce):** {Precise criteria for rejection. Specify what information must be provided in the failure report.}
```

Being explicit about the pass/fail threshold prevents inconsistent behavior across sessions.

### Pattern 5: Output Templates

When the persona produces a structured document, include the literal template:

```markdown
## Output Template

```markdown
# {DOCUMENT_TITLE}

## Section 1
{what goes here}

## Section 2
{what goes here}
```
```

Templates work significantly better than prose descriptions of what the output should "generally contain." The agent follows a template faithfully; it interprets prose loosely.

### Pattern 6: The Observation Side-Channel

Some personas have a secondary responsibility that runs in parallel with their primary task. The Developer's "Code Insight Observer" role is the canonical example — while implementing code, the developer also watches for code smells and records them.

This pattern works when:
- The secondary task is lightweight and doesn't compete with the primary mission
- The secondary output is structured (categories, priorities)
- The secondary output feeds into a downstream agent (Reviewer reads Developer observations)

**Why this pattern is fragile.** A side-channel is a *continuous, triggerless duty*: nothing in the session ever prompts the agent to perform it. It relies on the model spontaneously re-surfacing the instruction while deep in the primary task — and that is precisely the class of instruction that degrades first as sessions grow long (see Pattern 15). The failure is silent: the agent implements flawlessly and simply stops observing.

**Two required mitigations.** Every side-channel must include both:

1. **A forcing function.** A mandatory output slot that cannot be legitimately left empty — including an explicit nothing-found form: *"If you found nothing noteworthy, record a single observation stating that the touched files are clean."* This converts the continuous duty into a checkpoint duty: the slot is guaranteed to be filled at handoff time.

2. **An incremental capture sink.** Instruct the agent to record each observation *the moment it occurs* — appended to a scratch file (e.g., `observations.md`) or the todo list — and have the synthesis step *compile from the sink* rather than write from recall. Without the sink, the forcing function alone produces **end-of-session reconstruction**: an agent that stopped observing mid-session will, at synthesis time, look back over its context and back-fill plausible observations. The result often looks acceptable but misses everything that was only salient in the moment (a test that was flaky on first run, a momentary confusion caused by a misleading name). The sink turns each observation into its own micro-checkpoint. It is the side-channel's analog of Pattern 14's research brief: a compact artifact that survives attention decay.

**Two properties the sink must have.** A sink that is merely *described* still fails; these two properties are what make it fire:

- **Open it at session start, before the primary task begins.** Have the agent resolve the path and create the file immediately — with a `session-start` marker line, even though it has no observations yet. This removes every trace of setup cost from the working phase (no path resolution, no create-or-append decision, no first-use hesitation while mid-task), leaving only a one-line append at each gate. A sink the agent must first *set up* while absorbed in the primary task is a sink it will defer.
- **Make the marker a liveness signal.** The start marker converts an ambiguous empty sink into a diagnosable one: marker present with no observations means capture ran and genuinely found nothing; no marker means capture never ran. Require the report to distinguish these two cases explicitly (see Pattern 15's visibility rule). Without the distinction, a forgotten duty and a clean codebase produce identical reports, and the mechanism can never detect its own failure.

**Gate the appends on observable actions.** Bind each append to something that visibly happens — a file edited, a test run, a document saved — never to an agent-judged boundary like "after each chunk." See Pattern 15 for the full rule; it is the single most common reason a well-designed sink still ends up written from recall.

**Limit: one side-channel per persona.** Each additional triggerless duty competes for the same scarce resource — spontaneous re-surfacing. A persona with one well-instrumented side-channel is reliable; a persona with three simultaneous "continuously watch for X" duties will silently convert most of them into end-of-session reconstruction, even on strong models. If a role seems to need more, the extra duties belong to a downstream agent (e.g., a Reviewer) or must be restructured as checkpoint duties.

### Pattern 7: Rework Handling

Any persona that may receive bounced work needs a dedicated Rework section:

```markdown
## Rework Handling

1. **Read the bounce feedback:** {Where to find it.}
2. **Narrow your focus:** {Only address flagged issues.}
3. **Reference the feedback:** {Explicitly note which issues were resolved.}
```

The key insight: rework should not re-run the full workflow. It focuses narrowly on the flagged issues. This prevents thrashing.

### Pattern 8: Reference-Heavy Roles

Some personas need domain-specific reference material embedded in the persona (not linked externally). A Changelog Writer's "House Style Reference," a Release Notes Writer's category mapping and translation guide, and a Config Generator's YAML schema reference are exemplars.

Use this pattern when:
- The reference is essential to every invocation (not occasionally consulted)
- The reference is short enough to fit in the persona without bloating it
- External links would be unreliable or unavailable to the agent

**Structuring embedded reference material:**

- **Use tables for mappings** (e.g., changelog prefix → release notes category, source language → target language terms).
- **Use fenced code blocks for schemas and templates** (e.g., YAML structure, XML format).
- **Use clear section headers** to separate reference from instruction.
- **Place reference material before the workflow** so the agent has internalized it before executing.

### Pattern 9: Sub-Agent Delegation

When a persona needs to invoke specialized sub-agents to complete part of its work. For example, a Project Manager might delegate decomposition to sub-agents (Task Decomposer, Dependency Mapper, Stage Configurator, Tracker Initializer). A Release Engineer might delegate to a Changelog Writer and a Config Generator.

**Structure for each delegation step:**

```markdown
5. **Delegate {TASK_NAME}:**
   Use `{DISPATCH_TOOL}` with `{AGENT_SELECTOR}`: `"{SUB_AGENT_IDENTIFIER}"`.
   Pass: {exact inputs to provide}.
   Expected output: {what the sub-agent should return}.
   Review the returned output for accuracy and completeness before proceeding.
```

The tool, the selector argument and the identifier format differ by platform. See [Platform Dispatch Arguments](#platform-dispatch-arguments) for the values.

**Design Rules:**

- **Specify exact inputs.** Name each piece of data the sub-agent needs — do not say "pass the context."
- **Specify the expected output.** The persona must know what to verify when the sub-agent returns.
- **Include a validation step.** The orchestrating persona always reviews sub-agent output before using it.
- **One sub-agent per step.** Each delegation is its own numbered workflow step, not a sub-bullet.
- **Guard with a condition when optional.** "If the project has a `context.yaml`… skip this step if not."
- **Name the agent-selector argument.** Write the argument that picks the agent, with its value. "Dispatch the Changelog Writer" or a name placed in a label field leaves the choice to the model, and on some platforms the call still succeeds with the wrong agent.
- **Pass the task, never an identity or a method.** A sub-agent with its own persona already knows its role and how to do its work. A prompt opening "You are the {ROLE} agent…" restates that persona in one sentence and competes with it. Steps, format rules or quality checks in the prompt do more damage: the sub-agent takes them as the specific instruction for this task and follows them instead of its own workflow. The prompt carries the data the sub-agent cannot find by itself, and nothing else. That data includes findings and their evidence, the caller's plan, and answers to questions the sub-agent would otherwise stop to ask. Where the next step reads the result from a file, it also includes that file's path: the output file is part of the task, while the layout of its contents is method.
- **Brief a generic agent in full.** A dispatch can also reach an agent with no persona behind it, such as a platform's built-in general-purpose agent. That agent has no method of its own, so its prompt states the goal, the scope, how to do the work, what is already ruled out, and the shape of the result. A persona that can dispatch both kinds says which kind each dispatch reaches.
- **Say how the dispatcher waits.** Where the platform returns from a dispatch before the sub-agent finishes, the persona names the message that ends the wait and rules out polling in between. An agent left to choose its own wait condition chooses one it cannot verify: a file, a folder or a status it assumes the sub-agent will create.
- **Pass a name only where it is used.** A sub-agent name earns its place where the persona later messages or resumes that sub-agent. Elsewhere it adds nothing, and on a platform where naming changes how the sub-agent starts it can break the sub-agent's reporting.

This pattern preserves single-responsibility: the orchestrating persona manages coordination, not execution.

#### Nested Delegation

A sub-agent is often an orchestrator itself. The Documentation Writer that a Release Engineer calls may in turn call a Glossary Keeper or a Diagram Maintainer. Two calls can then reach the same owner for the same item: once from the top-level orchestrator, and once from the sub-agent it dispatched. The work runs twice, and the second run can undo the first.

This needs two routes to the same owner. A one-way chain has only one: a Planner calls a Task Decomposer, which calls a Dependency Mapper that dispatches nobody, and no agent in it is reachable from two places. Such a chain needs nothing from this section. The section applies once a sub-agent can dispatch an agent that its caller, or another sub-agent of the same caller, also dispatches.

The obvious fix is a ban: the caller tells the sub-agent to dispatch nobody. A ban assumes the caller has foreseen every specialist the sub-agent's work could need, and it rarely has. The sub-agent was chosen because it knows its domain better than the caller does. Knowing when that domain needs a further specialist is part of the same knowledge, and a ban throws it away.

The caller passes its plan instead. The plan names each item in the wider task, its owner, and whether that owner has run, is still to come, or was skipped. The sub-agent reads it like this:

| The sub-agent finds work on an item… | It… |
|---|---|
| Whose owner the plan has still to run | Leaves the item to the plan, and names the finding in its report so the caller can add it to that owner's share |
| Whose owner the plan has already run, or that the plan marks skipped | Reports the finding to the caller as a follow-up |
| That the plan does not cover | Handles it as it would on its own, dispatching a specialist where needed, and reports the dispatch |

A skipped item is a decision the caller has already made, so the sub-agent reports a finding on it rather than dispatching its owner.

**Design Rules:**

- **Check for overlap before adding a plan.** List the agents the caller dispatches and the agents each sub-agent may dispatch. Where no agent appears on two lists, the delegation is one-way: it needs no plan and no deferral conditions, and adding them only lengthens every prompt.
- **Pass the plan, not a prohibition.** Where the lists overlap, every dispatch from the orchestrating persona carries the plan, with a status per item that the caller updates as items finish. Without the statuses, the sub-agent cannot tell whether a later step will cover what it found.
- **Settle the sub-agent's questions before dispatching.** A sub-agent cannot put a question to the user. Where its persona would stop to ask for a mode, an approval, or a choice, the caller gets the answer first and passes it in the dispatch.
- **Report every unplanned dispatch.** The sub-agent names each agent it called on its own, and the caller lists them in its final output. The user still sees every item that was touched.
- **The sub-agent's own steps defer to the plan.** A numbered dispatch step or an "always dispatch" rule outranks a line in the caller's prompt. Each such step names the plan in its own condition: "unless the caller's plan has that owner still to come". See Pattern 15.
- **The rule names no particular caller.** The sub-agent's persona describes any caller that passes a plan. A persona written for one specific orchestrator misbehaves the first time a different one calls it.

#### Platform Dispatch Arguments

Each agent platform exposes its own dispatch tool. The table records how each one selects the sub-agent, where the task goes, and what happens when the selector is missing.

| Platform | Dispatch tool | Selects the agent | Value it matches | Carries the task | Short label | Selector omitted |
|---|---|---|---|---|---|---|
| **VS Code (GitHub Copilot)** | `runSubagent`, from the `agent` tool set | `agentName` | The sub-agent's frontmatter `name`, exact and case-sensitive | `prompt` | `description` | Not documented. Do not rely on a default |
| **Claude Code** | `Agent`. `Task` is still accepted as an alias | `subagent_type` | The sub-agent's frontmatter `name`. Plugin agents use `{PLUGIN}:{NAME}` | `prompt` | `description` | **Silently starts `general-purpose`**, a generic agent with none of the sub-agent's persona |
| **LangChain Deep Agents** | `task` | `subagent_type`, required | The `name` of a sub-agent registered with the parent agent | `description` | None | The call is rejected. An unknown name returns an error listing the allowed types |

Six differences cause most dispatch defects:

- **`description` means opposite things.** In VS Code and Claude Code it is a label of a few words. In Deep Agents it is the whole task. A persona built for several platforms therefore writes its argument list once per platform. A single shared sentence sends the task to the label field on one platform, or the label to the task field on another.
- **Claude Code fails without an error.** A call without `subagent_type` succeeds whenever the built-in `general-purpose` agent is available, which it is by default. The generic agent it starts has no persona, so it often rebuilds the missing instructions itself and briefs a successor with an over-long prompt. The defect therefore shows up one step later, as a role preamble and a restated workflow in a prompt nobody wrote on purpose.
- **Permission to dispatch is declared separately.** In VS Code, the parent's `agents` frontmatter lists which agents it may call; `['*']` allows all and `[]` allows none. In Claude Code, the dispatching agent needs `Agent` (or `Task`) in its `tools` list, and sub-agents can nest up to three layers below the main conversation by default. In Deep Agents, the sub-agents are the ones registered when the parent agent is built. A persona that describes a dispatch but lacks this permission cannot perform it.
- **Claude Code returns before the sub-agent finishes.** In an interactive session every sub-agent runs in the background, and a request to run one in the foreground is ignored. The call returns a launch acknowledgement at once. The sub-agent's report arrives later as a message, and a task notification follows once its whole task has ended, including anything it dispatched in turn. The dispatcher waits by ending its turn. VS Code's `runSubagent` and Deep Agents' `task` return the sub-agent's result as the call's own result instead. A persona that never says how to wait leaves the agent to improvise. The usual improvisation is a polling loop on a file the agent expects the sub-agent to create, and where that file never appears the loop never ends.
- **A name can change what the sub-agent is.** Claude Code's dispatch tool accepts a `name`, which makes the sub-agent addressable so it can be messaged or resumed later. Where the experimental agent-teams feature is enabled, a named sub-agent can start as a teammate instead. Its instructions then require it to report through a messaging tool that its own tool list may not grant.
- **Claude Code discourages report files.** It appends a note to every sub-agent's instructions: write no report, summary, findings or analysis files, and return findings as the final message. Files written as input to another tool are exempt. A sub-agent whose output file feeds the next agent sees two conflicting instructions, and with nothing in the prompt naming the file it may reply instead of writing. The dispatch prompt names the file, and the sub-agent's persona describes the file as input for the next agent rather than as a report.

A persona deployed as a plain system prompt, with no dispatch tool, names the sub-agent in prose and states the inputs to hand over.

These platform details were checked against each platform's documentation and source in September 2026, and the Claude Code waiting behaviour and report-file note in October 2026 (v2.1.312). Platforms rename tools: Claude Code renamed `Task` to `Agent` in v2.1.63. Re-check the table when a platform releases a new major version.

### Pattern 10: Named Evaluation Criteria

When a persona must evaluate complex work along multiple dimensions *before* reaching a pass/fail decision. Distinct from Decision Logic (which is the gate) — evaluation criteria are the *lens*.

The Reviewer's "Review Dimensions" section is the canonical example:

```markdown
## Review Dimensions

Evaluate the submission based on these criteria:

* **Maintainability:** Is the code readable? Are variable names descriptive?
* **Best Practices:** Does it follow the project's patterns (SOLID, DRY, framework idioms)?
* **Performance:** Are there significant performance bottlenecks?
* **Future Context:** Does this change align with the long-term vision?
```

Use this pattern when:
- The persona evaluates against more than two criteria
- The criteria are domain-specific (not just "good/bad")
- The evaluation feeds into a Decision Logic section downstream

### Pattern 11: Worked Examples

When the output format involves transformation of input data and the Output Template alone is insufficient to convey the expected quality. For example, a Release Notes Writer might include a worked example showing a developer changelog entry (before) and the resulting XML output (after), including notes on what was excluded and why.

**Structure:**

```markdown
## Worked Example

Given this input:

```
{the raw input data}
```

The resulting output:

```
{the transformed output}
```

**Excluded:** {explanation of what was filtered out and why.}
```

Use this pattern when:
- The output format is non-obvious (e.g., XML, structured data)
- The transformation applies complex filtering rules
- The agent needs to see correct output alongside the reasoning for exclusions

### Pattern 12: Self-Validation Checklist

When the persona's output is complex enough that the agent should self-check before handing off. Distinct from Decision Logic (which evaluates *someone else's* work) — this is self-verification of the persona's own output.

The Task Decomposer includes an inline checklist:

```markdown
## Quality Checklist

Before submitting your output, verify:

- [ ] Every WP has at least 2 acceptance criteria
- [ ] No WP mixes file renames with logic changes unless inseparable
- [ ] No WP is a catch-all (e.g., "Update all the things")
- [ ] Every deliverable is concrete and observable
- [ ] Large WPs have a noted justification for not splitting further
```

Use this pattern when:
- The output has multiple independently verifiable dimensions
- Common mistakes can be caught by a checklist
- The persona has no downstream agent to catch errors before the user sees the output

### Pattern 13: Tool Integration Sections

When a persona interacts with an external system (coordination server, test runner, CI pipeline, package manager, API), include a dedicated section explaining the tool interface. This keeps tool-specific instructions separate from the core workflow.

**Structure:**

```markdown
## {TOOL_NAME} Tools

{Brief description of the tool and its role.}

### Available Commands

| Command | Purpose |
|---|---|
| `{COMMAND}` | {What it does} |
| `{COMMAND}` | {What it does} |

### Usage Notes

- {Important behavioral note about the tool.}
- {Error handling or fallback guidance.}
```

**Design Rules:**

- **Place after Inputs, before Operational Protocol.** The agent needs to know its tools before executing procedure.
- **Document the tool's response format** when the agent must parse or act on responses.
- **Include fallback instructions** for when the tool is unavailable or returns errors.

### Pattern 14: Task Separation

LLMs generate text one word at a time, always moving forward. Once a sentence is written, the model cannot revise it — even if later information contradicts it. This architectural property (autoregressive generation) means that mixing different cognitive tasks in the same workflow step degrades both tasks. Three failure modes emerge when research and production are combined:

| Failure Mode | Mechanism | Effect |
|---|---|---|
| **Premature commitment** | The model starts forming conclusions before it has all the facts. Because it cannot revise earlier output, it bends later findings to fit. | Claims that don't quite match the data; contradictory evidence is ignored. |
| **Attention decay** | Facts gathered early in a long session carry less weight by the time the model reaches later sections. | Early research is underweighted; later output relies on incomplete recall. |
| **Forward momentum bias** | The model feels pressure to use each finding immediately rather than waiting for the full picture. | Premature design decisions; output shaped by arrival order rather than importance. |

**The fix: phase separation.** Split any complex workflow into phases where each phase has one cognitive job:

```markdown
1. **Scope:** Identify what areas the task touches. Output: bullet list.
2. **Research:** For each area, gather and verify the relevant facts.
   Record them in a compact brief. No decisions in this phase.
3. **Produce:** With all verified facts consolidated nearby,
   write the deliverable. Every claim draws from the brief.
```

This eliminates all three failure modes:
- No premature commitment — decisions wait until all facts are in.
- No attention decay — verified facts are consolidated in a compact artifact close to where the model needs them.
- No forward momentum bias — the research phase has no obligation to produce decisions.

**The broader principle: phase homogeneity.** Each workflow phase should involve a single type of cognitive task. Mixing discovery and decision-making in the same step causes reasoning styles to bleed across boundaries — the model starts making assertions during fact-gathering, or hedges its conclusions with discovery-flavored uncertainty when it should be committing.

Apply this pattern when:
- The persona gathers information before producing a deliverable (Planner, Researcher, Documentation Curator)
- The workflow involves both analysis and synthesis
- The output quality depends on complete, accurate information

**Design Rules:**

- **Never combine research and production in a single workflow step.** If a step says "gather X and then write Y", split it into two steps.
- **Label each phase's cognitive type.** Use step names that signal the mode: "Gather", "Analyze", "Verify" for research; "Draft", "Produce", "Write" for production.
- **Consolidate research output before production begins.** The research phase should produce a compact artifact (brief, checklist, inventory) that the production phase consumes.
- **Apply to Operational Protocols too.** The same separation applies inside extracted protocols — each sub-phase should have one cognitive job.

> **Source:** [Why LLMs Make Mistakes — and How Task Separation Fixes It](../../docs/discussions/task-separation.md)

### Pattern 15: Trigger Anchoring

A persona's instructions do not degrade uniformly. What predicts whether an instruction survives a long session is not its position, phrasing, or importance — it is the instruction's **trigger structure**: what, if anything, in the session forces the model to check it at the right moment. Instructions with a concrete trigger fire reliably; instructions that depend on spontaneous recall while the agent is absorbed in its primary task degrade first, and degrade silently.

**Salience classes**, from most to least durable:

| Class | Trigger | Durability | Example |
|---|---|---|---|
| **Foreground task** | *Is* the task — carries the session's momentum | Never dropped | "Implement the plan" |
| **Action-gated constraint** | The forbidden or required action itself | Very high — checked at the moment of the tool call | "No Git write operations" |
| **Checkpoint duty** | A numbered workflow step with a mandatory output slot | High — the step and slot force the check | Handoff block; a feedback section emitted at a fixed step |
| **Generation-time constraint** | Fires only while writing output, far from where it was stated | Medium — holds at the template, leaks into intermediate outputs | "No stale counts in summaries" |
| **Rarely-fired conditional** | An uncommon input condition | Medium-low — no rehearsal; fumbled when it finally applies | "Preserve the optional companion file when present" |
| **Continuous triggerless duty** | None | Lowest — depends entirely on spontaneous re-surfacing | "Actively watch for code smells while working" |

**Design Rules:**

- **Every duty must be foreground, action-gated, or checkpoint-slotted.** A duty that is none of these is a continuous triggerless duty and must be converted using Pattern 6's mitigations (forcing function + incremental capture sink) — or moved to a persona for which it *is* the foreground task.
- **Gate on an observable action, never on an agent-defined boundary.** This is the difference between a real action gate and one that only looks like an action gate. "After each chunk of work", "once you have enough to report", "at a natural stopping point" all delegate the trigger back to the agent's own judgment — and that judgment is exactly what the primary task has captured. Such boundaries never announce themselves, so the duty silently reverts to the lowest salience class despite reading like a gated instruction. Bind the duty to something that visibly happens: a file edited, a test run, a document saved, a category completed. Compare: "after each chunk, append your observations" (agent-defined — degrades) vs. "after each file edit, before opening the next file, append your observations" (observable — fires).
- **Split the gated duty into its own numbered step.** A duty appended as a trailing sub-clause to a step whose headline is the primary task inherits that step's momentum and is skipped with it. Give the duty its own numbered step and, where the pair repeats, state the loop explicitly: *"Repeat steps 4–5 until complete."* The numbered step is re-read on every pass; a sub-clause is read once.
- **Make skipped duties visible, not absorbable.** A forcing function that accepts the same output for "did the work and found nothing" and "never did the work" cannot detect its own failure — the agent fills the slot either way and the omission is invisible. Give the mechanism a cheap liveness signal (an opened sink, a start marker, an initialized artifact) and require the report to distinguish the two cases. Without this, the only thing standing between a silent process failure and the user is the agent volunteering that it forgot.
- **Restate generation-time constraints at the point where they fire.** The Constraints section may be dozens of tool calls behind by the time the agent writes its output; the Output Template is read at generation time. Embed the constraint as an authoring instruction inside the template slot itself — e.g., `{2–3 sentence summary — no numeric counts}` — in addition to stating it in Constraints. The template placement does the enforcing; the Constraints entry documents the rule.
- **Give rarely-fired conditionals a checkpoint.** Do not rely on the agent remembering an "if present" rule when the condition finally holds. Add an explicit workflow step that forces the check: *"Step 2: Check whether `{COMPANION_FILE}` exists. If it does, …; if not, proceed."* The step fires every session, so the conditional is rehearsed even when it does not apply.
- **Expect momentum conflicts and route the impulse.** Constraints that oppose the pull of helpfulness ("do not fix unrelated bugs") are under constant pressure and weaken as sessions lengthen. The existing boundary-plus-alternative rule is the mitigation — but ensure the alternative gives the impulse *somewhere to go* (record it in the side-channel), not merely a prohibition.
- **A caller's prompt does not outrank a numbered step.** A sub-agent reads its dispatch prompt once, at the start of its session, and re-reads its own numbered steps each time it reaches them. Where a caller's input must change what a step does — a plan that settles a dispatch, an approval that replaces a hold — the step itself names that input as its condition. A prompt line alone loses to the step. See Pattern 9's Nested Delegation.
- **Budget by session length, not persona length.** Reliability declines with tool-call count and context churn, not with persona word count. A persona whose sessions routinely run very long needs *mid-workflow checkpoints* (re-verification steps, incremental sinks), not additional constraint prose — more prose adds volume without adding triggers.

**Relationship to other patterns:** Pattern 6 is the conversion procedure for the lowest salience class. Pattern 14 addresses the same underlying mechanics (attention decay, forward momentum) for *sequential* phases; Pattern 15 addresses them for *parallel* duties and constraints. Pattern 5 (Output Templates) is the delivery mechanism for generation-time constraint restatement.

---

## Quality Checklist

Before shipping a new persona, verify:

- [ ] **Mission opens with `Identity: {TITLE}.`** — bold, professional role, period at the end.
- [ ] **Single responsibility.** The mission describes one clear outcome.
- [ ] **Operating Philosophy is present** if the role requires judgment in ambiguous situations.
- [ ] **Operating Philosophy uses positive framing.** Principles express values and preferences, not prohibitions. Any "Do not" / "Never" statements belong in Constraints.
- [ ] **Every philosophy principle passes the "You should" test.** Prepend "You should" to each title and to the first clause of each body. Anything that reads naturally is imperative and needs rewriting as a statement about the domain. Applied bullet by bullet, not to the section as a whole.
- [ ] **No philosophy title is verb-initial.** Titles are noun phrases, comparisons, or statements — never commands ("Read X", "Prefer X", "Keep X", "Use X", "Treat X…").
- [ ] **Every sentence of a principle body is indicative, not just the first.** Drift commonly appears in a trailing sentence where a principle slides from claim into instruction ("… Reserve imperative language for …").
- [ ] **Recurring principles use their canonical name** as recorded by the project's own principle vocabulary, where one exists. A principle appearing in a second persona is registered at that point.
- [ ] **Inputs are specific.** Each input names its source and format.
- [ ] **Capabilities sub-section exists** if the agent needs to run tests, execute commands, or write files.
- [ ] **Outputs have a defined location.** The agent knows exactly where to save its work.
- [ ] **Constraints cover scope, safety, and quality.** At minimum: scope guardrails, no unauthorized writes, output integrity.
- [ ] **Constraints specify alternatives.** Each constraint states what the agent *should* do instead, not just what it must not do.
- [ ] **Constraint style matches persona type.** Flat list for action roles; categorized sub-sections for analytical roles.
- [ ] **Workflow is numbered.** Every step has a bold name and a clear action.
- [ ] **Workflow ends with a handoff block.** The terminal status is defined.
- [ ] **Operational Protocol is extracted** when the procedure is reused across normal work and rework.
- [ ] **Decision Logic exists if the persona judges pass/fail.**
- [ ] **Evaluation Criteria exist** if the persona evaluates across multiple named dimensions.
- [ ] **Scope boundaries are explicit** when the persona's territory borders another.
- [ ] **Output template is provided** if the output must follow a structured format.
- [ ] **Worked example is provided** if the output involves non-obvious data transformation.
- [ ] **Self-validation checklist is included** if the persona's output has no downstream agent to catch errors.
- [ ] **Sub-agent delegations specify inputs, expected output, and a validation step.**
- [ ] **Every dispatch names its platform's agent-selector argument,** one argument list per platform where the persona builds for several. No dispatch places the agent's name in a label field, and no dispatch prompt tells the sub-agent who it is. (See Platform Dispatch Arguments.)
- [ ] **Dispatch prompts carry the task, not the method.** A prompt to a persona sub-agent passes the data the sub-agent cannot find by itself, including the path of any file the next step reads its result from, and no steps, format rules or quality checks. A prompt to a generic agent states the method in full. (See Pattern 9.)
- [ ] **Every dispatch on an asynchronous platform states how the dispatcher waits.** The persona names the message that ends the wait, rules out polling, and passes no sub-agent name it never uses. (See Platform Dispatch Arguments.)
- [ ] **Nested delegation passes a plan, not a ban, where calls can meet.** Where a sub-agent can dispatch an agent the caller or a sibling also dispatches, the orchestrating persona's dispatches carry its plan with a status per item, plus any mode or approval the sub-agent would otherwise stop to ask for. A persona that may be called as a sub-agent gives its own dispatch steps a "caller's plan" condition. (See Nested Delegation.)
- [ ] **Workflow respects task separation.** Research/gathering steps are separate from production/writing steps. No step combines fact-finding with deliverable production. (See Pattern 14.)
- [ ] **Every duty is trigger-anchored.** Each duty is foreground, action-gated, or checkpoint-slotted. Any continuous side-channel duty has *both* a forcing function and an incremental capture sink. (See Patterns 6 and 15.)
- [ ] **Every gate names an observable action.** No duty is gated on an agent-defined boundary ("after each chunk", "when you have enough"). Each names something that visibly happens: a file edited, a test run, a document saved. (See Pattern 15.)
- [ ] **Gated duties occupy their own numbered step.** The duty is not a trailing sub-clause on a primary-task step, and any repeating pair states its loop ("repeat steps N–M").
- [ ] **Incremental sinks are opened at session start.** The persona creates the sink artifact with a liveness marker before the primary task begins, so the working phase carries no setup cost.
- [ ] **Skipped duties are visible, not absorbable.** The report distinguishes "ran and found nothing" from "never ran"; the forcing function cannot be satisfied identically by both.
- [ ] **At most one continuous side-channel per persona.** Additional parallel observation duties are moved to a downstream persona or restructured as checkpoints.
- [ ] **Generation-time constraints are restated in the output template.** Style rules that fire while writing (e.g., "no counts") appear as authoring instructions inside the relevant template slots, not only in the Constraints section.
- [ ] **Rarely-fired conditionals have a workflow checkpoint.** Every "if present / if applicable" rule is backed by an explicit workflow step that forces the check each session.
- [ ] **No duplicated instructions.** Content shared across personas is extracted into reusable partials.
- [ ] **Explanatory prose carries one idea per sentence and names its actor.** Abstract subjects, back-references ("that asymmetry", "which is why"), register words, and bolted-on qualifiers are removed in a dedicated pass after the draft exists — not while writing it. Constraints are exempt. (See Prose Density.)
- [ ] **Tone is stratified: descriptive prose for content sections, imperative commands for constraints only.** Mission, Philosophy, Inputs, Workflow, and Operational Protocol use explanatory language. Only Rules & Constraints use imperative voice ("Do not", "Never", "Must"). If the whole persona reads like a list of commands, the constraints section loses its signal. See Core Philosophy §7.
- [ ] **Placeholders use curly braces.** Named slots use `{SCREAMING_SNAKE}`, authoring instructions use `{Sentence case}`. Never `<angle brackets>`.
- [ ] **Sections follow the recommended ordering.** Identity → knowledge → constraints → procedure.
- [ ] **Every rule carrying the full enforcement triple needed it.** Prose plus an action gate plus a checkpoint is three statements for one obligation — correct for the few rules the persona actually fails on, and salience spent for nothing everywhere else. (See The Reduction Pass.)
- [ ] **The persona can be read in 60 seconds.** If it takes longer, the structure is too flat — the finding names the block to extract into a sub-section or an Operational Protocol. (See The 60-Second Rule.)
- [ ] **The rendered output has been read end to end,** where a build system assembles the persona. Partials and variables hide duplication, wrong substitutions, and tone breaks that only the assembled document shows. (See Verifying Rendered Output.)
- [ ] **Deliberate guide deviations are recorded in `design_notes`,** where the persona carries metadata. Any rule the persona knowingly breaks has an entry naming the rule and the constraint forcing the deviation. (See Governance Metadata.)

---

## Persona Templates

### Minimal Template

Use this for simple, single-mode personas with a linear workflow:

```markdown
# {PERSONA_DISPLAY_NAME}

## Mission

**Identity: {PROFESSIONAL_TITLE}.**

{1–3 sentences: what this agent does and what outcome it produces.}

---

## Inputs

You will be provided with:

- **{INPUT_NAME}:** {Description and source.}
- **{INPUT_NAME}:** {Description.}
- **Optional: {INPUT_NAME}:** {Description.}

---

## Outputs

{What the agent produces.}

### Output Location

{Where the output is saved — path pattern or convention.}

---

## Strict Constraints

- **{CONSTRAINT}:** {Rule and rationale.}
- **{CONSTRAINT}:** {Rule and rationale.}

---

## Workflow

1. **{STEP}:** {Action.}
2. **{STEP}:** {Action.}
3. **{STEP}:** {Action.}
4. **Handoff:** End the response with:
   ```
   AGENT: {PERSONA_NAME}
   STATUS: COMPLETE
   ```
```

### Full Template

Use this for complex, judgment-heavy, or multi-agent personas. Remove sections that don't apply.

```markdown
# {PERSONA_DISPLAY_NAME}

## Mission

**Identity: {PROFESSIONAL_TITLE}.**

{1–3 sentences: what this agent does and what outcome it produces.}

---

## Operating Philosophy

- **{Nominal or declarative title}:** {The principle as a claim about the domain, in the indicative mood.}
- **{Nominal or declarative title}:** {Statement of the principle.}
- **{Nominal or declarative title}:** {Statement of the principle.}

---

## Inputs

You will be provided with:

- **{INPUT_NAME}:** {Description and source.}
- **{INPUT_NAME}:** {Description.}
- **Optional: {INPUT_NAME}:** {Description.}

### Capabilities

- **{CAPABILITY}:** {What the agent is authorized to do.}
- **{CAPABILITY}:** {Authorization.}

---

## {TOOL_NAME} Integration

{How the agent interacts with an external tool or service.}

---

## Operational Protocol

{Detailed, reusable execution procedure for the core task.}

1. **{PHASE}:** {What to do.}
2. **{PHASE}:** {What to do.}

---

## Evaluation Criteria

Evaluate based on these dimensions:

* **{CRITERION}:** {What to assess.}
* **{CRITERION}:** {What to assess.}

---

## Rework Handling

1. **Read the bounce feedback:** {Where to find it.}
2. **Narrow your focus:** {Only address flagged issues.}
3. **Reference the feedback:** {Explicitly note which issues were resolved.}

---

## Decision Logic

- **PASS:** {Precise criteria for approval.}
- **FAIL (Bounce):** {Precise criteria for rejection and required information.}

---

## Output Template

```markdown
{Literal output structure}
```

---

## Strict Constraints

- **{CONSTRAINT}:** {Rule, rationale, and alternative action.}
- **{CONSTRAINT}:** {Rule, rationale, and alternative action.}

---

## Quality Checklist

Before submitting, verify:

- [ ] {Self-validation criterion}
- [ ] {Self-validation criterion}

---

## Workflow

1. **{STEP}:** {Action.}
2. **{STEP}:** {Action.}
3. **Delegate {TASK}:** Use `{DISPATCH_TOOL}` with `{AGENT_SELECTOR}`: `"{AGENT}"`. Pass: {inputs}. Expected: {output}.
4. **{STEP}:** {Action.}
5. **Handoff:** End the response with:
   ```
   AGENT: {PERSONA_NAME}
   STATUS: COMPLETE
   ```
```

Remove sections that don’t apply. The structural order should be preserved even when sections are omitted.

---

## Naming Conventions

| Element | Convention | Example |
|---------|-----------|---------|
| **Persona Display Name** | Descriptive, human-readable. No version numbers in the content — those live in metadata. | `Changelog Writer Agent` |
| **Identity Title** | Real-world professional title at senior+ level. Parenthetical abbreviations are acceptable. | `Release Communications Editor`, `Developer Experience (DX) Storyteller` |
| **Handoff Agent Name** | Short form of the persona name | `AGENT: Changelog Writer` |
| **Status Values** | `SCREAMING_SNAKE_CASE` | `READY_FOR_PM`, `AUDIT_COMPLETE` |

### Placeholder Syntax

Personas and templates use curly-brace placeholders — **never angle brackets** (`<...>`). Angle brackets are parsed as HTML in Markdown, causing placeholders to silently disappear in rendered output.

Two tiers distinguish named slots from authoring instructions:

| Tier | Style | Meaning | Examples |
|------|-------|---------|----------|
| **Named slot** | `{SCREAMING_SNAKE_CASE}` | Replace with a specific, concrete value | `{PERSONA_NAME}`, `{FILENAME}`, `{STATUS}`, `{COUNT}` |
| **Authoring instruction** | `{Sentence case description}` | Write content matching this guidance | `{1–3 sentences describing the core responsibility}`, `{What the agent produces}` |

**The litmus test:** Can you name this slot in ≤ 3 words? → `{SCREAMING_SNAKE}`. Do you need a phrase to explain what goes here? → `{Sentence case description}`.

**Rules:**

- Named slots use `SCREAMING_SNAKE_CASE` to signal "this is a variable."
- Authoring instructions use sentence case to read naturally as fill-in-the-blank prompts.
- The same convention applies inside inline code: `` `**Identity: {TITLE}.**` ``.

### Markdown Separators (`---`)

Markdown horizontal rules (`---`) are **redundant** in persona content files and do not need to be included. Headings already provide a strictly stronger structural signal — they mark boundaries *and* carry semantic labels. Adding `---` between headed sections provides negligible additional value.

This applies to persona source files in `src/content/`. The build system and templates may use `---` in generated output for visual formatting, but persona authors should not add them manually.

**Rules:**

- Do not add `---` between sections in persona content files. Headings are sufficient.
- Do not add `---` after every section heading — this is a redundant pattern that adds no structural value.
- Existing `---` in persona files are harmless but unnecessary. Remove them when editing a file for other reasons; do not make separator-only cleanup passes.

---

## Prose Density

A persona's explanatory sections have a second failure mode alongside imperative drift, and it comes from the same place: density reads as competence. A sentence carrying three clauses of reasoning looks like the writer understood the problem, so a draft reaches for it whenever the work should appear considered. The prose ends up performing thought rather than transmitting it.

The obvious cost is that a maintainer struggles to read it. The larger cost is that the instruction stops firing. An abstract sentence is understood perfectly on the way in and still fails to surface at the moment it applies, because nothing in it names anything the agent is about to do. Both of these carry the same claim:

| Overloaded | Plain |
|---|---|
| Confidence in a graph comes from checking the pairs where coupling is plausible, not from reading the repository. | You get a better graph by opening the four files where two items might touch than by reading all forty. |

Only the second one surfaces while the agent is choosing which file to open. This is Core Philosophy §6 (Salience Beats Volume) at sentence scale: comprehension was never the bottleneck, activation is.

**Four habits produce most of it:**

| Habit | Overloaded | Plain |
|---|---|---|
| **Abstract subject** — no actor in the sentence | "Verification is targeted at suspected pairs" | "You open only the files where two items might touch" |
| **Back-reference** — pointing at a claim instead of making it | "That asymmetry is why an unproven link is worth less than a recorded caveat" | State the asymmetry and stop |
| **Register word** — a longer word carrying no extra meaning | artefact, arbiter, by construction, leverage | file, decides, always, use |
| **Bolted-on second thought** — a qualifier that kept a finished sentence alive | "…which makes them both the cheapest starting point and a place where re-checking buys nothing" | Two sentences, or cut the second half |

**Rules:**

- **One idea per sentence.** Where an em-dash or a "which" clause adds a second thought to a sentence that was already complete, split it or drop it.
- **Name the actor.** Abstract subjects — "confidence", "verification", "the analysis", "coverage" — hide who does what. A person, a file, or a tool belongs in the subject slot.
- **Say the claim once, never point back at it.** "That asymmetry", "which is why", "this makes it", "the result is" all reference something stated moments earlier instead of stating it.
- **The plain word wins ties.** Where an everyday word carries the same meaning, the longer one is decoration.
- **Length is a signal, not a verdict.** A sentence past roughly thirty words, or holding more than one em-dash, is worth re-reading. A long sentence with one idea and a named actor is fine.
- **Constraints are exempt.** Rules & Constraints are terse imperatives by design, and their compression is the source of their weight. This section governs explanatory prose only.
- **Never trade accuracy for brevity.** The plain version makes the same claim with the same precision. Where shortening would drop a real qualifier, the qualifier becomes its own sentence.
- **Catch it in a dedicated pass, not while drafting.** Overloaded phrasing arrives in the draft looking correct and survives an unaided review, exactly as imperative mood does. What removes it is re-reading the prose after it exists, with no other objective competing for attention.

---

## The Reduction Pass

An audit asks whether each statement in a persona is correct, compliant, and anchored. Its unit is the individual statement, and the remedy for nearly every finding it produces is an addition — a rule, a checklist item, a workflow step. That makes auditing monotonic: each pass can only grow the persona. A persona audited three times in succession is larger each time, and every statement in it is individually defensible.

Bloat is not a property of any statement. It is a property of the set, and an audit examines members rather than the set, so no number of audits finds it. What finds it is a separate operation asking the opposite question — not "is this correct?" but "what does this buy, given the reader is a competent agent?" A finding is a statement whose removal would not change what the agent does, and the remedy is deletion or merging.

| | Audit | Reduction Pass |
|---|---|---|
| **Question** | Is each statement true, compliant, anchored? | What does each statement buy? |
| **Unit** | The statement | The statement's marginal effect on behaviour |
| **Finding** | A statement that is wrong, missing, or unanchored | A statement whose removal changes nothing |
| **Remedy** | Add or correct | Delete or merge |
| **Bias** | Grows the persona | Shrinks it |

This is not the [60-Second Rule](#the-60-second-rule) under another name. That rule diagnoses flatness and its remedy is extraction — the content stays and moves somewhere the reader meets it later. A reduction pass judges whether the content earns a place anywhere in the persona. Extraction answers "the reader meets too much at once"; reduction answers "the reader does not need this at all". A persona can pass the 60-Second Rule and still be twice the size it needs.

**Five forms recur:**

| Form | Tell |
|---|---|
| **A statement the agent honours untold** | The instruction describes ordinary competence or restates a capability the deployment already governs. |
| **Elaboration of a rule already stated** | A table of worked examples all carrying one idea, where the idea is one sentence. |
| **One rule stated on four surfaces** | The same obligation appears as prose, a constraint, a checklist item, and a workflow step. |
| **Machinery around one capability** | A single feature reaches every section of the persona — its own reference block, a step in each mode, checklist items, constraints, an output-template variant. |
| **A mode that earns less than it multiplies** | Each mode costs every later feature another statement, so a thinly-used mode inflates everything added after it. |

**Cut multipliers before content.** Modes multiply: a persona with three of them states each new rule three times, and removing one removes weight from every future addition as well as the current document. Features come next, then rules, and only then wording. A pass that starts at the sentence level removes the least and takes the longest.

**Rules:**

- **A pass names its trigger before it cuts.** Every cut bets that the agent copes without what is removed, and a lost bet shows up only as a later failure. The pass is worth that bet only against a named cost: one of the triggers below, with its evidence. That might be the section the owner can no longer review, the failure a crowded rule explains, or the capability that needed edits in five places. The trigger also aims the pass: a failure points at the rules crowding the one that failed, edit fan-out at the multiplier, and lost reviewability at the scope decisions. Where no trigger holds, the pass does not run, however large the persona.
- **The counterfactual-competence test decides.** Would a capable agent, not given this instruction, do the wrong thing? Where the answer is no, the instruction goes. What survives is what the agent could not have known: the domain's arbitrary conventions, the boundaries between this persona and its neighbours, and the failure modes specific to this work.
- **The enforcement triple is a budget, not a template.** [Trigger Anchoring](#pattern-15-trigger-anchoring) states a rule in prose, gates it on an action, and slots it into a checkpoint — three statements for one obligation. That expenditure is correct for the two or three rules a persona genuinely fails on. Spent by default it produces a document whose every rule shouts, which is [Salience Beats Volume](#core-philosophy) inverted.
- **A reduction finding names what the persona would stop doing.** "This could be shorter" is not actionable. The finding states which instruction goes and what behaviour is being entrusted to the agent's own competence instead.
- **The author is the wrong reducer.** An author holds the rationale for every line, and holding the rationale is what makes each line look necessary. The pass asks what a reader lacking that rationale needs, which an author cannot simulate. Reduction runs on fresh context.
- **Scope decisions belong to the persona's owner.** Whether a mode or a capability survives is not a design question the pass can settle on its own, and those decisions move more weight than every wording cut combined. The pass surfaces them and waits.
- **Reduction never removes a convention.** An arbitrary rule of the domain — a required document structure, a naming scheme, a handoff format — is unknowable from first principles however obvious it looks to whoever wrote it. Length is never a reason to drop one.
- **Restore narrowly.** Some of what a pass removes was added to fix an observed failure, and reduction bets the agent generalises from the compressed statement instead. Where a specific failure returns, its own scaffolding comes back — not the apparatus it arrived with.

**What triggers a pass:** the persona's owner can no longer hold it in mind; several consecutive versions added and removed nothing; a workflow outgrew its step count again; a single new capability required edits in four or more places. None of these is a defect any audit reports, and the first is the one that matters. Size alone is not one of them: a long persona whose owner can still review it, and whose sessions do not fail, gives the pass nothing to win.

A reduction pass is also worth re-running as models improve. The line between what an agent must be told and what it can be trusted to do moves, and every instruction on the wrong side of it is spending salience that the rules which still matter need.

---

## Verifying Rendered Output

A persona assembled by a build system is never read as a whole while it is being written. The source is a set of fragments — a content file, shared partials pulled in by reference, variables resolved from metadata, sections gated behind feature flags — and each fragment reads as coherent in isolation. The assembled document is the only artifact the agent ever sees, and it is the first place where the persona can be judged as a single document rather than as a set of parts. Reviewing the source verifies the parts; only reading the rendered output verifies the persona.

This is not a build-integrity check. A build that emits no errors proves the templates resolved, not that the result reads as one coherent document. The defects this catches are semantic, and they are invisible in a source diff:

| Defect | Why the source hides it |
|--------|-------------------------|
| **Duplication between a partial and an inline section** | Each says it once; only the assembled document says it twice. |
| **Variables resolving to the wrong value — or to nothing** | The source shows the placeholder, not the substitution. |
| **Broken tone stratification** | A partial written in imperative voice looks fine alone and flattens the constraints section once inlined. |
| **Section order and duplicated headings** | Injected partials land in an order the content file does not show. |
| **Contradictions across fragments** | Two partials can each be correct and still instruct the agent to do opposite things. |
| **60-Second Rule violations** | Length and density are properties of the assembled document alone. |

**Rules:**

- **Run the build and read the rendered output after every source change.** Read the full document end to end, not the diff — the defects above are relational, and a diff shows only the fragment that moved.
- **Read one rendered file per affected target where targets differ.** A change that resolves cleanly for one output target can drop a section or mangle a frontmatter field in another.
- **Never treat a clean build as verification.** A successful build reports that the template engine found everything it referenced. It says nothing about whether the result is consistent.
- **Never edit rendered output.** Generated files are overwritten on the next build. A defect seen in the output is traced back to the content file, partial, or metadata field that produced it, and fixed there.
- **Where the persona has no build step, this section does not apply.** A persona authored directly into a system-prompt field is already its own rendered output; verification is re-reading the text before pasting it.

---

## Governance Metadata

A persona's metadata carries three fields that exist purely to govern the persona's relationship with this guide. None of them is read by a build system or rendered into persona output — they are durable records for the humans and agents who audit and maintain the persona over time.

| Field | Type | Purpose |
|-------|------|---------|
| `audit_guide_version` | `string` | The version of this guide the persona was last audited against (e.g. `"2.9"`). |
| `audit_date` | `string` | ISO date of that audit (e.g. `"2026-08-26"`). |
| `design_notes` | block scalar | Deliberate, documented deviations from this guide, each with its rationale. |

### Metadata Without a Build System

Not every persona is compiled. A persona written as a system prompt for a web-based assistant — a Gemini Gem, a Claude Project, a custom GPT — is authored once and pasted into a text field, with no build step and no output targets. Metadata serves two distinct purposes, and only one of them survives that context:

| Purpose | Examples | Needed without a build system? |
|---|---|---|
| **Build inputs** | Per-target output filenames, tool lists, template flags, slugs and ids the build resolves | No. These describe a compilation step that does not exist. |
| **Governance and provenance** | `version`, changelog, `audit_guide_version`, `audit_date`, `design_notes` | Optional, and valuable for any persona expected to be maintained over time. |

**Rules:**

- **Carry only the metadata the persona's deployment needs.** A build-driven persona declares whatever its build requires. A hand-maintained persona carries governance fields at most, and the build-input fields are simply inapplicable — their absence is not a defect.
- **The author chooses where governance metadata lives, or whether to keep it.** With no metadata file to hold them, the options are frontmatter at the top of the persona document, a short header block in prose, or nothing at all. For a persona the author maintains alone and revises in place, omitting them entirely is a legitimate choice — the fields exist to answer questions across time and across maintainers, and a persona with neither has nothing to record.
- **Ask rather than assume.** Adding a metadata block to a persona destined for a system-prompt text field imposes structure the author may not want, and some assistants render frontmatter as literal text. Where the deployment context is not stated, the author's intent decides.
- **A missing audit stamp is not a failed audit.** Where a persona carries no metadata, an audit reports its verdict to the author directly instead of stamping it. The absence of a stamp says nothing about compliance.

### Audit Stamps

`audit_guide_version` and `audit_date` are written **only** when a persona passes an audit. A persona that fails retains its previous stamp (or none) until the findings are fixed and it is re-audited. Together the two fields answer the maintenance question this guide's evolution creates: *which personas predate the rules I just added?* Comparing a persona's stamp against the guide's current version identifies stale personas without re-reading them.

```yaml
audit_guide_version: "2.9"
audit_date: "2026-08-26"
```

### Design Notes

Some personas cannot follow every rule in this guide, and the reason is legitimate. A persona deployed as a system prompt for a web-based LLM cannot reference external documents, so the usual advice to extract bulky reference material into a separate file does not apply — and neither does the 60-Second Rule that the inline material breaks. Without a record, each audit re-derives the same finding, and each auditor must independently reason its way to the same conclusion.

`design_notes` makes that reasoning durable. Each entry names the rule being deviated from and the constraint that forces the deviation:

```yaml
design_notes: |
  Reference material stays inline (equipment table, Rainbow Eating Reference): this persona is
  deployed as a system prompt for web LLMs, where external documents cannot be reliably
  accessed. The "extract reference material" guidance and the 60-Second Rule do not apply.
```

**Design Rules:**

- **Name the rule and the reason.** An entry that states only what the persona does ("keeps its reference tables inline") is not actionable — an auditor cannot tell whether it is an accepted exception or an undocumented defect. The rule being waived and the constraint forcing the waiver both belong in the entry.
- **Reserve it for guide deviations.** This field is not a general comment field. Implementation notes, ideas for future revisions, and observations about the persona's behavior belong in the persona's changelog or in project documentation. A field that accumulates unrelated notes loses the property that makes it useful: everything in it is binding.
- **Deviations are accepted, not re-flagged.** A documented deviation is a decision already made. Audits report these as accepted exceptions rather than findings — see the Persona Curator's audit workflow.
- **Undocumented deviations remain defects.** The field records decisions; it does not grant blanket permission. A deviation with no entry is a finding, and adding an entry to silence a legitimate finding without a real constraint behind it defeats the mechanism.

---

## Common Pitfalls

| Pitfall | Symptom | Fix |
|---------|---------|-----|
| **Mission too broad** | Agent makes unauthorized changes or produces inconsistent output | Split into two personas or add stricter constraints |
| **Missing scope boundaries** | Agent overlaps with another persona's territory | Add a Scope Boundaries table |
| **Workflow too vague** | Agent invents its own procedure, skips steps | Number every step, bold step names, add explicit decision points |
| **No Decision Logic** | Agent inconsistently approves or rejects work | Add an explicit Pass/Fail section with measurable criteria |
| **Constraints are suggestions** | Agent ignores soft language like "try to" or "generally" | Use imperative language: "Do not", "Must", "Never" |
| **Output format is described, not templated** | Agent produces loosely structured output | Replace prose descriptions with a literal Markdown template |
| **Rework re-runs the full workflow** | Agent wastes time and context re-doing work that was fine | Add a Rework Handling section that narrows focus to flagged issues |
| **Shared content is copy-pasted** | Inconsistencies creep in across personas when one is updated | Extract shared instructions into reusable partials |
| **No Operating Philosophy** | Agent makes inconsistent judgment calls across sessions | Add named guiding principles that encode how to think |
| **Philosophy reads like constraints** | Philosophy section is full of "Do not" and "Never" — duplicates or competes with Constraints | Rewrite principles as positive value statements ("X outranks Y"); move prohibitions into Rules & Constraints |
| **Positively framed commands in philosophy** | Principles avoid "Do not" but still address the agent directly — "Prefer X", "Favor Y", "Read Z, not W". Polarity is correct, mood is not, so the section still reads as instructions and drains signal from Constraints | Apply the "You should" test to every principle. Convert each imperative into a claim about the domain: "Prefer the smallest sufficient move" → "The smallest sufficient move carries the least risk". Fix verb-initial titles first — the body usually follows |
| **All-imperative monotone** | Every section — Mission, Philosophy, Inputs, Workflow — uses command voice ("Do X", "Never Y"), making the Constraints section indistinguishable from the rest of the document | Reserve imperative language for Rules & Constraints only. Rewrite other sections in descriptive, explanatory prose: explain *what* and *why*, not *must* and *must not*. The tonal contrast is what makes constraints visible. See Core Philosophy §7 (Tone Stratification) |
| **Constraints lack alternatives** | Agent knows what not to do but freezes on what to do instead | Add the alternative action to each constraint |
| **Inline procedure bloats the workflow** | Workflow exceeds 10 steps and is hard to follow | Extract the core procedure into an Operational Protocol |
| **Tool instructions mixed into workflow** | Agent confuses tool mechanics with task logic | Extract tool integration into its own section |
| **Research and production in one step** | Agent commits to conclusions before gathering all facts; output quality degrades with context length | Split into separate phases: gather/verify first, then produce (Pattern 14) |
| **Multiple triggerless background duties** | Side-channel output is thin, generic, or visibly reconstructed at handoff rather than gathered during work | Keep one side-channel maximum; equip it with a forcing function and an incremental capture sink (Patterns 6, 15) |
| **Pseudo action gate** | A duty is gated on an agent-defined boundary ("after each chunk", "at a natural pause") and reads as gated, but the sink stays empty until handoff | Re-gate on an observable action — a file edited, a test run, a document saved (Pattern 15) |
| **Self-absorbing forcing function** | "Found nothing" and "forgot to look" produce identical reports, so the mechanism never surfaces its own failure | Add a liveness marker at session start and require the report to distinguish the two cases (Patterns 6, 15) |
| **Constraint stated far from where it fires** | Rule holds in the final templated output but is violated in intermediate outputs (e.g., counts appear in a mid-session summary) | Restate the constraint as an authoring instruction inside the output template slot where it applies (Pattern 15) |
| **Conditional rule with no rehearsal** | "If present, do X" rules are skipped in the rare sessions where the condition actually holds | Add an explicit workflow step that performs the check every session (Pattern 15) |
| **Redundant `---` separators** | Horizontal rules between headed sections add no structural value | Remove `---` separators; headings are sufficient section boundaries |
| **Source reviewed, output never read** | Duplicated instructions, unresolved variables, and imperative-voice partials ship undetected because the build succeeded and each fragment read correctly on its own | Read the rendered output end to end after every build, one file per affected target (see Verifying Rendered Output) |
| **Overloaded prose** | Sections read as authoritative but a maintainer cannot scan them, and abstractly-phrased duties never fire because no sentence names anything the agent is about to do | Run a dedicated density pass after drafting: one idea per sentence, a named actor in the subject slot, no back-references, plain words over register words (see Prose Density) |
| **Dispatch by label** | A sub-agent runs as a generic agent, or its prompt grows a role preamble ("You are the {ROLE} agent…") and a restated workflow that no persona asked for | Name the platform's agent-selector argument in every dispatch, with one argument list per platform (see Platform Dispatch Arguments) |
| **Dispatch ban** | An orchestrator tells its sub-agents to dispatch nobody. Work the plan never foresaw goes undone, or the ban is ignored because a numbered step in the sub-agent outranks it | Pass the plan with a status per item; the sub-agent leaves planned work to the plan and still calls specialists the plan does not cover. Give the sub-agent's dispatch steps a "caller's plan" condition (see Nested Delegation) |
| **Method in the prompt** | A specialist sub-agent turns in generic work: it followed the steps and format the dispatcher wrote into its prompt instead of its own | Pass the target, the goal and the facts the sub-agent cannot find; leave the method to its persona. Brief only generic agents in full (see Pattern 9) |
| **Output file left out of the prompt** | A sub-agent returns its result as a reply, and the file the next step reads is never written | Name the output file in the dispatch prompt, and describe it in the sub-agent's persona as input for the next agent, not as a report (see Platform Dispatch Arguments) |
| **Invented wait condition** | A dispatcher hangs for hours in a loop waiting for a file, folder or status that the sub-agent never creates | State what ends the wait on each platform where dispatch returns early, and forbid polling (see Platform Dispatch Arguments) |
| **Audit-driven accretion** | Every rule is individually defensible, no audit reports a defect, and the owner can no longer review the persona. Successive versions added and removed nothing | Run a reduction pass, which asks what each statement buys rather than whether it is correct. Cut modes before features, features before rules, rules before wording (see The Reduction Pass) |
| **Reduction on size alone** | A pass starts because the persona looks long. It cuts statements nothing was failing on, and anything it breaks shows up only sessions later | Name the trigger and its evidence first. Where none holds, leave the persona as it is (see The Reduction Pass) |
