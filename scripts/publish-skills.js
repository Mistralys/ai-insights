#!/usr/bin/env node

/**
 * publish-skills.js — publish built skill files by their declared scope.
 *
 * Reads built .md files from dist/vscode-skills/ and dist/claude-skills/ and
 * deploys each as {slug}/SKILL.md. The destination follows the skill's scope in
 * skills/meta/{slug}.yaml (see scripts/lib/skill-catalog.js):
 *   local   → .github/skills/ and .claude/skills/ in this repository (tracked output)
 *   global  → ~/.copilot/skills/ and ~/.claude/skills/ (user-global)
 *
 * Only the directory of each published slug is cleared before writing. A real
 * publish also removes local orphans: marker-bearing generated directories in the
 * local roots whose slug is no longer a local-scope skill. Global directories are
 * shared, so they are never cleaned; a local slug that also exists in a home skill
 * directory is reported as a shadowing warning instead.
 *
 * Usage: node scripts/publish-skills.js [--dry-run] [--check] [--scope local|global|all]
 *   --dry-run  Log every planned deployment, orphan and warning; write nothing.
 *   --check    Read-only verification of the local scope: exit 1 listing each stale,
 *              missing or orphaned file. Combines only with --scope local.
 *   --scope    Which skills to publish (default: all).
 *
 * Exit codes: 0 on success (also when the selected scope holds no skills, and for a
 * dry-run without built files); 1 on invalid arguments, catalog errors, a missing
 * build (real publish / check), a failed check or a write error.
 */

import fs from 'fs';
import path from 'path';
import { runBuildChecks } from './lib/build-checks.js';
import { loadSkillCatalog, catalogCheckDescriptors, SKILL_SCOPES } from './lib/skill-catalog.js';
import {
  planSkillDeployments,
  applySkillDeployments,
  checkSkillDeployments,
  findLocalOrphans,
  findShadowedSkills,
} from './lib/skill-publish.js';
import { getSkillTargetDirs } from './publish-locations.js';

// PUBLISH_SKILLS_ROOT redirects skills/, dist/ and the local output roots to another
// directory. It exists so the subprocess tests run against a temporary tree.
const ROOT        = process.env.PUBLISH_SKILLS_ROOT
  ? path.resolve(process.env.PUBLISH_SKILLS_ROOT)
  : path.resolve(import.meta.dirname, '..');
const DIST_VSCODE = path.join(ROOT, 'dist', 'vscode-skills');
const DIST_CLAUDE = path.join(ROOT, 'dist', 'claude-skills');

const SCOPE_CHOICES = [...SKILL_SCOPES, 'all'];
const IDE_LABELS    = { vscode: 'VS Code', claude: 'Claude' };

/**
 * Exits with an error message on stderr.
 * @param {string} message
 * @returns {never}
 */
function fail(message) {
  console.error(`[publish-skills] ${message}`);
  process.exit(1);
}

/**
 * Parses the command line.
 * @param {string[]} argv
 * @returns {{ dryRun: boolean, check: boolean, scope: string, scopeExplicit: boolean }}
 */
function parseArgs(argv) {
  const options = { dryRun: false, check: false, scope: 'all', scopeExplicit: false };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--check') {
      options.check = true;
    } else if (arg === '--scope' || arg.startsWith('--scope=')) {
      const value = arg === '--scope' ? argv[++i] : arg.slice('--scope='.length);
      if (!SCOPE_CHOICES.includes(value)) {
        fail(`Invalid --scope "${value ?? ''}". Valid values: ${SCOPE_CHOICES.join(', ')}.`);
      }
      options.scope = value;
      options.scopeExplicit = true;
    } else {
      fail(`Unknown argument "${arg}". Usage: node scripts/publish-skills.js [--dry-run] [--check] [--scope ${SCOPE_CHOICES.join('|')}]`);
    }
  }

  if (options.check && options.scopeExplicit && options.scope !== 'local') {
    fail(`--check covers the local scope only and cannot be combined with --scope ${options.scope}.`);
  }
  return options;
}

/**
 * Reads all .md files of a directory (empty when it does not exist).
 * @param {string} dir
 * @returns {{ stem: string, content: string }[]}
 */
function readBuiltFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => f.endsWith('.md'))
    .sort()
    .map(f => ({ stem: path.basename(f, '.md'), content: fs.readFileSync(path.join(dir, f), 'utf8') }));
}

/**
 * Local orphans are removed on a real publish and listed on a dry-run.
 * @param {{ slug: string, ide: string, dir: string }[]} orphans
 * @param {boolean} dryRun
 * @returns {string[]} error messages
 */
