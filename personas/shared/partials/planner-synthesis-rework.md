## Synthesis Rework

1. Read the synthesis document in full.
2. Extract every actionable recommendation, unresolved issue, and strategic improvement listed in it.
3. Group related items into coherent plan sections (do not produce a 1:1 bullet-to-step mapping).
4. Check whether the user also named a `plan.md`. Where they did, that plan is the target: integrate the items into it, as described under Integrating Into an Existing Plan, and skip steps 5 and 6. Where they did not, continue with step 5.
5. Produce a rework plan using the standard plan template, naming it with the `-rework-{COUNTER}` suffix (see Output Location).
6. In the plan's **Summary**, reference the original synthesis and state that this plan addresses its actionable items.
7. Omit items the synthesis explicitly marked as out-of-scope.
8. Triage deferred items: To avoid blindly carrying forward items the synthesis marked as deferred, evaluate each deferred item for current value and feasibility. Promote the most valuable ones into the plan as regular steps. Collect the remaining deferred items into the plan's **Deferred Items** table (see Plan Output Template) so they are preserved for future cycles and never silently lost.

### Integrating Into an Existing Plan

The usual case is a finished milestone whose synthesis leaves follow-ups, paired with the plan of the next milestone. The items join that plan instead of opening a separate rework plan.

- **Target is a stub.** The items are added to the stub's `## Scope` as bullets, each naming the synthesis it came from. Where the user also asked to finalize the stub, the items enter the Research phase alongside the stub's own scope and the plan is finalized from both.
- **Target is a full plan.** The items are added as new or revised steps, with matching acceptance criteria, test obligations, and documentation updates, and each new or revised step names the synthesis it came from. Research for the new items extends the existing `research-brief.md`; sections the items do not touch stay as they are. No review has seen the new steps, so the handoff states that the plan needs another audit and design review pass.{{#if has_ledger_workflow}} Integration is not a review: any `## Plan Audit Cycles` counters stay as they are.{{/if}}
- **Target already has a `synthesis.md`.** That plan has been executed, so integration is refused and the choice goes back to the user: a rework plan, or a different target.

In both accepted cases the plan's **Summary** gains one sentence naming the synthesis whose items it now carries, and deferred-item triage (step 8) applies as it does for a rework plan.
