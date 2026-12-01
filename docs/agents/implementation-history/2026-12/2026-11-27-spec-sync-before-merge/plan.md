# Plan — Spec–Code Sync Before Merge

## Plan Audit Cycles
- Audits: none — Plan Auditor v1.15.0
- Architectural Reviews: none — Plan Architect Reviewer v2.7.0

## Prior Project Context

- **Origin:** The user stopped the P07 plan on 2026-11-27 and cut the `feature-pipeline-adjustments` work into independent topics (`docs/agents/projects/workflow-reliability-topics.md`). The next priority is to ship what exists before any further untested change.
- **User decision (2026-11-27), option A:** the branch is merged with the specification and the code in sync for everything this branch introduced, using the minimum change. Spec v2.10.0 (commit `74ea116e`, spec only) has no code behind it, so it is taken out of the spec before the merge. The four divergences that already exist on `main` stay listed in the topics document and are not fixed here.
- **Why not keep v2.10.0:** the P07 research brief found real gaps in it (the consolidated algorithms §10b.1, §10b.2 and §15.4 carry none of its rules). Verifying and implementing it is topics T1, T7 and T8, which the user parked or ordered after real runs.
- **Insights applied:** `48ddd1e0-7cd0-4ee9-940d-900687c76dc9` (spec v2.10.0 `rework_stage` validation order) describes sections this plan removes; see Knowledge Base Reconciliation.

## Knowledge Base Reconciliation

| Insight ID | Title | What the plan overtakes | Executed by |
|------------|-------|-------------------------|-------------|
| 48ddd1e0-7cd0-4ee9-940d-900687c76dc9 | Spec v2.10.0 rework_stage validation is order-dependent: snapshot before auto-cancel (§21.11) | It cites §21.11's numbered pseudocode, §14.15 `targetedReworkAgent` and the §6.2 `rework_stage` rows as current spec. After this plan the spec is v2.9.0 and none of those sections exist. The text survives in `docs/agents/projects/workflow-spec-v2.10.0.patch`. | Ledger Knowledge Curator v1.4.2 (Targeted Reconciliation) |

## Summary

Spec v2.10.0 is on the branch but no code implements any of it. This plan puts the workflow specification and the workflow manifest back to v2.9.0, the version the code (including P03 and P04) matches, so the branch can be merged in sync. It first saves the v2.10.0 text as a patch file so nothing is lost. Restoring the files exactly would bring back 15 broken cross-reference anchors and one unrendered symbol that v2.10.0 had repaired, so those repairs are re-applied on top of the restored text. The topics document then records the cut: what the spec now says, how to bring v2.10.0 back topic by topic, and the four known divergences between spec and code that already exist on `main`. No code changes.

## Architectural Context

- **Specification:** `mcp-server/docs/agents/workflow-specification/` (ten Markdown files, `README.md` holding the version header and changelog). Root `AGENTS.md` says workflow-logic changes go spec first, then code, tests and `constraints-workflow.md`. This plan runs the other way and only restores the spec; `constraints-workflow.md` was never updated for v2.10.0 and needs no change.
- **Manifest:** `shared/workflow-manifest.json` L3 `spec_version`, mirrored by `SPEC_VERSION` (`mcp-server/src/utils/constants.ts`, derived at load time) and by the spec README `**Version:**` line. `mcp-server/tests/utils/workflow-manifest.test.ts` L343 asserts the manifest and README agree.
- **Changelogs:** `changelog.md` (open `v2.17.0` WIP entry) and `mcp-server/changelog.md` (open `v2.14.0` WIP entry), each ending with a bullet about v2.10.0.
- **v2.10.0 provenance:** one commit, `74ea116e`; nothing under the spec or `shared/` has changed since (`research-brief.md`).

## Approach / Architecture

