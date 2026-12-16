/**
 * scripts/lib/skill-publish.js
 *
 * Pure, root-injectable planning, checking, applying, orphan and shadowing
 * functions for skill publishing. `publish-skills.js` and its `--check` mode
 * share this code path, and every function takes its roots as arguments so
 * tests can run against temporary directories instead of the real home
 * directories or the real `.github/skills/` and `.claude/skills/`.
 *
 * Scope rules (the catalog, see `skill-catalog.js`, is the source of truth):
 *   - local-scope skills are published into the repository
 *     (`.github/skills/{slug}/SKILL.md` for the VS Code build,
 *     `.claude/skills/{slug}/SKILL.md` for the Claude Code build);
 *   - global-scope skills are published into the home directories.
 *
 * Ownership: every built skill carries a generated marker on the first line
 * after the frontmatter (`GENERATED_MARKER_PREFIX`). Orphan cleanup only
 * considers local roots and only directories that carry the marker; global
 * directories are shared with other checkouts and with the user, so a
 * stale shadow there is only ever reported (`findShadowedSkills`).
 */

import fs from 'fs';
import path from 'path';
import {
  getSkillTargetDirs,
  getLocalVSCodeSkillsDir,
  getLocalClaudeCodeSkillsDir,
} from '../publish-locations.js';

/** Start of the marker line `build-skills.js` emits after the frontmatter. */
export const GENERATED_MARKER_PREFIX = '<!-- Generated from skills/src/';

const SKILL_FILE = 'SKILL.md';
const IDES = ['vscode', 'claude'];

/**
 * @typedef {{ slug: string, ide: 'vscode'|'claude', scope: 'local'|'global',
 *             destDir: string, destFile: string, content: string }} SkillDeployment
 * @typedef {{ vscode: string, claude: string }} IdeDirs
 */

/**
 * Guards against a slug escaping its parent directory (the stem directory is
 * removed recursively on apply).
 * @param {string} slug
 */
function assertSafeSlug(slug) {
  if (typeof slug !== 'string' || slug === '' || slug === '.' || slug === '..' || slug !== path.basename(slug) || slug.includes('\\')) {
    throw new Error(`unsafe skill slug "${slug}"`);
  }
}

/**
 * Splits off the first line after the closing frontmatter delimiter.
 * @param {string} content
 * @returns {{ hasFrontmatter: boolean, end: number, firstLine: string }}
 *   `end` is the offset directly after the closing delimiter's line break.
 */
function lineAfterFrontmatter(content) {
  const match = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.exec(content);
  if (!match) return { hasFrontmatter: false, end: 0, firstLine: '' };
  const end = match[0].length;
  const rest = content.slice(end);
  const nl = rest.search(/\r?\n/);
  return { hasFrontmatter: true, end, firstLine: nl === -1 ? rest : rest.slice(0, nl) };
}

/**
 * True when the content carries the generated marker on the first line after
 * the frontmatter.
 * @param {string} content
 * @returns {boolean}
 */
function hasGeneratedMarker(content) {
  return lineAfterFrontmatter(content).firstLine.startsWith(GENERATED_MARKER_PREFIX);
}

/**
 * Guarantees the marker on the first line after the frontmatter. The build
 * already emits it; this is the safety net for a build output without it.
 * @param {string} content
 * @param {string} slug
 * @returns {string}
 */
function ensureGeneratedMarker(content, slug) {
  if (hasGeneratedMarker(content)) return content;
  const { hasFrontmatter, end } = lineAfterFrontmatter(content);
  const marker = `${GENERATED_MARKER_PREFIX}${slug}.md by scripts/build-skills.js. Edit the source, then run: node scripts/cli.js publish-skills -->`;
  if (!hasFrontmatter) return `${marker}\n${content}`;
  const head = content.slice(0, end);
  return `${head}${head.endsWith('\n') ? '' : '\n'}${marker}\n${content.slice(end)}`;
}

/**
 * Plans where every built skill goes.
 *
 * @param {object} options
 * @param {{ vscode?: {stem: string, content: string}[], claude?: {stem: string, content: string}[] }} options.builtFiles
 *   built skill files per build target
 * @param {{ skills: { slug: string, scope: string }[] }} options.catalog
 * @param {string} options.repoRoot - root the local scope publishes into
 * @param {'local'|'global'} [options.scopeFilter] - restrict the plan to one scope
 * @param {IdeDirs} [options.homeDirs] - global target directories (default: the user's real ones)
 * @returns {SkillDeployment[]}
 * @throws {Error} "rebuild: no metadata for built skill {stem}" when a built stem has no catalog entry
 */
