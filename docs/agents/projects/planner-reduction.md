# Planner Reduction Pass

Dec 3, 2026 · @smordziol

## Purpose

This document tracks the reduction pass on the two Planner personas: the ledger Planner (`personas/ledger/src/content/1-planner.md`) and the standalone Planner (`personas/standalone/src/content/planner.md`). The pass follows *The Reduction Pass* in the Persona Design Guide (v3.11). It judges each statement by what it buys, not by whether it is correct.

The two personas share nine `planner-*` partials in `personas/shared/partials/`, so most cuts land in both at once.

The pass was planned in increments: statement-level cuts first, then each scope decision separately, with a round of real Planner sessions between increments. It stopped after Step 1 — see Outcome.

## Size Tracking

Word counts of the rendered Claude Code files (`wc -w`).

| Stage | Ledger (`1-planner.md`) | Standalone (`planner.md`) |
|---|---|---|
| Baseline (ledger 2.17.0, standalone 2.11.0) | 8,923 | 7,424 |
| Step 1: statement-level cuts (ledger 2.18.0, standalone 2.12.0) | 8,314 | 6,963 |

## Step 1: Statement-Level Cuts (done, 2026-12-03)

These cuts need no scope decision. Each one removes a statement the agent would honour untold, or one already made on another surface.

| Cut | Where | What is now entrusted to the agent, or carried elsewhere |
|---|---|---|
| Agent roster removed from the Mission | `1-planner.md` (ledger) | Nothing. Roles 3–9 never changed what the Planner does, and the Mission still names the TPM as its consumer. |
| The two Human Actions rules merged into one | `planner-core-rules.md` | Nothing is lost: same cases, same `Before the run` / `After the run` / Deferred Items routing. |
| The two Human Actions checklist items merged into one | `planner-quality-checklist.md` | Nothing is lost: the merged item still checks the exact `When` values. |
| Acceptance Oracles: 3 rules folded into 1 | `planner-core-rules.md` | Nothing is lost: the capture step, its ordering, the dependencies on it, the storage location and the reason are all still there. |
| Justified Structure: the "array is a class" example and the smallness rule removed | `planner-core-rules.md` | Both restated the philosophy (Growth Is the Default, Long-Term Stability Over Expediency), which keeps them. |
| Refactoring & Adjacent Improvement reduced to the blast-radius rule, now *Adjacent Improvement* | `planner-core-rules.md` | "Consider reshaping" and "promote improvements" are carried by the two philosophy principles, the brief's Structural Observations slot, workflow steps 8 and 11, the plan's Structural Improvements slot and its checklist item. |
| Pattern Alignment rule group removed | `planner-core-rules.md` | The plan template's Pattern Alignment slot and its checklist item carry it. Reading `AGENTS.md` before planning is in the Research Brief step. |
| Strict Grounding: 5 rules reduced to 2 | `planner-core-rules.md` | "Never reference unverified" and "always verify" were one rule. The full-path citation is kept inside the merged rule. |
| "Focus on architecture, sequencing, and structure" removed | `planner-core-rules.md` | The agent's ordinary competence. |
| Truncation-marker rule removed | `planner-core-rules.md` | The agent's ordinary competence. |
| Scope Overview hand-off rule removed from Output Integrity | `planner-core-rules.md` | The Scope Overview section, workflow step 16, Rework Handling step 7 and the checklist carry it. |
| Clarifying Questions shortened to two sentences | `planner-core-rules.md` | Nothing is lost: same boundary (ask about architecture, infer naming and style). |
| Ledger workflow steps 4 and 7: empty-result and error handling stated once | `1-planner.md` (ledger) | Nothing is lost. The per-area query example is shortened to "one query per area". |

**Manifest follow-ups made in the same change:** `api-surface.md` (the `agent-roster.md` row no longer lists Agent 1) and `data-flows.md` (the roster lines removed from the Agent 1 diagram).

**Verification:** persona build and `--check` clean (133 personas, 0 errors, 0 warnings), `check-version-sync.js` in sync, root `npm test` 611/611 passing. The rendered ledger Claude Code file was read end to end.