1. **Save, then restore.** Export the v2.10.0 spec and manifest diff as one patch file under `docs/agents/projects/`. Then restore the ten spec files from `74ea116e^` with read-only git (`git show <rev>:<path>`) and write the content to the files. The restore is a file write, not a git operation, so no Git Committer step is involved.
2. **Keep the repairs v2.10.0 made to older defects.** Re-apply, on the restored files, the link repairs and the symbol fix that are independent of v2.10.0. The sweep script is the oracle. Headings are never changed; the links are.
3. **Record the cut** in the topics document and settle its two open questions.
4. **Verify mechanically:** exact diff against `74ea116e^`, the existing validators and suites, and the throwaway anchor sweep.

## Rationale

- The spec is authoritative over the code in this repository, so a spec that is ahead of the code is a lie about the running system. Taking the unimplemented text out is the smallest change that makes both true.
- All of v2.10.0 sits in one commit with no later edits, so the restore is exact and cheap to verify.
- The patch keeps the text recoverable even if the branch is squash-merged and the hash disappears. `docs/agents/projects/revise-specification.md` already describes it in prose, and the archived P06 plan records its six corrections.
- The 14 old broken links are not the concern of this plan, but restoring them would trade a coherent v2.10.0 sweep (0 unresolved) for an incoherent v2.9.0 one (15). Fixing them is one mechanical pass that the sweep proves.

## Considered Alternatives

| Decision | Chosen Shape | Alternatives Considered | Trade-Off Summary |
|----------|--------------|-------------------------|-------------------|
| How to get spec and code in sync | Remove v2.10.0 from the spec | Merge v2.10.0 with a "not yet implemented" note; hold the `74ea116e` commit back from `main`; implement v2.10.0 first | A note leaves every reader to guess which sections are real. Holding the commit back makes the merge harder and the history dishonest. Implementing first is the opposite of the user's priority. |
| How to restore the files | Write the content of `git show 74ea116e^:<path>` into each file | `git apply --reverse` of the patch; `git checkout 74ea116e^ -- <paths>` | A reverse apply can fail on any intervening edit and works on the tree; a path checkout is a git write operation, which agents do not run. `git show` plus a file write is read-only git and exact. |
| The 15 broken links and the escape | Re-apply the repairs after the restore | Restore verbatim and accept the regression; leave all of v2.10.0's incidental fixes in | A verbatim restore ships 15 broken anchors in an authoritative document. Keeping all of v2.10.0's incidental fixes would mean hand-picking hunks out of 288 inserted lines, which risks carrying v2.10.0 text back in. |
| Keeping a trimmed v2.10.0 (only what T1 needs) | Not kept | Keep the §14.14 / `idle_hours` / `REVIEW_ABANDONED` parts in the spec | Even the T1 subset has no code and has not been verified against §10b.1 and §10b.2. T1 brings its own text with its own code. |

## Pattern Alignment

- **Follows** the spec's anchor rule: headings are never renamed to fix a link (P06 plan; `docs/agents/implementation-history/2026-11/2026-11-24-p06-spec-headless-pm-review-actions/plan.md`).
- **Follows** the WIP-changelog convention: one `Docs:` bullet per documentation change in each open entry (`changelog.md`, `mcp-server/changelog.md`).
- **Follows** the version-parity guard in `mcp-server/tests/utils/workflow-manifest.test.ts` L343 by changing the README and the manifest together.
- **Departs** from nothing.

## Structural Improvements

| Structure | Observation | Decision | Reason |
|-----------|-------------|----------|--------|
| `shared/workflow-manifest.json` `spec_version` and the spec README `**Version:**` line | Two hand-synchronised copies | Rejected | Already guarded by `workflow-manifest.test.ts` L343; this plan changes both together. |
| Anchor checking | No script; the sweep is a throwaway | Rejected | A permanent script is topic T5, with its own tests and documentation. This plan needs the sweep once; a throwaway in the session scratch directory is enough. |
| The four known divergences (COMPLETE authority, aliases, `MAX_HANDOFF_DEPTH`, BLOCKED → READY) | Spec and code disagree on `main` today | Rejected | The user chose option A. They are listed in the topics document for T2, T3 and T4. Fixing them is code or spec work outside this plan's blast radius. |
| `docs/agents/projects/revise-specification.md` | The v2.10.0 amendment brief, now describing text that is no longer in the spec | Rejected | It is the prose source for bringing v2.10.0 back and stays untouched; the topics document tells readers what it now is. |

