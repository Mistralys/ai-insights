# Synthesis: Zod v4 Upgrade

**Status:** COMPLETE (7/7 work packages, all pipeline stages PASS)

### Outcome Summary

Upgraded zod in the Ledger MCP server from v3 to ^4.6.7 and vitest to ^4.1.12, closing GHSA-mrhx-c7xc-m3w5 and the @vitest/mocker advisories so npm audit reports zero vulnerabilities. The v3-only APIs were migrated (shared lenient uuidField(), task-colour error messages, GUI redaction codes, flattenError, rebuilt schema-integrity guard), and the 41 tools advertised in tools/list are identical to the zod 3 baseline apart from converter metadata. Full suite passes at 5153 tests (baseline 5141); a few low-priority test and comment tidy-ups were left open.

### Metrics

| Metric | Result |
|---|---|
| Work packages | 7/7 COMPLETE, 0 missing stages |
| Tests (baseline, zod 3) | 198 files, 5141 passed, 0 failed |
| Tests (final, zod 4) | 198 files, 5153 passed (+12), 0 failed |
| Build / tsc --noEmit | Clean |
| npm audit | 0 vulnerabilities (was: zod and @vitest/mocker advisories) |
| tools/list | 41/41 tools identical in names, property keys, required, enum, description, type |
| Security audits | 4 run (WP-002, 003, 005, 006), 0 issues |
| Code reviews | 0 blocking issues across all WPs |
| GUI smoke test (port 3460) | Invalid colour 400 with colour list; invalid settings PUT 400 naming field path, no value echoed; invalid task id 400 |

No failed final metrics. Intermediate QA runs of WP-003 to WP-006 showed 9 schema-integrity failures (zodToJsonSchema incompatible with zod 4); these were an expected hand-off to WP-007 and are resolved.

### Strategic Recommendations

- **Own security guarantees in the codebase, not in library wording.** VALUE_ECHOING_ISSUE_CODES was re-keyed to invalid_value and invalid_union rather than dropped, so the never-echo-received-value guarantee does not depend on zod message text (Reviewer gold nugget, WP-005).
- **Judge upgrades by diff against a pre-change snapshot.** Capturing tools/list, typecheck, test and audit baselines before touching node_modules (WP-001) turned silent behaviour changes into a measurable comparison.
- **Assert what clients receive.** The schema-integrity guard now uses a real McpServer, InMemoryTransport and Client.listTools(), making it independent of whichever converter the SDK uses.
- **Centralise strictness decisions.** uuidField() returns z.guid() in one place, preserving v3 leniency so a security patch does not become a data-compatibility change.
- **Silent v4 changes need dedicated tests.** errorMap is ignored by zod 4 without any error; message assertions for both colour schemas now guard it.
- **Pin explicitly when tooling jumps majors.** npm audit fix did not move vitest and vitest@latest jumps to 5; the explicit ^4.1.12 floor is the durable choice.

### Code Insights

**Developer**
- WP-001: tests/ carries more than 1400 tsc diagnostics (vitest MockInstance typing) because tests are excluded from the main tsconfig.
- WP-002: the WP's npm audit fix instruction was ineffective for vitest; an explicit install was required.
- WP-003: remaining failures at that point were zod 4 migration items outside UUID scope; uuidField valid for both storage and input.
- WP-004: object-valued .default() audit found no affected site (config-store retry full literal, providers record, temporary-codes array).
- WP-006: typecheck.v3.txt was not found on disk at the time, so a fresh filtered scratch tsc was used; pre-existing unused symbols (join in api-repos.ts, ModelRegistrySchema in api-models.ts).
- WP-007: v4 advertises a regex pattern beside format:uuid on guid fields and oneOf instead of anyOf for ledger_update_acceptance_criteria; semantically equivalent.

**QA**
- WP-003: uuidField tests lack .nullable() and z.record(z.string(), uuidField()) cases.
- WP-005: no tests for plain z.union() mismatch or missing discriminator (also invalid_union).
- WP-006: no unit test exercises GUI validationError paths (z.flattenError(...).fieldErrors); gui/ is outside tsc.
- WP-007: GUI smoke test not independently re-run by QA.
- WP-001: dump-tools-list.ts uses absolute dist/esm SDK paths because it lives outside the repo.

**Security Auditor**
- No verdict-affecting findings in any audit. WP-005 noted unrecognized_keys echoes key names (same as v3, not a regression).

**Reviewer**
- WP-006: seven repeated flattenError call sites could share a helper.
- WP-007: applied a comment-only fix to the schema-integrity header.

**Documentation**
- WP-002: workspace-root package.json and personas tech-stack.md still list vitest ^4.0.18.
- WP-004 / WP-003 / WP-005: stale ZodEffects and file-tree wording corrected across manifests; common.ts header cites a heading name that differs from the actual constraints-code-style.md heading.

**Release Engineer**
- Version stays v2.14.0 WIP; no migration guide needed since the tools/list contract is unchanged.

### Deferred & Follow-Up Items

| Type | Source | Agent | Description | Priority |
|---|---|---|---|---|
| Deferred | WP-007 | Developer, Release Engineer | Reword the comment at src/schema/common.ts:112 so the exit-gate grep for z.string().uuid() returns zero hits | Low |
| Deferred | WP-007 | Developer, QA, Release Engineer | Add a non-null assertion in tests/schema/task.test.ts to clear the TS2532 under the strict scratch typecheck | Low |
| Deferred | WP-003 | QA, Reviewer | Add uuidField().nullable() and z.record(z.string(), uuidField()) tests | Low |
| Deferred | WP-006 | QA | Add a handler test asserting the 400 details shape for z.flattenError paths in gui/api-error-codes.ts and gui/api-repos.ts | Medium |
| Deferred | WP-005 | QA | Cover plain z.union() mismatch and missing discriminator in tests/gui/errors.test.ts | Low |
| Deferred | WP-006 | Reviewer | Extract a shared helper for the seven flattenError sites | Low |
| Deferred | WP-002 | Documentation | Align workspace-root package.json and personas tech-stack.md vitest floor (^4.0.18) | Low |
| Deferred | WP-004 | Documentation | Align the common.ts header's cited heading name with the actual constraints-code-style.md heading | Low |
| Out-of-scope | WP-004 | Planner (rejected approach) | Migrating .strict(), .passthrough(), .strip(), .superRefine() to v4 forms (41 cosmetic edits) | Low |
| Out-of-scope | WP-006 | Planner (rejected approach) | Making gui/ and tests/ part of the permanent tsc type check (large unknown diagnostic baseline, about 1400 test diagnostics) | Medium |
| Out-of-scope | WP-002 | Planner | vitest 5 migration | Low |
| Out-of-scope | WP-007 | Release Engineer | Release tagging and publishing of v2.14.0 left to the user | n/a |
| Cleanup | Human Actions | Planner | User deletes ~/zod-v4-upgrade-baseline/ after the run | n/a |

### Next Steps

1. Tag and publish v2.14.0 when ready (user action); delete ~/zod-v4-upgrade-baseline/.
2. Seed a small follow-up plan from the low-priority items above, prioritising GUI validationError handler tests, since gui/ is not type-checked.
3. Consider a separate project to bring tests/ and gui/ under a permanent type check.
4. Plan the vitest 5 migration as its own project when needed.