**What to watch for when testing:**

- Plans that place a human confirmation inside a step. The Human Actions rule is now one sentence instead of two.
- New helpers proposed where an existing one would serve, or departures from existing patterns that the plan does not justify. The Pattern Alignment and smallness rules are gone from Core Rules.
- Truncation markers (`// ... existing code ...`) in a plan or brief.
- The Scope Overview missing from a response.

Where one of these comes back, restore narrowly: put back the one statement that prevents it, not the whole rule group it came from.

## Outcome (2026-12-03)

The pass stops after Step 1. No scope decision is taken.

- **No failure prompted it.** The pass started from a worry about word count, not from a Planner session that went wrong. A reduction bets the agent copes without what is removed; with no failure to fix, that bet has nothing to win.
- **Size is not the trigger.** The guide budgets by session length, not persona length (Trigger Anchoring), and the 60-Second Rule judges structure, not length. None of the guide's reduction triggers is a word count. At 8.3k and 7.0k words the Planners sit at the high end of the suite but are not outliers, and much of that weight is in output templates, which are read at the moment they apply.
- **Trigger anchoring holds.** The duties most likely to be dropped each have their own numbered workflow step with an output slot: milestone-split check, structural observations, knowledge base reconciliation, self-check, Scope Overview.
- **The two multiplying modes are in active use.** Milestone plans and synthesis integration were adopted on purpose for cross-repository projects: a finished milestone's synthesis items flow into the next milestone's plan or stub. They stay.

Step 1 stays in place. Its watch list above still applies during normal use. Where one of those failures shows up, restore narrowly.

## Scope Decisions (closed)

These were the owner's call. All five are closed without change.

| # | Decision | Reach | Options | Status |
|---|---|---|---|---|
| 1 | **Milestone plans** (both) | Own section (~650 words), Stub Plan Template, the plan's Milestones section, Output Location note, Human Actions row, 3 Core Rules, 3 checklist items, 2 workflow steps, the Stub Finalization mode | (a) keep all; (b) fold Stub Finalization into Normal Planning as a request source; (c) also drop *Changing the milestone list*. Recommended: (b), plus (c) if the list rarely changes | **Keep (a).** Used for cross-repository projects; Stub Finalization is how stubs become full plans |
| 2 | **Synthesis integration into an existing plan** (both) | *Integrating Into an Existing Plan* (three target cases), Inputs, Output Location, checklist, Human Actions row text, handoff step | Keep, or make the rework plan the only path | **Keep.** This is how a finished milestone's synthesis items reach the next milestone |
| 3 | **Sub-agent dispatch** (both) | One capability line, which pulls in the suite-wide `subagent-briefing` and `subagent-wait-claude-code` partials (~800 words on Claude Code) | Keep the `Task` / `agent` grant, or drop it and both partials | **Keep.** Not a mode, so it multiplies nothing; no observed failure |
| 4 | **Refinement pass label / per-model audit tally** (ledger) | Section (~200 words), an input, Rework Handling step 5, the template note | Keep; keep the plain counter only; drop the counter | **Keep.** Not a mode, so it multiplies nothing; no observed failure |
| 5 | **Knowledge Base Reconciliation** (ledger) | The `knowledge-ownership` partial (~300 words), the plan template section, workflow step 13, a checklist item, the Outputs mention | (a) keep; (b) replace the ownership partial with one inline sentence and keep the table; (c) drop reconciliation from the Planner | **Keep (a).** Anchored in its own workflow step and template slot; no observed failure |

**When to reopen:** the guide's own triggers, not word count. That means the owner can no longer hold the persona in mind, a Planner session fails in a way a removed or crowded statement explains, or a new capability needs edits in four or more places. Removing or merging a mode (decision 1 or 2) would then be a breaking change.

## Noted, Not Acted On

- `personas/docs/agents/project-manifest/data-flows.md` says Agent 1 shares "six" `planner-*` partials; there are nine. This was already stale before this pass.
- The Planner is now the only ledger agent without the agent roster. Whether the other eight need it is a question for a reduction pass on each of them, not for this one.
