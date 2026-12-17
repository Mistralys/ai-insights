# Skills Source Directory

This directory contains the source files for workspace skills — reusable AI agent workflows
that can be invoked from within VS Code (via Copilot) or Claude Code.

Skills are built using the `@mistralys/persona-builder` infrastructure with a custom
`TargetRegistry`. The build step produces output in `dist/vscode-skills/` and
`dist/claude-skills/`, which the publish step deploys by each skill's scope: into this
repository's `.github/skills/` and `.claude/skills/` (local), or to `~/.copilot/skills/` and
`~/.claude/skills/` (global). See [Scope](#scope).

---

## Directory Layout

```
skills/
├── meta/
│   ├── _shared.yaml          # Shared defaults (default_version)
│   └── {slug}.yaml           # Per-skill metadata (name, description, agent, context, …)
└── src/
    └── {slug}.md             # Skill content — instructions passed to the target agent
```

Each skill is defined by a YAML metadata file in `meta/` paired with a Markdown content
file in `src/` that share the same slug (stem).

---

## Scope

Every skill declares a `scope` in its `meta/{slug}.yaml` (declare it explicitly):

| Scope | VS Code / Copilot destination | Claude Code destination |
|-------|-------------------------------|-------------------------|
| `local` (default) | `.github/skills/{slug}/SKILL.md` in this repository | `.claude/skills/{slug}/SKILL.md` in this repository |
| `global` | `~/.copilot/skills/{slug}/SKILL.md` | `~/.claude/skills/{slug}/SKILL.md` |

- **Tracked local output.** The local destinations are committed to the repository, so a fresh clone (and GitHub-hosted Copilot sessions) has the local skills without any setup. Commit the regenerated output together with the source change. `node scripts/publish-skills.js --check` and CI verify it is current.
- **Edit `skills/`, never the published copies.** Every published file carries a generated marker after its frontmatter pointing at its source; a hand edit is overwritten by the next publish.
- **Orphan cleanup.** A publish removes local directories that carry the marker but whose slug is no longer a local skill (for example after a scope change). Directories without the marker are never touched, and global directories are never cleaned.
- **Shadowing warning.** A publish warns when a local skill slug also exists in a home skill directory, because the two copies then shadow or duplicate each other.
- **Delegation pattern (VS Code).** A skill with an `agent` field delegates to that persona. Claude Code does this natively through `context: fork` and `agent:` frontmatter; the VS Code build carries neither, so the source wraps an instruction in `{{#if target_vscode_skill}}` telling the model to delegate the task to the named agent as a sub-agent (see `src/insights-changelog.md`).

---

## Building Skills

Skills are compiled with `scripts/build-skills.js`. The script reads source files from
`skills/meta/` and `skills/src/` and writes compiled output to `dist/vscode-skills/` and
`dist/claude-skills/`.

```
dist/
├── vscode-skills/
│   └── {slug}.md     # VS Code skill — name + description (+ optional argument-hint) frontmatter
└── claude-skills/
    └── {slug}.md     # Claude Code skill — name + description + context + agent frontmatter
```

Both output directories are gitignored. Run the build any time you add or modify a skill.

Before building, the skill catalog (`skills/meta/*.yaml`) is validated. A catalog error exits 1
without touching `dist/`; agent-reference warnings fail the build only under `--strict`; notes
(for example, the skipped agent check when `personas/name-mapping.json` is absent) are printed
as `[build-skills]` lines and never fail the build. Every built skill carries a generated marker
comment directly after its frontmatter, pointing back to the source file. Edit the source, not
the built file.

### Command Reference

| Command | Effect |
|---------|--------|
| `node scripts/build-skills.js` | Full build — writes output to `dist/vscode-skills/` and `dist/claude-skills/`. Clears stale `.md` files from those directories first. |
| `node scripts/build-skills.js --check` | Read-only verification — builds in memory and reports the count but writes nothing. Exits 0 if all skills compile without errors. |
| `node scripts/build-skills.js --dry-run` | Alias for `--check` — identical behaviour. |
| `node scripts/build-skills.js --strict` | Treats catalog warnings (such as unresolved agent references) as errors — exits 1 before building. |

### Publishing Skills

Built skill files in `dist/` are deployed with `scripts/publish-skills.js`. Each skill's destination follows the `scope` declared in its `meta/{slug}.yaml`: `local` skills go to `.github/skills/` and `.claude/skills/` in this repository (tracked, generated output); `global` skills go to `~/.copilot/skills/` and `~/.claude/skills/`.

| Command | Effect |
|---------|--------|
| `node scripts/publish-skills.js` | Deploy every skill by its scope (same as `--scope all`). Also removes local orphans (generated directories whose slug is no longer a local skill) and warns when a local slug also exists in a home skill directory. |
| `node scripts/publish-skills.js --scope local\|global\|all` | Deploy only the chosen scope. Any other value exits 1. A scope holding no skills logs `No <scope> skills to publish.` and exits 0. |
| `node scripts/publish-skills.js --dry-run` | Log each planned deployment (scope and destination), orphan and warning without writing any files. Exits 0, also when `dist/` holds no built files. |
| `node scripts/publish-skills.js --check` | Read-only check of the local scope: exits 0 when the tracked output matches a fresh build, otherwise exits 1 listing each stale, missing or orphaned file. Needs `dist/` from `build-skills.js`; combines only with `--scope local`. |
| `node scripts/cli.js publish-skills` | Full pipeline: build then publish. |
| `node scripts/cli.js sync-personas` (menu action `p`) | Combined publish action: a checkbox selector offers Personas, Skills - Global and Skills - Local; the selection is remembered. `--parts personas,skills-global,skills-local` (or `all`) skips the prompt and is required outside a terminal. |
| `node scripts/cli.js publish-skills [--scope local\|global\|all] [--check] [--dry-run] [--strict]` | Full pipeline: build then publish. The wrapper parses these flags itself, so `--dry-run` builds in check mode and previews the deployment, and `--check` builds for real and verifies the published local output. |

Catalog errors (for example an invalid `scope` value) stop the publish with exit 1 before anything is written; agent-reference warnings do not.

---

## Adding a New Skill

1. Create `meta/{slug}.yaml` with the required fields (see [Metadata Fields](#metadata-fields) below), including an explicit `scope`.
2. Create `src/{slug}.md` with the skill instructions.
3. Run `node scripts/build-skills.js` to verify the build.
4. Run `node scripts/publish-skills.js` (or `node scripts/cli.js publish-skills`) to deploy.
5. For a local skill, commit the regenerated `.github/skills/` and `.claude/skills/` output with the source.

---

## Metadata Fields

| Field | Required | Description |
|-------|----------|-------------|
| `name` | Yes | Skill identifier. |
| `description` | Yes | When-to-use description shown in IDE skill pickers. |
| `context` | No | Execution context. Use `fork` to run in an isolated subagent session. |
| `agent` | No | Slug of the agent persona to invoke. **See runtime dependency note below.** |
| `scope` | No | Publish scope. `local` (default when omitted) publishes into this repository's `.github/skills/` and `.claude/skills/`; `global` publishes to `~/.copilot/skills/` and `~/.claude/skills/` for use in any repository. Declare it explicitly on every skill. |
| `argument_hint` | No | Argument hint shown in the IDE skill picker; emitted as `argument-hint` in the built frontmatter. |
| `changelog` | No | Version history (block scalar). Version and last-updated are derived from the first entry. |

### ⚠️ Runtime Dependency: the `agent` field

When a skill YAML file includes an `agent` field, the skill delegates to that named persona
at runtime. **The persona must be deployed to the IDE before the skill can execute.**

For example, `insights-audit-persona.yaml` specifies `agent: persona-curator`. This means
the Persona Curator persona must be present as a deployed agent file:

- **VS Code:** `persona-curator.agent.md` must exist in the VS Code agents directory.
- **Claude Code:** `persona-curator.md` must exist in `~/.claude/agents/`.

To deploy personas, run:

```bash
node scripts/cli.js sync-personas --parts personas
```

or equivalently:

```bash
node scripts/sync-personas.js
```

If the named persona is not deployed, the skill will fail silently (the IDE will not find
the agent to delegate to). Always deploy personas before testing agent-delegating skills.

---

## Available Skills

| Skill | Scope | File | Description |
|-------|-------|------|-------------|
| `insights-audit-persona` | local | `src/insights-audit-persona.md` | Launches the Persona Curator in Audit mode to evaluate a persona against the Persona Design Guide. Requires `persona-curator` to be deployed. |
| `insights-pr-review` | global | `src/insights-pr-review.md` | Takes a PR URL or number, fetches its unresolved Copilot review threads with `scripts/fetch-pr-review-comments.js`, assesses each and fixes the valid ones in the local checkout. Runs in the main session (no `agent`/`context`); needs an authenticated `gh`. Finds the script via the current directory or the global `ai-insights` command. |
| `insights-changelog` | local | `src/insights-changelog.md` | Generates changelog entries since the last tag, module changelogs first, by delegating to the Changelog Curator (`agent: changelog-curator`, `context: fork` on Claude Code). Requires `changelog-curator` to be deployed. |
| `insights-changelog-archive` | local | `src/insights-changelog-archive.md` | Archives older changelog versions by delegating to the Changelog Curator. Requires `changelog-curator` to be deployed. |
| `release-check` | local | `src/release-check.md` | Branch-aware readiness check: on `main` a release check (CI gates, generated-output freshness, finalized changelogs, tag gap, release automation input); on any other branch a pre-merge check (CI gates, merge conflicts against `main`, branch changelog entry, generated-file policy, documentation updates). Reports only; never tags. |