function handleOrphans(orphans, dryRun) {
  const errors = [];
  for (const { slug, ide, dir } of orphans) {
    if (dryRun) {
      console.log(`[publish-skills] [dry-run] would remove orphan (${IDE_LABELS[ide]}, ${slug}) → ${dir}`);
      continue;
    }
    try {
      fs.rmSync(dir, { recursive: true, force: true });
      console.log(`[publish-skills] removed orphan (${IDE_LABELS[ide]}, ${slug}) → ${dir}`);
    } catch (err) {
      errors.push(`orphan ${ide} / ${slug}: ${err.message}`);
    }
  }
  return errors;
}

/**
 * Prints one warning per local slug that also lives in a home skill directory.
 * @param {{ skills: { slug: string, scope: string }[] }} catalog
 */
function warnShadowed(catalog) {
  for (const { slug, ide, dir } of findShadowedSkills(catalog, getSkillTargetDirs('global'))) {
    console.warn(`[publish-skills] WARN: local skill "${slug}" is also present in the home ${IDE_LABELS[ide]} skills directory and shadows or duplicates it: ${dir}`);
  }
}

/**
 * Runs the local-scope check and exits.
 * @param {object} catalog
 * @param {{ vscode: object[], claude: object[] }} builtFiles
 * @returns {never}
 */
function runCheck(catalog, builtFiles) {
  const hasLocal = catalog.skills.some(s => s.scope === 'local');
  if (hasLocal && builtFiles.vscode.length === 0 && builtFiles.claude.length === 0) {
    fail('No built skill files found. Run node scripts/build-skills.js first.');
  }

  let plan;
  try {
    plan = planSkillDeployments({ builtFiles, catalog, repoRoot: ROOT, scopeFilter: 'local' });
  } catch (err) {
    fail(err.message);
  }

  const result = checkSkillDeployments(plan, { repoRoot: ROOT, catalog });
  if (result.ok) {
    console.log('[publish-skills] --check: local skills are up to date.');
    process.exit(0);
  }

  for (const file of result.stale)    console.error(`[publish-skills] stale:    ${file}`);
  for (const file of result.missing)  console.error(`[publish-skills] missing:  ${file}`);
  for (const dir of result.orphaned)  console.error(`[publish-skills] orphaned: ${dir}`);
  console.error('[publish-skills] --check failed. Run: node scripts/cli.js publish-skills');
  process.exit(1);
}

// --- Main ---

const options = parseArgs(process.argv.slice(2));
const { dryRun, check } = options;

const catalog = loadSkillCatalog({ skillsDir: path.join(ROOT, 'skills') });
for (const note of catalog.notes) {
  console.log(`[publish-skills] ${note}`);
}
const checkResult = await runBuildChecks(catalogCheckDescriptors(catalog));
if (checkResult.errorCount > 0) {
  fail('Skill catalog checks failed; nothing was published.');
}

const builtFiles = { vscode: readBuiltFiles(DIST_VSCODE), claude: readBuiltFiles(DIST_CLAUDE) };

if (check) {
  runCheck(catalog, builtFiles);
}

const scopeFilter    = options.scope === 'all' ? undefined : options.scope;
const includesLocal  = scopeFilter === undefined || scopeFilter === 'local';
const scopeHasSkills = catalog.skills.some(s => scopeFilter === undefined || s.scope === scopeFilter);

const errors = [];

if (!scopeHasSkills) {
  console.log(`[publish-skills] No ${options.scope} skills to publish.`);
} else if (builtFiles.vscode.length === 0 && builtFiles.claude.length === 0) {
  if (dryRun) {
    console.log('[publish-skills] [dry-run] No built skill files found — nothing to preview. Run node scripts/build-skills.js first.');
    process.exit(0);
  }
  fail('No built skill files found. Run node scripts/build-skills.js first.');
} else {
  let plan;
  try {
    plan = planSkillDeployments({ builtFiles, catalog, repoRoot: ROOT, scopeFilter });
  } catch (err) {
    fail(err.message);
  }

  const { applied, errors: applyErrors } = applySkillDeployments(plan, { dryRun });
  errors.push(...applyErrors);
  for (const entry of applied) {
    const verb = dryRun ? '[dry-run] would deploy' : 'deployed';
    console.log(`[publish-skills] ${verb} (${entry.scope}, ${IDE_LABELS[entry.ide]}, ${entry.slug}) → ${entry.destFile}`);
  }
  console.log(dryRun
    ? `[publish-skills] ${applied.length} skill file(s) would be published (dry-run).`
    : `[publish-skills] ${applied.length} skill file(s) published.`);
}

if (includesLocal) {
  errors.push(...handleOrphans(findLocalOrphans(catalog, ROOT), dryRun));
  warnShadowed(catalog);
}

if (errors.length > 0) {
  for (const e of errors) console.error(`[publish-skills] ERROR: ${e}`);
  process.exit(1);
}
