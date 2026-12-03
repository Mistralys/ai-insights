
## Synthesis

### Completion Status
- Date: 2026-11-27
- Status: COMPLETE
- Completed by: Standalone Developer Agent
- Research brief: used
- Archived in Ledger: 2026-11-27

### Outcome Summary

The workflow specification and `shared/workflow-manifest.json` are back at v2.9.0, the version the code matches, so the branch can merge in sync. The v2.10.0 text was first saved as a patch file, the ten spec files were restored from `74ea116e^` with read-only git, and the incidental link and symbol repairs were re-applied on top. The topics document records the cut and the known divergences. No code changed.

### Implementation Summary
- Saved the v2.10.0 spec and manifest diff to `docs/agents/projects/workflow-spec-v2.10.0.patch`; it reverse-applies to the v2.10.0 tree and forward-applies to the restored tree.
- Restored the ten spec files and the manifest `spec_version` to v2.9.0 (README reads `**Version:** 2.9.0`).
- Repaired the 15 unresolved cross-reference anchors (links changed, no heading touched) and the unrendered warning symbol in `dependencies-and-rework.md`; the sweep now reports none unresolved.
- Replaced the v2.10.0 bullet in both WIP changelog entries with one repair `Docs:` bullet.
- Topics document: housekeeping corrected, open questions 1 and 2 settled, new "Spec state at merge" section (four divergences with spec side, code side and owning topic; patch location and `--3way` note; free version numbers), and a v2.10.0 note on T1, T7, T8 and T10.
- Corrected the P07 FROZEN banner and the handoff-depth research brief.

### Documentation Updates
- `docs/agents/projects/workflow-reliability-topics.md`: records the cut, the settled questions and the remaining divergences.
- `docs/agents/projects/workflow-spec-v2.10.0.patch`: new, keeps the removed text recoverable.
- `changelog.md`, `mcp-server/changelog.md`: repair bullet replaces the v2.10.0 bullet.
- P07 plan banner and handoff-depth research brief: stale v2.10.0 statements corrected.

### Verification Summary
- Tests run: `npm test` in `mcp-server/` (includes the README/manifest parity test); `git apply --check` in both directions; exact `git diff 74ea116e^` comparisons of the spec files.
- Static analysis run: `node scripts/validate-workflow-manifest.js` (spec_version=2.9.0), `npm run check:roles`, `node scripts/check-version-sync.js`, throwaway anchor sweep (scratch directory), search of the spec directory for v2.10.0 terms (no hits).
- Result: PASS. Six untouched spec files are identical to `74ea116e^`; the four repaired files differ only on 14 link/symbol lines.

### Code Insights

#### Implementation Decisions
- [LOW] (decision) docs/agents/projects/workflow-spec-v2.10.0.patch: Plan step 2 puts the forward apply-check before the manifest restore (step 3), but the patch includes the manifest, so the check passes only once both are restored; it was run after step 3.
- [LOW] (decision) mcp-server/docs/agents/workflow-specification: Step 4 hunk review found removals beyond the link and symbol repairs (hardcoded-upstream implementation notes, null-prerequisite guard notes, release-engineer self-rework notes, §21.40/§21.43 headings). They look tied to the v2.10.0 restructuring, not independent corrections; none were carried. The user decides later.

#### Follow-Up Items
- [MEDIUM] (debt) personas/package.json: The verification commands (`npm test` in `mcp-server/` and/or `check-version-sync.js`) bumped the version from 3.40.0 to 3.41.0 on a clean tree. I restored the original value by file edit. A check that rewrites a tracked file should be made side-effect-free.

### Additional Comments
- The patch was taken before the link repairs, so a later `git apply --3way` may need a manual merge on the repaired link lines.
- Human actions remain: commit, merge, restart the STABLE server, knowledge-base reconciliation of insight `48ddd1e0`, and releasing the WIP changelog entries.
