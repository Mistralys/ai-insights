---
name: insights-changelog
description: "Generate changelog entries for all changes since the last Git tag, module changelogs first and then the root changelog, by delegating to the Changelog Curator. Use when: preparing a release, writing changelog entries, finalizing the WIP changelog entry, summarizing changes since the last tag."
---
<!-- Generated from skills/src/insights-changelog.md by scripts/build-skills.js. Edit the source, then run: node scripts/cli.js publish-skills -->

# Changelog Entries

Delegate this task to the **Changelog Curator** agent as a sub-agent, passing the request below along. If you already are the Changelog Curator, carry it out directly.

Generate changelog entries for all changes since the last git tag. Update each module changelog (`mcp-server/changelog.md`, `orchestrator/changelog.md`, `personas/changelog.md`) first, then add a new version entry in the root `changelog.md` summarizing the module changes. Follow the house style and the changelog convention documented in AGENTS.md.

## Version Tag Baseline

The project uses **unscoped version tags** (e.g. `1.13.0`) for its releases. Determine the last tagged version by running `git tag --sort=-v:refname | head -1`, then review the commit history from that tag to HEAD (`git log <tag>..HEAD --oneline`) to collect all changes. Focus on user- and developer-visible changes; omit CI-only, formatting-only, or trivial commits.

## WIP Changelog Handling

Follow the Changelog Curator's WIP handling (Changelog Rule 9, shared in `personas/shared/partials/wip-changelog-version.md`): a changelog carries at most one `**WIP; UNRELEASED**` entry, and its version is never replaced by consolidating headings. Do not merge or renumber interim version headings by hand. Instead, for each module changelog, Generate the WIP entry so it is up to date with the changes since the last tag, then Rewrite it to finalize it for release. Finalize the module changelogs before the root changelog.

## Submodule Version Baseline

Each root changelog entry lists the submodule versions released alongside it (e.g. `> mcp v2.0.0 · orchestrator v1.0.0 · personas v3.22.0`). A submodule that is not listed had no changes in that release. Use the submodule versions from the **last tagged root release** as the baseline for each module; the Curator's WIP handling decides each module's next version. If a module has zero commits since its baseline, skip its changelog update and omit it from the root blockquote.

## SemVer Bump Rules

- **Patch:** Bug fixes, doc improvements, test additions only.
- **Minor:** New features, new tools, new CLI commands, behavioral changes.
- **Major:** Breaking changes to public API, data format, or tool signatures.

The root version bump is determined by the most significant change across all modules.

## House Style Reminders

- **Heading format:** `## vX.Y.Z - Short Descriptive Title` (derive a concise title from the dominant theme).
- **Bullet format:** Flat list with category prefixes (e.g. `MCP:`, `Orchestrator:`, `GUI:`, `Scripts:`, `Personas:`). No `### Added/Changed/Fixed` sub-headers.
- **Line length:** ≤ 100 characters per line.
- **Root bullets summarize** — one outcome-oriented line per module-level group. Implementation detail stays in the module changelog.
- **Personas changelog is summary-only** — each persona has an integrated changelog, so `personas/changelog.md` should contain only the most relevant highlights per release, not a per-persona itemization.
- The topmost root entry is machine-parsed by `scripts/extract-changelog-entry.js` for CI/GitHub releases — keep the heading format exact.
