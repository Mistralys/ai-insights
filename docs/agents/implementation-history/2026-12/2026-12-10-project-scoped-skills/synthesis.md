# Synthesis: Project Scoped Skills

**Plan:** `2026-12-10-project-scoped-skills` | **Work packages:** 20 of 20 COMPLETE | **Pipeline health:** all stages passed on every WP, no rework cycles.

### Outcome Summary

Every skill now declares a publish scope, local or global. Local skills are published as tracked generated output into `.github/skills/` and `.claude/skills/`, and `insights-pr-review` is the single global skill. The `sync-personas` command became a combined personas-and-skills publish action with a remembered checkbox part selector, backed by a new public `runCheckboxPrompt` in cli-menu 1.2.0, and `clean-agents` moved onto the same prompt. The `release-check` skill and the two changelog prompts were adopted into the skills build, and CI now checks skill freshness. The cli-menu release, the constraint bump and the real-terminal walk-through remain user actions.

### Metrics

| Area | Result |
|---|---|
| Work packages | 20 of 20 COMPLETE, 0 rework |
| Security audits | 6 (WP-008, 009, 011, 012, 014, 015): 0 findings above Low, all PASS |
| cli-menu | typecheck clean, 270 of 270 tests pass (255 before WP-002) |
| ai-insights root suite (final gate) | 717 pass, 7 fail; all 7 are in `backfill-duration.test.js` |
| Baseline comparison | The same 7 failures occur on the merge-base worktree (spawn exit 127, missing toolchain), so there are no new failures |
| Skills build | `build-skills.js --check --strict` reports 10 built (5 skills x 2 targets), no warnings |
| Local skill freshness | `publish-skills.js --check` exits 0 |
| Persona name mapping | Byte-identical to the WP-003 baseline after the discovery refactor (45 entries) |
| Test counts per new suite | skill-catalog 11, skill-publish 14, publish-skills 15, publish-parts 40, clean-agents 7, build-skills 8, name-mapping 26 |

No coverage percentage was recorded by any pipeline.

**Failed metrics and blockers:**
- `scripts/tests/backfill-duration.test.js` fails 7 tests with child exit code 127 (command not found). The failures predate this plan and were present in every QA run and in the baseline. WP-019 QA noted that its AC "workspace-root `npm test` passes" is not strictly met in this checkout because of them.
- No security findings above Low.
- No blocking code-review findings.

### Strategic Recommendations

- **Plan-as-data with injected I/O.** `planSkillsRun`, `planPublishRun`, `executePublishPlan` and `runPublishAction` return `{script, args}` entries and take injected `runScript`, `prompt` and `log`. `cli.js` cannot be imported, so this is how rules stay unit-testable without subprocesses. One build-then-publish sequence serves `publish-skills`, `build-maintain` and the publish action, so there is nothing to drift.
- **Shared root-injectable planner (`skill-publish.js`).** Real publish, `--dry-run` and `--check` run one code path. A `PUBLISH_SKILLS_ROOT`/`HOME`/`COPILOT_HOME` override lets subprocess tests exercise writes on a temporary tree without touching the real home directories. The pattern is reusable for other publish and sync CLIs.
- **Destructive-command prompt design.** `clean-agents` pre-checks nothing, remembers nothing, does nothing in a non-TTY without `--force`, and keeps the `[y/N]` confirmation. Use this as the template for other destructive CLI actions.
- **Fail loud on scope resolution.** `getSkillTargetDirs` throws on an unknown scope or on local without a repo root, instead of producing relative paths.
- **Ownership proof via generated marker.** Orphan cleanup deletes only marker-bearing, local-root directories. Global directories are only ever warned about (shadowing), never deleted.
- **Non-TTY safety rule.** Outside a terminal, `--parts` is mandatory. An agent that omits it gets a readable error, not a publish of everything, and no hidden stored selection decides the result.
- **Baseline-in-worktree gate.** Recording the exit-gate baseline in a temporary worktree on the merge-base, rather than the changed tree, separated pre-existing failures cleanly.

### Code Insights

**Developer**
- `resolvePublishSelection` returns an extra `emptyConfirm` flag so an empty confirm and a cancel get distinct messages (WP-012).
- `parsePartsArg` treats a following `--` token as a missing value. `savePublishSelection` replaces an unparsable state file instead of failing (WP-011).
- `cmdSyncPersonas` hardcodes `path.join(WORKSPACE_ROOT, 'skills')`. A `SKILLS_DIR` constant beside `PERSONAS_DIR` would be consistent (WP-014).
- `askCleanInput` (readline) is the last hand-rolled prompt helper in `cli.js`. A shared confirm prompt in cli-menu would remove it (WP-015).
- `insights-changelog.md` drops the "consolidate interim versions" instruction in favour of deferring to Changelog Rule 9 (WP-018).
- The Claude-side `scope` key and the changelog prompts' stale `Changelog Curator v1.5.0` agent name were removed in the conversion (WP-018).

**QA**
- Untested edge paths: unmapped keys and empty-state reducer inputs in `checkbox-prompt` (WP-002), a malformed `name-mapping.json` note and an empty `scope:` value (WP-005), `--scope` followed by a flag in `parseSkillsRunArgs` (WP-012).
- The interactive `runCheckboxPrompt` branch of `cmdCleanAgents` and the no-`dist/` dry-run of `sync-personas` have only source-text or manual proxies (WP-014, WP-015).
- No test guards against reintroducing a skill-copy path into `sync-personas.js` (WP-010).
- `npm test` regenerates the tracked `docs/references/agents-overview.md` (Generated date) as a side effect (WP-004).

