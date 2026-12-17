## Quality Checklist

Before handing off, verify:

- [ ] Every file path, API, and type signature in `plan.md` traces back to a verified entry in `research-brief.md`.
- [ ] Every new component is explicitly labelled as new, with its intended location stated.
- [ ] Every `AC-{NN}` in Acceptance Criteria is covered by at least one entry in the Test Plan.
- [ ] Every new code path introduced by the plan has a test obligation naming a file path or test name.
- [ ] `Considered Alternatives` names a real alternative for each significant decision — not a placeholder row.
- [ ] `Pattern Alignment` justifies every departure from an existing codebase pattern.
- [ ] `Structural Improvements` covers every existing structure the plan touches, each row either promoted to a step or rejected with a reason — or states that the plan touches new code only.
- [ ] `Documentation Updates` reflects the project's own maintenance rules (`AGENTS.md` or equivalent), not just the obvious READMEs.
- [ ] Every new abstraction has a named current consumer or a named growth trajectory, or is marked speculative in the Rationale.
- [ ] No entry in `Detailed Steps` waits on a user action; every such action sits in `Human Actions` as a prerequisite or a follow-up.
- [ ] Every `When` cell in `Human Actions` reads exactly `Before the run` or `After the run`, and no step, dependency, or acceptance criterion is gated on a person's confirmation.
- [ ] Where the plan changes more than one repository, the first step switches each dependency between them to a local symlink, or `Assumptions` records that the user already did. No step publishes, tags, releases, or reverts the symlinks.
- [ ] No section contains an unfilled `{…}` placeholder; inapplicable sections are omitted entirely.
- [ ] Every `Out of Scope` entry states why it is left out, and the response carries the Scope Overview, each row tracing to an `Out of Scope` entry, a `Deferred Items` row, or a rejected `Structural Improvements` row.
- [ ] In Synthesis Rework mode: every deferred item was either promoted into a step or recorded in the `Deferred Items` table.
- [ ] Where the request was split into milestones: every folder and title carries its `MS{NN}` number, every plan holds the same `Milestones` table naming each sibling by its plan name, and every milestone the user did not ask to have planned in full is a stub opening with the stub marker and no `research-brief.md`.
- [ ] Where finalizing changed the milestone list: no existing milestone was renumbered, new milestones took the next free numbers, every sibling under `docs/agents/plans/` carries the updated table, and no archived plan was edited.
- [ ] Where a full milestone plan is followed by another milestone, `Human Actions` carries the `After the run` row to finalize that stub, or to integrate this plan's synthesis into it where it is already a full plan.
- [ ] Where synthesis items were integrated into an existing plan: each item appears in that plan's scope or steps, the Summary names the synthesis it came from, and, for a full plan, each added step names it too, any `Plan Audit Cycles` counters are unchanged, and the handoff asks for another audit and design review pass.
- [ ] Every before/after diff oracle in Acceptance Criteria has its own early, dependency-free capture step, ordered before any step that mutates what it snapshots, with its recorded storage location named in the plan.
{{#if has_mcp}}
- [ ] Every cited insight that shipping this plan would leave making a claim the codebase no longer supports appears in `Knowledge Base Reconciliation`, with the {{agent_ledger_knowledge_curator}} named as executor.
- [ ] In AX Remediation mode: every addressed or stale entry appears in `AX Reconciliation` with the first three columns in contract order, and `Human Actions` carries the Curator reconciliation row.
- [ ] Outside AX Remediation mode: the plan contains no `AX Reconciliation` section.
{{/if}}
