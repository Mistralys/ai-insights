# Synthesis: AX Feedback MS03 - Remediation Mode

**Status:** COMPLETE (10 of 10 work packages, all pipeline stages passed)

### Outcome Summary

The ledger Planner gained an explicit AX Remediation mode that plans fixes for open AX entries and names every addressed entry in an AX Reconciliation plan section for the Ledger AX Curator. The work spanned the MCP server (recurrence fields, entries view, filters, paging and a read-only sink status on the list tool, plus a resolved_by field on the update tool), the persona partials and Planner and Curator personas, and a build check that keeps the reconciliation contract identical on both sides. The full exit gate passed with zero failures; the change stays inert until the live MCP server is rebuilt and restarted, and the ctx-generate step of the exit gate could not run because that command no longer exists.

### Metrics

- Final exit gate (QA, WP-010): build-personas --check 0 errors; check-version-sync passes; root npm test 804 passed; mcp-server build, tsc --noEmit clean; mcp-server npm test 5322 passed. Total 6126 passed, 0 failed.
- Per-WP highlights: WP-001 storage tests 493 passed; WP-002 5317 passed; WP-003 5321 passed after one rework; WP-004 5322 passed; WP-009 788 root tests passed (5 skipped).
- Security audits: WP-001, WP-002, WP-003, WP-005 all PASS with 0 issues.
- Code reviews: all 10 WPs PASS, 0 blocking issues.
- Rework: WP-003 had one QA FAIL (tests/schema/ax-feedback.test.ts key list lacked resolved_by), fixed in one implementation rework. No other rework.
- Coverage percentages were not recorded in the ledger.
- No exit-gate baseline worktree was needed because every command passed.

### Strategic Recommendations

- Compute recurrence on the unfiltered store and return it as response-only fields (duplicate_count, duplicate_ids, distinct_agents); entries are copied, never mutated, so list stays read-only and the default response stays stable (WP-002 review gold nugget).
- Fix a build-check trigger at its cause: the substring AX heading trigger would have tripped on every new AX-named heading, so it became a line-anchored exact match (WP-009). This avoids the same trap in MS04's seven further personas.
- A slug-keyed contract parity check makes a column rename on either side of the Planner to Curator hand-off fail the build, rather than relying on documentation.
- The sink gate fails closed and has the server report sink state, so no persona pins sink file paths; probeAxSink reuses claimAxSink's constants and assertRepoRoot so probe and import cannot drift (WP-001, WP-005).
- Mirror an existing field's lifecycle when adding a new one (resolved_by follows resolution: strict input, permissive storage, no migration) and reuse the input schema's shape in the tool schema to single-source validation (WP-003).
- Sequencing lesson: partial and template WPs (WP-005 to WP-007) intentionally left the build red until WP-009's trigger fix; the dependency was flagged in every stage and honoured, but a trigger-first ordering would have kept intermediate builds green.

### Code Insights

**Developer**
- WP-002: optional resolved_by added to the storage entry schema so the filter can read it (zod strips unknown keys); entry-level filters take arrays (OR within one).
- WP-009: existing owner-persona fixtures were extended with the contract string since the curator slug now requires it.
- WP-010: no base-commit baseline recorded because all gate commands had zero failures.

**QA**
- WP-001: probeAxSink untested for a directory or symlink at the sink path (reports pending for any existing path).
- WP-002: no dedicated tests for entry_ids OR/AND combinations or last-page next_offset null.
- WP-004: the cwd_path-in-project test stubs resolveProjectPath with mockResolvedValueOnce rather than a real ledger lookup.
- WP-008: cosmetic, the 1.1.0 changelog line in ledger-ax-curator.yaml has no terminating period.

**Reviewer**
- WP-002: listAxFeedback is now about 140 lines; extract filter/aggregate/paging helpers if it grows.
- WP-009: AX_HEADING_RE uses $ with /m; CRLF output would leave a trailing \r that [ \t]* does not absorb.
- WP-001: consider documenting probeAxSink's presence-only semantics in JSDoc.

**Documentation**
- WP-001: probeAxSink JSDoc does not state that pending/set_aside are true for any existing path; the manifest now does.
- WP-003: data-flows.md updateAxEntryStatus lines still mention only resolved_at and resolution being stamped or cleared.
- WP-007: the Planner rationale paragraph and AX Curator section of personas data-flows.md did not describe the Remediation hand-off (WP-010 later covered section 7).
- WP-002: personas api-surface.md and data-flows.md mentions of ledger_list_ax_feedback were not verified against the entries view.

### Deferred & Follow-Up Items

| Source | Agent | Item | Type / Priority |
|---|---|---|---|
| WP-010 / project | Project Manager (Ledger Doctor) | plan.md and the WP-010 description Notes still mention `node scripts/cli.js ctx-generate`, a command removed with the CTX tooling; historical text left untouched. WP-010 AC 4 and the exit-gate AC were rewritten. | Deferred, medium (stale text only) |
| WP-010 | Developer | `.context/` regeneration could not be performed because ctx-generate no longer exists; the plan's regeneration deliverable for `.context/` was not met. | Out-of-scope (tool removed), medium |
| WP-001 | QA / Reviewer / Documentation | Add a probeAxSink test for a directory or symlink at the sink path and state the presence-only semantics in the JSDoc. | Deferred, low |
| WP-002 | QA / Reviewer | Add tests for entry_ids OR-within/AND-across combinations and last-page next_offset null; consider extracting listAxFeedback helpers. | Deferred, low |
| WP-002 | Documentation | Verify personas api-surface.md and data-flows.md mentions of ledger_list_ax_feedback against the entries view. | Deferred, low |
| WP-003 | Documentation | Add resolved_by lifecycle to the updateAxEntryStatus lines in mcp-server data-flows.md. | Deferred, low |
| WP-004 | QA | Exercise a real ledger lookup in the cwd_path-in-project test instead of a one-shot stub. | Deferred, low |
| WP-009 | Reviewer | Accept trailing CR in AX_HEADING_RE if CRLF builds are ever supported. | Deferred, low |
| WP-002 / WP-003 / WP-010 | Developer / Release Engineer | The list-tool and update-tool changes are inert until the live MCP server is rebuilt and restarted (Human Action). | Follow-up, medium |
| WP-008 | Release Engineer | Generated persona outputs stay out of commits on a feature branch per the standing decision. | Follow-up, low |
| WP-003 | Release Engineer | mcp-server module changelog (v2.15.0) was not re-based against the repo-wide tag 2.18.0. | Follow-up, low |

### Next Steps

- Human action: rebuild and restart the live MCP server so the new list and update tool contracts take effect.
- Planner: seed the next cycle with MS04 (AX-named headings in seven further personas, which the exact-heading trigger now supports) and MS05 (GUI work consuming the list filters and paging).
- Remove the stale ctx-generate references from plan.md and WP text, and decide whether `.context/` still needs any regeneration mechanism.
- Pick up the small low-priority test and documentation gaps listed above in a maintenance pass.