export function planSkillDeployments({ builtFiles, catalog, repoRoot, scopeFilter, homeDirs }) {
  const bySlug = new Map(catalog.skills.map(skill => [skill.slug, skill]));
  const globalDirs = homeDirs ?? getSkillTargetDirs('global');
  const localDirs = { vscode: getLocalVSCodeSkillsDir(repoRoot), claude: getLocalClaudeCodeSkillsDir(repoRoot) };
  const plan = [];

  for (const ide of IDES) {
    for (const { stem, content } of builtFiles?.[ide] ?? []) {
      const skill = bySlug.get(stem);
      if (!skill) {
        throw new Error(`rebuild: no metadata for built skill ${stem}`);
      }
      assertSafeSlug(stem);
      if (scopeFilter && skill.scope !== scopeFilter) continue;

      const root = skill.scope === 'global' ? globalDirs[ide] : localDirs[ide];
      const destDir = path.join(root, stem);
      plan.push({
        slug: stem,
        ide,
        scope: skill.scope,
        destDir,
        destFile: path.join(destDir, SKILL_FILE),
        content: ensureGeneratedMarker(content, stem),
      });
    }
  }
  return plan;
}

/**
 * Lists the skill directories directly under a root (empty when it is missing).
 * @param {string} root
 * @returns {string[]} directory names
 */
function listSkillDirs(root) {
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
}

/**
 * Finds marker-bearing skill directories under the two local roots whose slug
 * is no longer a local-scope skill (removed, renamed, or moved to global).
 * A directory without the marker is never returned.
 *
 * @param {{ skills: { slug: string, scope: string }[] }} catalog
 * @param {string} repoRoot
 * @returns {{ slug: string, ide: 'vscode'|'claude', dir: string }[]}
 */
export function findLocalOrphans(catalog, repoRoot) {
  const localSlugs = new Set(catalog.skills.filter(s => s.scope === 'local').map(s => s.slug));
  const roots = { vscode: getLocalVSCodeSkillsDir(repoRoot), claude: getLocalClaudeCodeSkillsDir(repoRoot) };
  const orphans = [];

  for (const ide of IDES) {
    for (const slug of listSkillDirs(roots[ide])) {
      if (localSlugs.has(slug)) continue;
      const dir = path.join(roots[ide], slug);
      const file = path.join(dir, SKILL_FILE);
      if (!fs.existsSync(file)) continue;
      if (hasGeneratedMarker(fs.readFileSync(file, 'utf8'))) {
        orphans.push({ slug, ide, dir });
      }
    }
  }
  return orphans;
}

/**
 * Reports local-scope skills that also exist in a home skill directory, where
 * they shadow or duplicate the project copy. Read-only: global directories are
 * shared, so nothing is ever deleted. Global-scope skills are never reported.
 *
 * @param {{ skills: { slug: string, scope: string }[] }} catalog
 * @param {IdeDirs} homeDirs
 * @returns {{ slug: string, ide: 'vscode'|'claude', dir: string }[]}
 */
export function findShadowedSkills(catalog, homeDirs) {
  const shadowed = [];
  for (const { slug, scope } of catalog.skills) {
    if (scope !== 'local') continue;
    for (const ide of IDES) {
      const dir = path.join(homeDirs[ide], slug);
      if (fs.existsSync(dir)) shadowed.push({ slug, ide, dir });
    }
  }
  return shadowed;
}

/**
 * Compares the local-scope part of a plan with the files on disk. Read-only.
 *
 * @param {SkillDeployment[]} plan
 * @param {object} options
 * @param {string} options.repoRoot
 * @param {{ skills: { slug: string, scope: string }[] }} options.catalog
 * @returns {{ ok: boolean, stale: string[], missing: string[], orphaned: string[] }}
 *   file paths (orphaned: directory paths)
 */
export function checkSkillDeployments(plan, { repoRoot, catalog }) {
  const stale = [];
  const missing = [];

  for (const entry of plan) {
    if (entry.scope !== 'local') continue;
    if (!fs.existsSync(entry.destFile)) {
      missing.push(entry.destFile);
    } else if (fs.readFileSync(entry.destFile, 'utf8') !== entry.content) {
      stale.push(entry.destFile);
    }
  }

  const orphaned = findLocalOrphans(catalog, repoRoot).map(o => o.dir);
  return { ok: stale.length === 0 && missing.length === 0 && orphaned.length === 0, stale, missing, orphaned };
}

/**
 * Writes a plan: clears each stem directory (siblings are untouched) and
 * writes `{destDir}/SKILL.md`. A failing entry is recorded and the rest still run.
 *
 * @param {SkillDeployment[]} plan
 * @param {{ dryRun?: boolean }} [options] - with `dryRun`, nothing is written
 * @returns {{ applied: SkillDeployment[], errors: string[] }}
 *   `applied` lists what was written (what would be written under `dryRun`)
 */
export function applySkillDeployments(plan, { dryRun = false } = {}) {
  const applied = [];
  const errors = [];

  for (const entry of plan) {
    if (dryRun) {
      applied.push(entry);
      continue;
    }
    try {
      fs.rmSync(entry.destDir, { recursive: true, force: true });
      fs.mkdirSync(entry.destDir, { recursive: true });
      fs.writeFileSync(entry.destFile, entry.content, 'utf8');
      applied.push(entry);
    } catch (err) {
      errors.push(`${entry.ide} / ${entry.slug}: ${err.message}`);
    }
  }
  return { applied, errors };
}