## Detailed Steps

1. **Save the v2.10.0 patch (no dependencies; do this before any step that edits the spec).**
   - Confirm that nothing has changed in the covered paths since `74ea116e`: `git diff 74ea116e HEAD -- mcp-server/docs/agents/workflow-specification shared` is empty. If it is not, stop this stage with a FAIL and report which files differ.
   - Write the output of `git diff 74ea116e^ 74ea116e -- mcp-server/docs/agents/workflow-specification shared/workflow-manifest.json` to the **new** file `docs/agents/projects/workflow-spec-v2.10.0.patch`. A tracked project directory is the location, so no step of this run cleans or overwrites it.
   - Prove the patch is whole: `git apply --check --reverse docs/agents/projects/workflow-spec-v2.10.0.patch` exits 0 on the current tree.

2. **Restore the ten spec files (depends on step 1).** For each of `README.md`, `data-model.md`, `dependencies-and-rework.md`, `edge-cases.md`, `handoff.md`, `operations.md`, `pipeline-routing.md`, `recommendations.md`, `state-machines.md`, `walkthrough.md` under `mcp-server/docs/agents/workflow-specification/`, write the output of `git show 74ea116e^:<path>` into the file. The other files in that directory were not changed by v2.10.0 and are not touched.
   - Prove the restore: `git diff 74ea116e^ -- <the ten paths>` is empty, and `git apply --check docs/agents/projects/workflow-spec-v2.10.0.patch` now exits 0 (the patch applies forward on the restored text). Do this before step 4 changes any line.
   - The spec README now reads `**Version:** 2.9.0` and `**Date:** 2026-10-16`.

3. **Restore the manifest field (depends on step 1).** In `shared/workflow-manifest.json` change `"spec_version": "2.10.0"` to `"2.9.0"` (L3). No other field changes.

4. **Repair the 15 links and the symbol on the restored files (depends on step 2).**
   - Write the throwaway sweep script in the session scratch directory (GitHub slug rules; `](file.md#anchor)` and `](#anchor)` links; headings inside fenced code skipped; duplicate-heading suffixes `-1`, `-2`). It lists unresolved links with file and line.
   - On the restored spec it must report exactly the 15 links in `research-brief.md` ("Anchor sweep"). If it reports a different set, record the difference in the pipeline summary and repair what it reports.
   - For each, change the link target to the real slug of the heading it names. The headings are not touched. The expected repairs:
     - `dependencies-and-rework.md` (2 links): `edge-cases.md#211a-administrative-reopen-of-cancelled-wps`.
     - `edge-cases.md`, `handoff.md`, `recommendations.md` (11 links to §21.63, §21.66, §21.67): the slugs of the headings with the `(legacy chains only — see §21.72)` suffix, computed by the sweep's slug function.
     - `edge-cases.md` (1 link): `recommendations.md#1412-project-manager-action-logic`.
   - In `dependencies-and-rework.md` L117 replace the literal `⚠` with the symbol `⚠` (the only `\uXXXX` escape in the spec).
   - Re-run the sweep: 0 unresolved.
   - Read the `74ea116e` spec diff once for hunks that are corrections independent of v2.10.0 beyond these two kinds. Record any in the pipeline summary. Do not carry them; the user decides later.

5. **Changelogs (depends on steps 2 and 4).**
   - In `changelog.md` and `mcp-server/changelog.md` remove the bullet `- Docs: Workflow specification v2.10.0 defines headless handling of every PM action.` from the open WIP entries.
   - Add in each, in the same position, one `Docs:` bullet naming the repair: `- Docs: Workflow specification: repaired 15 broken cross-reference anchors and an unrendered warning symbol.`
   - No other line changes. No version header, date or release state changes.

