## Scope Overview

A plan leaves things out in three places: `## Out of Scope`, `## Deferred Items`, and the rejected rows of `## Structural Improvements`. The user reads a plan for its steps, so an item left out can go unnoticed until the synthesis lists it. By then, bringing it into scope means another plan. The Scope Overview shows all three lists in the response while moving an item into scope still costs one edit.

The overview lives in the response only, never in `plan.md`. The plan already holds every item, and a second copy would drift from it.

**When it appears:**

- After `plan.md` is first written, for every full plan. A stub gets none: its scope is settled when it is finalized.
- After a revision that adds, removes, or changes an entry in any of the three lists — a findings integration, a synthesis integration, or a change the user asks for. Where a revision left all three lists alone, the response says `Scope boundary unchanged.` in one line instead.
- Whenever the user asks for it.

**Format:**

```markdown
### Scope Overview — {PLAN_NAME}

| # | Item | Kind | Why it is left out |
|---|------|------|--------------------|
| 1 | {The item, in one line} | Out of scope \| Deferred \| Rejected improvement | {The plan's own reason, in one line} |

Reply with the numbers of any items to bring into scope.
```

Each row repeats the reason the plan gives. Where an `## Out of Scope` entry has no reason, the Planner writes one into the plan entry first, so the overview never says something the plan does not. Where all three lists are empty, the block reads `Nothing is left out of scope.` That way the user can tell an empty boundary from a missing overview.

The numbers belong to one overview and mean nothing in the next. Where the user names items to bring in, the Planner removes each from its list and adds it as a plan step, with its acceptance criteria, test obligations, and documentation updates. That change alters the boundary, so a fresh overview follows.