**Reviewer**
- Entries with an invalid scope are still returned in `catalog.skills` next to the error, so consumers must stop on `catalog.errors` before partitioning by scope (WP-005).
- `publish-skills.js` is top-level script code with several `process.exit` branches. A `main()` returning an exit code would ease unit testing (WP-009).
- `parseSkillsRunArgs` and `personaArgs` are two hand-rolled flag parsers with slightly different edge behaviour (WP-012).
- `findShadowedSkills` requires `homeDirs`, while `planSkillsDeployments` defaults it to the real global dirs (WP-008).
- `generateNameMapping()` still recomputes meta paths instead of using the `path` field of `listPersonaMetaFiles()` (WP-004).

**Security Auditor**
- `savePublishSelection` writes `.cli-state.json` without a symlink check. Low, local actor only, no secrets (project-level comment, WP-014).
- `--target` and `--custom-path` are forwarded unvalidated to `sync-personas.js` through an argv array with no shell, so path validation rests on that script as before.

**Release Engineer**
- Version decisions: cli-menu 1.2.0 (minor, new public API); ai-insights stays on the open WIP v2.18.0 over released 2.17.0.
- `development.md` documents the CI skills freshness check, which `ci.yml` now runs (landed in WP-020).

### Deferred & Follow-Up Items

**User actions (out-of-scope for the run, by plan design)**
- **Out-of-scope** | WP-001, WP-002 | Release Engineer, Developer | Release and tag cli-menu v1.2.0, raise the `@mistralys/cli-menu` constraint in ai-insights, then revert the untracked `node_modules` symlink to the sibling checkout (Human Actions 4-5). CI's Root Scripts Tests job fails on `cli.js` subprocess tests until then.
- **Out-of-scope** | WP-015 | QA, Reviewer, Release Engineer | Manual real-terminal check of the interactive `clean-agents` and publish checkbox prompts (Human Action 6). An agent shell is never a TTY.
- **Out-of-scope** | WP-019, WP-020 | Developer, QA, Release Engineer | Remove the stale `~/.claude/skills/insights-audit-persona` (and any home copy of the local skills) on the developer machine. It triggers a shadowing warning. The WP-009 manual check and the WP-020 baseline run also deployed global skills to the real home directories.

**Deferred**
- **Deferred** | WP-002 Documentation | `cli-menu/AGENTS.md` still states Node.js >= 18 and version 0.1.0 while `package.json` is 1.2.0 with engines >= 22. Medium.
- **Deferred** | WP-006 Documentation | `api-surface.md` lists only the agent dir helpers of `publish-locations.js`. Add the local skill helpers. Low.
- **Deferred** | WP-009 Documentation | `docs/references/menu-guide.md` publish-skills wording was flagged as stale, pending CLI passthrough. WP-013 later reported the menu-guide rows current, so re-verify. Medium.
- **Deferred** | WP-016 Documentation | `skills/README.md` "Available Skills" was flagged as listing two of five skills. WP-019 added all five with a Scope column, so this item is likely resolved. Low.
- **Deferred** | WP-010 QA, Reviewer | Add a regression test asserting `sync-personas.js --dry-run --target claude-code` has no skill-copy section. Low.
- **Deferred** | WP-014 QA | Automated test for the no-built-`dist/` dry-run of the publish action. Low.
- **Deferred** | WP-005, WP-002 QA | Tests for malformed `name-mapping.json`, empty `scope:`, unmapped keys and empty-state reducer inputs. Low.
- **Deferred** | WP-009, WP-012 Reviewer | Extract `main()` from `publish-skills.js`, fix the `warnShadowed` JSDoc type, and unify the two flag-value parsers. Low.
- **Deferred** | WP-014 Security Auditor | `lstat`-reject a symlinked `.cli-state.json`. Low, optional.
- **Deferred** | WP-015 Developer | Shared confirm prompt in cli-menu to replace `askCleanInput`. Low.
- **Deferred** | WP-004, WP-014 Reviewer | Use the `path` field of `listPersonaMetaFiles()` in `generateNameMapping()`, and add a `SKILLS_DIR` constant in `cli.js`. Low.
- **Deferred** | WP-006, WP-010, WP-019, WP-020 | Developer, QA | Investigate the 7 `backfill-duration.test.js` failures (exit 127, probably the mcp-server toolchain not installed), or make that suite skip when the command is unavailable. Medium: it keeps the root suite red in this checkout.
- **Deferred** | WP-004 QA | `npm test` dirties the tracked `docs/references/agents-overview.md` through its Generated date. Low.
- **Deferred** | WP-020 Developer, QA, Reviewer | Reword the exit-gate search AC: the `scope: project` and `changelog.prompt` searches are literally unsatisfiable because of a negative test, an unrelated knowledge-scope test and changelog provenance lines. Scope such searches to non-test, non-provenance files in future plans.

### Next Steps

1. The user performs the cli-menu 1.2.0 release, tags it and raises the constraint in `package.json`. After that, undo the local symlink and confirm CI's Root Scripts Tests job turns green.
2. The user runs the real-terminal walk-through of the publish and `clean-agents` checkbox prompts (Human Action 6) before the ai-insights v2.18.0 release.
3. The user removes the stale home-directory skill copies, then runs `/release-check` before tagging.
4. The Planner should consider a small hygiene plan covering the deferred test-coverage items, the `backfill-duration` environment failures, the `cli-menu/AGENTS.md` staleness and the parser and `main()` refactors listed above.
5. Future plans that publish into home directories need a sandboxed `HOME` or `--dry-run` for baseline runs.