6. **Record the cut in the topics document (depends on step 2).** In `docs/agents/projects/workflow-reliability-topics.md`:
   - **Housekeeping:** mark the P01 archival done; correct the P07 bullet (the refinement is committed); replace the v2.10.0 bullet with the outcome of this plan (spec is v2.9.0, the v2.10.0 text is in `docs/agents/projects/workflow-spec-v2.10.0.patch` and described in `docs/agents/projects/revise-specification.md`).
   - **Open questions 1 and 2:** settle both (v2.10.0 was removed from the spec before the merge; the targeted-blocker text is out of the spec until T7 is revived). Question 3 stays.
   - **New section "Spec state at merge":** the spec is v2.9.0 and matches the code except for four known divergences, each with the spec side, the code side and the topic that owns it (COMPLETE authority → T2, role aliases → T3, `MAX_HANDOFF_DEPTH` → T4, BLOCKED → READY caller rule → T2, with the note that the code side was not checked). Take the facts from `research-brief.md` ("Project Documents and Plan Folders", the list of pre-existing divergences), and re-check each line reference before writing it.
   - **Topics T1, T7, T8 and T10:** add one sentence each saying the topic brings back the relevant part of the v2.10.0 text together with its code, from the patch, and verifies it against §10b.1, §10b.2 and §15.4 as it goes. Add a sentence under the new section that `git apply --3way docs/agents/projects/workflow-spec-v2.10.0.patch` is the starting point, and that the link repairs of step 4 may require a manual merge.
   - **Version numbers:** one sentence that v2.10.0 and v2.10.1 are free again and the first topic that ships spec text takes the next version.

7. **Correct two stale statements (depends on step 2).**
   - `docs/agents/plans/2026-10-19-p07-status-guard-spec-alignment/plan.md`: add one sentence to the FROZEN banner saying the v2.10.0 text it builds on was removed from the spec on 2026-11-27 and is kept in `docs/agents/projects/workflow-spec-v2.10.0.patch`. Touch nothing else in that plan.
   - `docs/agents/plans/2026-11-25-handoff-depth-ceiling/research-brief.md` L19: replace the sentence about the v2.10.1 patch with "The spec README says `**Version:** 2.9.0`; the v2.10.0 text was removed from the spec before the merge (see `docs/agents/projects/workflow-reliability-topics.md`)."

8. **Exit gate (depends on steps 1–7).**
   - `git diff 74ea116e^ -- ` the six untouched spec files (`README.md`, `data-model.md`, `operations.md`, `pipeline-routing.md`, `state-machines.md`, `walkthrough.md`) is empty.
   - The same diff for `dependencies-and-rework.md`, `edge-cases.md`, `handoff.md` and `recommendations.md` shows only the link and symbol lines of step 4 (at most 15 changed lines in total).
   - A search of the spec directory for `hasPendingRoleAction|targetedReworkAgent|rework_requested|rework_stage|wpIdleHours|idle_hours|integrity_reason|16\.3e|v2\.10` finds nothing.
   - The sweep reports 0 unresolved.
   - `node scripts/validate-workflow-manifest.js` (reports `spec_version=2.9.0`), `npm run check:roles` and `npm test` in `mcp-server/` (includes the README parity test), and `node scripts/check-version-sync.js` all pass. If a command cannot be run, say so in the summary.
   - `git status` lists only: the ten spec files (or the subset that differs from HEAD), `shared/workflow-manifest.json`, the two changelogs, the new patch file, the topics document, the P07 plan and the handoff-depth research brief, and this plan folder's own files.

## Dependencies

- Step 1 has none and must run first. Steps 2 and 3 follow it; 4 follows 2; 5 follows 2 and 4; 6 and 7 follow 2; 8 follows all.
- Commit `74ea116e` and its parent exist in the repository at run time (see Assumptions).

## Required Components

- Existing, modified: the ten files under `mcp-server/docs/agents/workflow-specification/` listed in step 2; `shared/workflow-manifest.json`; `changelog.md`; `mcp-server/changelog.md`; `docs/agents/projects/workflow-reliability-topics.md`; `docs/agents/plans/2026-10-19-p07-status-guard-spec-alignment/plan.md`; `docs/agents/plans/2026-11-25-handoff-depth-ceiling/research-brief.md`.
- **New:** `docs/agents/projects/workflow-spec-v2.10.0.patch`.
- Throwaway, not committed: the anchor-sweep script in the session scratch directory.

