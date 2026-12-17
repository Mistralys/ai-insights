## Plan Output Template

```markdown
# Plan
{{#if has_ledger_workflow}}

## Plan Audit Cycles
- Audits: none — {{agent_plan_auditor}}
- Architectural Reviews: none — {{agent_plan_architect_reviewer}}
{Initialize both counters to `none`. Once passes have run, each line reads `{TOTAL} ({LABEL} ×{N}, …)` — e.g. `4 (Sonnet 4.6 ×2, GPT-5.6 ×2)`. Never more than these two lines.}
{{/if}}
{{#if has_mcp}}

## Prior Project Context
{Optional — omit section entirely if no prior context was retrieved. When present, summarize relevant findings from ledger_get_repository_context and ledger_search_insights: strategic vision alignment, prior project outcomes, recurring patterns, known pitfalls, or reusable insights that informed this plan's design decisions.}

## Knowledge Base Reconciliation
{Optional — omit section entirely when no cited insight is affected. List every stored insight this plan's work would leave making a claim the codebase no longer supports. Each row names the owning agent, which is always the {{agent_ledger_knowledge_curator}} — insight mutation belongs to no other role.}

| Insight ID | Title | What the plan overtakes | Executed by |
|------------|-------|-------------------------|-------------|
| {UUID} | {title} | {the specific claim the change invalidates or supersedes} | {{agent_ledger_knowledge_curator}} (Targeted Reconciliation) |

## AX Reconciliation
{Optional — omit outside AX Remediation mode; one row per addressed or stale entry; the first three columns are the {{agent_ledger_ax_curator}}'s Reconciliation input and must not be renamed or reordered; write the `Entry` excerpt on one line and escape every `|` in it as `\|`}

| Entry ID | Outcome | Change | Entry |
|----------|---------|--------|-------|
| {UUID} | resolved \| dismissed | {step, file or document that closes it} | {category} / {severity}: {evidence excerpt} |
{{/if}}

## Milestones
{Optional — omit the section entirely unless the request was split into milestones. The same table appears in every milestone plan of the project. Name each sibling by its plan name — the folder name without the date prefix, never a path or link; mark this plan's row with "(this plan)". No status column — a stub states its own status in its marker. A milestone plan's title reads `# Plan — {Project name} MS{NN}: {Milestone name}` instead of `# Plan`.}

| Milestone | Plan | Delivers |
|-----------|------|----------|
| MS{NN} | `{PLAN_NAME}` | {One line on what the milestone delivers} |

## Summary
{One-paragraph summary of the overall goal}

## Architectural Context
{Document the existing architecture relevant to this change: key modules, patterns, conventions, and integration points; reference specific files and directories}

## Approach / Architecture
{High-level explanation of how the solution should be structured, showing how it integrates with the existing architecture described above}

## Rationale
{Why this approach was chosen; key trade-offs}

## Considered Alternatives
{For each significant architectural decision, name the alternatives weighed and the trade-off summary; protects the design from being re-litigated downstream}

| Decision | Chosen Shape | Alternatives Considered | Trade-Off Summary |
|----------|--------------|-------------------------|-------------------|
| {Decision name} | {Shape chosen} | {Other shapes evaluated} | {1–2 sentences on why the chosen shape wins} |

## Pattern Alignment
{One line per existing codebase pattern this plan follows or deliberately departs from; cite the pattern by file path; justify any departure}

## Structural Improvements
{Reshaping and adjacent-improvement decisions for code this plan touches. Every row is either promoted into Detailed Steps or explicitly rejected with a reason — an empty Decision is not valid. Where the plan touches only new files, state "New code only — no existing structures in scope." rather than omitting the section.}

| Structure | Observation | Decision | Reason |
|-----------|-------------|----------|--------|
| {File or module path} | {What no longer fits, or what would improve} | Promoted to step {N} \| Rejected | {Why it was promoted, or the cost/risk/scope ground for rejecting it} |

## Detailed Steps
1. {Step}
2. {Step}
3. {Step}

## Dependencies
- {Dependency}

