---
name: release-check
description: "Branch-aware readiness check for the ai-insights workspace. On main it is a release check, run before creating a release: version sync, workflow manifest, persona lock file, persona and skills freshness, MCP server, orchestrator and workspace-root tests, ruff, dependency advisories, finalized changelogs, tag gap, release automation input and Git state. On any other branch it is a pre-merge check: the same quality gates plus merge conflicts against main, the branch changelog entry, generated-file policy and documentation updates. Use when: preparing a release, verifying release readiness, checking whether a feature branch is ready to merge."
---
<!-- Generated from skills/src/release-check.md by scripts/build-skills.js. Edit the source, then run: node scripts/cli.js publish-skills -->

# Release Check

Validates readiness for the current stage of the release flow. The stage follows from the branch:

- **On `main`:** a **release check**. Everything CI verifies, plus the state the tag needs. Run it before creating a release.
- **On any other branch:** a **pre-merge check**. The same quality gates, plus merge-readiness for `main`. Nothing here asks for a version to be finalized or a tag to be created.

This skill never changes the repository: it reports. Do not stage, commit, tag, push, revert or stash to fix a failure. Name the file and the fix instead and leave the git write to the user (or the Git Committer). The checks below run commands that write only ignored build output, with two exceptions called out in place: a persona build (step R2) and `git fetch` (step 0).

## Procedure