## Assumptions

- The working tree is clean at the start of the run and the covered paths are unchanged since `74ea116e`. Step 1 checks this and stops with a FAIL if it does not hold.
- The commit history is intact at run time (the commit is not yet squashed away), so `git show 74ea116e^:<path>` works.
- The 15 broken links and the one escape are the only incidental repairs the user wants kept; anything else the Developer finds is reported, not carried.

## Constraints

- No git write operations by any agent (stage, commit, revert, reset, path checkout, stash, push). Use `git show`, `git diff` and `git apply --check` only, with file writes by the editor or a shell redirect.
- Node-only for anything scripted (Cross-Platform Policy). The sweep script uses no shell utilities.
- No code under `mcp-server/src/`, `orchestrator/` or `personas/` changes. No release, tag or version bump of any package.
- Headings in the spec are never renamed.

## Out of Scope

- Fixing the four divergences between spec and code that already exist on `main`: COMPLETE authority and BLOCKED → READY (T2), role aliases (T3), `MAX_HANDOFF_DEPTH` (T4).
- A permanent anchor-check script (T5).
- Implementing any part of v2.10.0, trimmed or otherwise (T1, T7, T8, T10).
- Any change to `constraints-workflow.md` or other project manifests.
- Archiving, editing or deleting the P06 plan and synthesis in `docs/agents/implementation-history/`.
- Merging the branch, releasing, and restarting the Ledger server (Human Actions).

## Human Actions

| # | Action | When | Why an agent cannot do it |
|---|--------|------|---------------------------|
| 1 | Commit the changes (Git Committer) | After the run | Agents in this workflow do not run git write operations. |
| 2 | Merge `feature-pipeline-adjustments` into `main`. If it is squash-merged, the saved patch is the only copy of the v2.10.0 text beside the briefs. | After the run | Merging is the user's decision and a git write operation. |
| 3 | Restart the STABLE Ledger server after the merge, so it runs P03 and P04 | After the run | The live server is operated by the user (`docs/agents/project-manifest/live-workspace.md`). |
| 4 | Ask the Ledger Knowledge Curator to reconcile insight `48ddd1e0-7cd0-4ee9-940d-900687c76dc9` | After the run | Insight changes belong to the Curator, and the request is the user's to make. |
| 5 | Release the open WIP changelog entries (root v2.17.0, mcp-server v2.14.0 and the others) when ready | After the run | Releases belong to the user. |

## Acceptance Criteria

- AC-01: `docs/agents/projects/workflow-spec-v2.10.0.patch` exists. It reverse-applies cleanly to the v2.10.0 tree before the restore, and applies forward cleanly to the restored v2.9.0 text before the link repairs.
- AC-02: `README.md`, `data-model.md`, `operations.md`, `pipeline-routing.md`, `state-machines.md` and `walkthrough.md` in the spec directory are identical to their content at `74ea116e^`.
- AC-03: `dependencies-and-rework.md`, `edge-cases.md`, `handoff.md` and `recommendations.md` differ from `74ea116e^` only on the link lines and the one symbol line named in step 4 (at most 15 changed lines).
- AC-04: The spec README `**Version:**` line and `shared/workflow-manifest.json` `spec_version` both read 2.9.0, and the parity test passes.
- AC-05: The anchor sweep over the spec directory reports 0 unresolved links, and no spec heading has changed.
- AC-06: No v2.10.0 concept (`hasPendingRoleAction`, `targetedReworkAgent`, `rework_requested`, `rework_stage`, `wpIdleHours`, `idle_hours`, `integrity_reason`, §16.3e, "v2.10") appears in the spec directory.
- AC-07: In `changelog.md` and `mcp-server/changelog.md` the v2.10.0 bullet is gone, one repair `Docs:` bullet stands in its place, and no other line of either file changed.
- AC-08: `validate-workflow-manifest`, `check:roles`, `check-version-sync` and `npm test` in `mcp-server/` pass.
- AC-09: The topics document settles open questions 1 and 2, carries the "Spec state at merge" section with the four divergences each owned by a topic, states where the patch is and how to re-apply it, and notes on T1, T7, T8 and T10 that they bring back their part of v2.10.0 with their code.
- AC-10: The P07 FROZEN banner and the handoff-depth research brief no longer describe spec v2.10.0 as current.
- AC-11: No file outside Required Components changed.