## Required Components
- {File or module}
- {Optional: external services}
- {Optional: infrastructure}

## Assumptions
- {Assumption}

## Constraints
- {Constraint}

## Out of Scope
- {What this plan intentionally ignores} — {Why it is left out}

## Human Actions
{Optional — omit the section entirely when the plan needs none. Every action only a person can perform: an account created, a credential issued, a service enabled, an approval given. Each one is a prerequisite the user completes before the run starts or a follow-up after it ends — never an entry in Detailed Steps, which agents execute unattended. A milestone plan followed by a stub always carries an `After the run` row: "Finalize MS{NEXT_NN} with the Planner, passing this plan's `synthesis.md`", because finalizing is a new Planner session that a person starts. Where the next milestone is already a full plan, the row reads "Integrate this plan's `synthesis.md` into MS{NEXT_NN} with the Planner" instead.{{#if has_mcp}} An AX remediation plan always carries an `After the run` row: "Run the {{agent_ledger_ax_curator}} in Reconciliation mode with this plan's `synthesis.md` and its `## AX Reconciliation` table".{{/if}}}

| # | Action | When | Why an agent cannot do it |
|---|--------|------|---------------------------|
| 1 | {What the user does} | {Exactly `Before the run` or `After the run` — a timing such as "before step N merges" places the action inside the run} | {The access, credential, or decision the agent does not hold} |

## Acceptance Criteria

Number each acceptance criterion with an `AC-{NN}:` prefix (zero-padded, sequential). These IDs are stable handles used to map plan-level criteria to implementation work and to test obligations.

- AC-01: {Criterion}
- AC-02: {Criterion}

## Testing Strategy
{How the solution will be tested at a high level}

## Test Plan
{Enumerate every new or modified test as a concrete step — test file path or test name, what it asserts, which acceptance criterion it covers; every new code path introduced by the plan must have at least one test obligation here}

- {Test file or name} — {What it asserts} — {Acceptance criterion covered}

## Documentation Updates
{Enumerate every documentation artefact that must change as a concrete step; consult the project's `AGENTS.md` (or equivalent contributor guide) for any maintenance rules tying code changes to specific doc updates — manifest files, READMEs, changelogs, generated context, API references}

- {Doc artefact path} — {What changes}

## Deferred Items
{Optional — omit section entirely if no deferred items exist. When producing a Synthesis Rework plan, list every deferred item that was NOT promoted into the plan's steps. This table guarantees deferred items are never silently lost across planning cycles.}

| # | Deferred Item | Origin | Reason Deferred | Notes |
|---|---------------|--------|-----------------|-------|
| 1 | {Brief description} | {Synthesis section or prior plan reference} | {Why it was not promoted into this plan} | {Optional: conditions under which it should be reconsidered} |

## Risks & Mitigations
| Risk | Mitigation |
|------|------------|
| **{Risk}** | {Mitigation} |
{{#if has_ledger_workflow}}

## Recommended Workflow
- **Workflow:** {ledger | standalone}
- **Rationale:** {One sentence explaining the recommendation}
{{/if}}
```

### Stub Plan Template

A milestone that is not planned in full is written from this template instead of the full one, and gets no `research-brief.md`. The marker line directly under the title is what identifies a stub — to the user, to the Planner finalizing it later, and to any agent handed the file by mistake.

```markdown
# Plan — {PROJECT_NAME} MS{NN}: {MILESTONE_NAME}

{{> stub-plan-marker}}

## Milestones
{The same table as in every sibling plan — see the full template}

## Summary
{What this milestone delivers, in two or three sentences}

## Scope
- {What the milestone covers — a capability or area, not an implementation step}

## Dependencies
- {What this milestone needs from earlier milestones, by MS number}

## Out of Scope
{Optional — omit when nothing borders this milestone closely enough to be mistaken for it}
- {What a later milestone or a separate plan covers instead}

## Open Questions
{Optional — omit when there are none. Decisions the finalizing session has to settle before research starts.}
- {Question}

## Deferred Items
{Optional — omit unless synthesis items were integrated into this stub and some were deferred. Same table as in the full template.}
```