Run the steps in order and report each result before the next. Do not stop at the first failure: run every step, then give the verdict (see [Report](#report)).

### 0. Determine the mode

```bash
git branch --show-current
git fetch origin
```

| Output | Mode | Steps to run |
|--------|------|--------------|
| `main` | **Release** | Shared checks S1–S9, then release checks R1–R6 |
| any other name | **Pre-merge** | Shared checks S1–S9, then pre-merge checks M1–M6 |
| empty (detached HEAD) | none | Stop. Ask which branch is meant. |

State the detected mode and branch name in the first line of the report. Run every command from the workspace root unless a step says otherwise.

---

## Shared checks (both modes)

### S1. Version sync

```bash
node scripts/check-version-sync.js
```

Confirms each module's changelog version matches its package manifest. Must exit 0. A changelog whose topmost entry is marked `**WIP; UNRELEASED**` is skipped with a note, so on `main` a pass does not prove the root version; R3 requires the marker to be gone and this check then covers every module.

---

### S2. Workflow manifest validation

```bash
node scripts/validate-workflow-manifest.js
```

Validates `shared/workflow-manifest.json` structure and cross-references (roles, pipelines, status enums). Must exit 0.

---

### S3. Personas lock file

**S3a. No local file path in the lock file**

```bash
grep '"resolved"' personas/package-lock.json | grep '"file:'
```

Must return **no output**. A `resolved` entry pointing at a local `file:` path (for example `file:../../ai-persona-builder/...`) means the lock file was generated against a local tarball instead of the npm registry. CI then fails with `ENOENT`, because that path does not exist on the runner.

**Fix if it fails:** `cd personas && rm -rf node_modules package-lock.json && npm install`, then re-run the grep. The regenerated lock file must be committed.

**S3b. Lock file and manifest agree**

```bash
cd personas && npm ci
```

Fails when `package-lock.json` is out of sync with `package.json`. Common cause: upgrading `@mistralys/persona-builder` without re-running `npm install`. **Fix:** `cd personas && npm install`, confirm `npm ci` passes, commit the lock file.

---

### S4. Persona build validation

```bash
node scripts/build-personas.js --check
```

Renders every persona in memory and fails on error-severity validation results. This is the same check the pre-commit hook and CI run. It does **not** compare against the files on disk, so it cannot detect stale generated output; that is a release-only check (R2). Must exit 0.

---

### S5. Skills build and freshness

```bash
node scripts/build-skills.js --strict
node scripts/publish-skills.js --check
```

The first command validates the skill catalog (agent references fail under `--strict`); the second verifies that the tracked output in `.github/skills/` and `.claude/skills/` matches a fresh build. Both must exit 0. **Fix:** `node scripts/publish-skills.js --scope local`, then commit the regenerated output together with the skill source change. Never edit the published copies.

---

### S6. MCP server tests

```bash
cd mcp-server && npm ci && npm test
```

Every test file and test must pass. The `pretest` hook needs the personas install from S3b. Investigate any regression before proceeding.

---

### S7. Orchestrator tests and lint

```bash
cd orchestrator && pytest
cd orchestrator && ruff check src/ tests/
```

Tests: failures are not acceptable, skips are. Ruff must report `All checks passed!`. CI lints `src/` **and** `tests/`, so do the same.

---

### S8. Workspace-root tests

```bash
npm ci && npm test
```

Must exit 0.

---

### S9. Dependency advisories

```bash
npm audit --omit=dev --audit-level=high
cd mcp-server && npm audit --omit=dev --audit-level=high
cd personas && npm audit --omit=dev --audit-level=high
```

Must exit 0 in each directory. Findings below `high` are reported, not failed. When the registry cannot be reached, report the check as **not run**, never as passed.

---

## Release checks (on `main`)

### R1. Branch state

```bash
git rev-list --left-right --count origin/main...HEAD
```

Must print `0	0`: `main` neither behind nor ahead of `origin/main`. Behind means the release would miss upstream work. Ahead means unpushed commits that the tag would carry but the remote does not have yet.

---

### R2. Generated output is current

```bash
node scripts/build-personas.js
node scripts/build-personas.js --check
node scripts/publish-skills.js --check
git status --short
```

A real build, then a status check: after the build the working tree must be clean. Any file the build modified is generated output that was not committed, so the release would ship it stale. This is the one step that writes tracked files, which is why it runs on `main` only. Report the files; the commit is the user's. A file whose diff is only a generated date is not worth committing, so report it separately as date-only noise.

---

### R3. Changelogs are finalized

```bash
grep -m1 '^## v' changelog.md mcp-server/changelog.md orchestrator/changelog.md personas/changelog.md
```

The topmost version heading of each changelog must **not** carry the `**WIP; UNRELEASED**` marker. If one does, have the Changelog Curator finalize that entry first (Changelog Rule 9). A module changelog with a marker blocks the release too, because the root entry would reference an unreleased module version.

Then compare the root entry's blockquote line (`> mcp v… · orchestrator v… · personas v…`) with the module changelogs' topmost versions. Each version named must equal that module's topmost version; a module the line omits must have had no changes in this release.

---

### R4. Tag gap

```bash
git tag --sort=-v:refname | head -3
```

Tags carry **no** `v` prefix (for example `2.17.0`). The root changelog's topmost version must be **ahead** of the latest tag, and no tag may exist for it yet. If they match, there is nothing new to release. If the changelog version is behind or equals the tag, the changelog or the bump is wrong.

---

### R5. Release automation input

```bash
node scripts/extract-changelog-entry.js
```

The tag push triggers a workflow that reads the topmost root entry through this script, so run it the same way. It must exit 0 and print JSON whose `version` equals the changelog's topmost version (printed with a leading `v`, for example `v2.18.0`, while the tag has none), with a real title and a non-empty body. A title of `**WIP; UNRELEASED**` means the entry was never finalized.

---

### R6. Git working tree

```bash
git status --short
```

Must be **clean** (this includes untracked files that are not ignored). A dirty tree after S1–S9 and R2 means a lock file, persona output or skill output needs committing before the tag.

---

## Pre-merge checks (on a feature branch)

### M1. Merge-readiness against `main`

```bash
git rev-list --left-right --count origin/main...HEAD
git merge-tree --write-tree origin/main HEAD
```

The first command prints `<behind> <ahead>`. `<behind>` above zero means `main` moved on; report how far, and that upstream should be integrated before the merge. The second command is a dry-run merge that touches neither the working tree nor any ref: exit 0 means it merges cleanly, exit 1 lists the conflicting files. Any conflict fails the check. Also report when `<ahead>` is zero (nothing to merge).

---

### M2. Changelog entry for the branch

```bash
git diff --name-only origin/main...HEAD
git describe --tags --abbrev=0
grep -c 'WIP; UNRELEASED' changelog.md mcp-server/changelog.md orchestrator/changelog.md personas/changelog.md
```

- The branch changes shipped behaviour (anything beyond documentation-only files) → the root changelog and each affected module changelog must carry an entry for it in the topmost version.
- Each changelog has **at most one** `**WIP; UNRELEASED**` heading (Changelog Rule 9), and it is the topmost one.
- That topmost version is **ahead** of the latest tag.
- The root entry's module blockquote line names the module versions of the changed modules.

A WIP marker is expected here and is **not** a failure; it is finalized during release preparation, not on the branch.

---

### M3. Generated files follow the branch policy

```bash
git diff --name-only origin/main...HEAD
```

Classify every changed file that is generated against [generated-artefacts.md](docs/agents/project-manifest/generated-artefacts.md#tracked-generated-artefacts):

- Generated file changed **with** a change to its source in the same branch → correct; it must be present and current (S5 verifies the skills output).
- Generated file changed **without** a source change on the branch → generator drift. Report it for removal from the branch: the policy keeps drift out of feature-branch commits.
- Source changed but its generated file is absent from the diff → report it as missing (runtime-coupled artefacts especially).
- A generated file whose diff is only a date → report it as noise.

Do not require a fresh persona build here; R2 does that on `main`.

---

### M4. Documentation and manifests

Map the changed paths from M3 against the *Manifest Maintenance Rules* in `AGENTS.md` (and the module `AGENTS.md` files). Each row that applies names documents that must appear in the same diff. Report every applicable row whose document is missing from the diff. For a root script or a build command, also check `docs/agents/project-manifest/root-tooling.md`, `development-commands.md` and the root `README.md`.

---

### M5. Checks for the kind of change

Read [Verification by Change Type](docs/agents/project-manifest/development-commands.md#verification-by-change-type) and run every check listed for each kind of change in the diff that S1–S9 did not already cover (for example `npx tsc --noEmit` in `mcp-server/` and `npm run check:roles`). Report any you could not run.

---

### M6. Branch hygiene

```bash
git status --short
```

Uncommitted changes are not part of the merge. List them and say so; they are not a failure unless they should have been committed. Also report any scratch artefacts in the diff (for example screenshots, `.playwright-cli/`, logs) and the absence of a stray tag for the unreleased version.

---

## Report

Finish with one table covering every step run, then the verdict.

| Step | Result | Detail |
|------|--------|--------|
| S1 Version sync | PASS / FAIL / NOT RUN | one line: the evidence or the failing output |

- **Release mode verdict:** `READY TO TAG` only when every shared and release step passed. Otherwise `NOT READY`, listing each failure with its fix.
- **Pre-merge verdict:** `READY TO MERGE` when every shared and pre-merge step passed. Otherwise `NOT READY`. State that readiness to merge does not mean readiness to release: the release check on `main` still applies after the merge.
- A step that could not run (no network, missing tool) is `NOT RUN` and is named in the verdict, never counted as a pass.

---

## Tagging (user step, release mode only)

When the verdict is `READY TO TAG`, the user creates the release:

```bash
git tag <version>
git push origin <version>
```

`<version>` is the topmost version of the root `changelog.md` (for example `2.18.0`). Tags carry no `v` prefix. The tag push starts the release workflow.