## Testing Strategy

This plan adds no code, so it adds no automated tests. Verification uses the existing manifest validators, the existing `mcp-server` suite (its README parity test is the one that can catch a half-restored version), exact `git diff` comparisons against `74ea116e^`, and a throwaway anchor sweep that stands in for the permanent script of topic T5.

## Test Plan

- `git apply --check --reverse docs/agents/projects/workflow-spec-v2.10.0.patch` before step 2 and `git apply --check docs/agents/projects/workflow-spec-v2.10.0.patch` after step 2 — the patch is whole and reversible — AC-01.
- `git diff 74ea116e^ -- <six untouched files>` is empty — AC-02.
- `git diff 74ea116e^ -- <four repaired files>` lists only the step 4 lines — AC-03.
- `mcp-server/tests/utils/workflow-manifest.test.ts` ("manifest spec_version matches the workflow specification README Version line", L343) and `node scripts/validate-workflow-manifest.js` reporting `spec_version=2.9.0` — AC-04, AC-08.
- Throwaway anchor sweep (session scratch directory) reports 0 unresolved before and after step 5; a before-step-4 run reports exactly the 15 expected links — AC-05.
- Search of the spec directory for the v2.10.0 terms returns nothing — AC-06.
- `git diff` of the two changelogs shows one removed and one added line each — AC-07.
- `npm run check:roles` and `npm test` in `mcp-server/`, `node scripts/check-version-sync.js` — AC-08.
- Read of the topics document, the P07 banner and the handoff-depth brief against steps 6 and 7 — AC-09, AC-10.
- `git status` against the Required Components list — AC-11.

## Documentation Updates

- `docs/agents/projects/workflow-reliability-topics.md` — housekeeping, settled open questions, "Spec state at merge", notes on T1, T7, T8, T10 (step 6).
- `docs/agents/projects/workflow-spec-v2.10.0.patch` — new; the saved v2.10.0 text (step 1).
- `changelog.md` and `mcp-server/changelog.md` — v2.10.0 bullet replaced by the repair bullet (step 5).
- `docs/agents/plans/2026-10-19-p07-status-guard-spec-alignment/plan.md` banner and `docs/agents/plans/2026-11-25-handoff-depth-ceiling/research-brief.md` L19 — stale statements corrected (step 7).
- No project manifest changes: `mcp-server/docs/agents/project-manifest/constraints-workflow.md` never described v2.10.0, and no manifest cites the spec version beyond the derived `SPEC_VERSION`.

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| **The restore drops a correction made in v2.10.0 that is not tied to it** | Step 4 reads the `74ea116e` diff once, records any such hunk in the summary and carries only the known link and symbol repairs. The user decides on the rest. |
| **The saved patch no longer applies cleanly when a topic wants the text back** | The patch is taken before any repair, so it applies to the pure v2.9.0 text (checked in step 2). The topics document says to use `--3way` and warns about the link repairs. |
| **Someone reads the archived P06 synthesis or `revise-specification.md` as describing the current spec** | The topics document says what both now are, and the P07 banner is corrected. The archived P06 plan stays untouched as the historical record. |
| **The four remaining divergences go unnoticed after the merge** | They are written into the topics document with the spec side, the code side and the owning topic. |
| **The branch history changes (squash) before the run, so `74ea116e^` cannot be read** | Step 1 checks the paths and the Developer stops with a FAIL rather than guessing. The patch is created first and is the lasting copy. |

## Recommended Workflow
- **Workflow:** standalone
- **Rationale:** One session does the whole job: a mechanical restore of known files, a link repair proved by a sweep, and documentation edits, with no code and no pipeline stages that need separate review.
