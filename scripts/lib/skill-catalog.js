/**
 * scripts/lib/skill-catalog.js
 *
 * Reads the skill source metadata in `skills/meta/*.yaml` into a catalog of
 * `{ slug, name, scope, agent }` entries and validates it. The scope is
 * resolved from source metadata (not from build output), so reading it at
 * publish time cannot disagree with what was built.
 *
 * Findings are split into three lists:
 *   - `errors`   — invalid metadata (bad scope, name/stem mismatch, missing source)
 *   - `warnings` — unknown `agent` slugs (no persona carries that name)
 *   - `notes`    — informational only (e.g. the agent check was skipped because
 *                  `personas/name-mapping.json` is not built yet); never a warning
 *
 * `catalogCheckDescriptors()` adapts a catalog for `runBuildChecks()`.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseYamlScalars } from './yaml-utils.js';
import { nameMappingPath as resolveNameMappingPath } from './name-mapping.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const SKILL_SCOPES = ['local', 'global'];
export const DEFAULT_SKILL_SCOPE = 'local';

/**
 * Loads the agent names known to the persona build, or explains why not.
 *
 * @param {string} mappingPath
 * @returns {{ agents: Set<string> | null, note?: string }}
 */
function loadKnownAgents(mappingPath) {
  if (!fs.existsSync(mappingPath)) {
    return {
      agents: null,
      note: `Skill agent references were not checked: ${mappingPath} does not exist yet (run the persona build first).`,
    };
  }
  try {
    const entries = JSON.parse(fs.readFileSync(mappingPath, 'utf8'));
    const agents = new Set();
    for (const entry of entries) {
      const name = entry?.claude_code?.agent_name;
      if (name) agents.add(name);
    }
    return { agents };
  } catch (err) {
    return {
      agents: null,
      note: `Skill agent references were not checked: ${mappingPath} could not be read (${err.message}).`,
    };
  }
}

/**
 * Loads and validates the skill catalog.
 *
 * @param {object} [options]
 * @param {string} [options.skillsDir] - absolute path to `skills/` (default: the repository's)
 * @param {string} [options.nameMappingPath] - absolute path to `name-mapping.json`
 *   (default: `nameMappingPath()` of the repository's `personas/` directory)
 * @returns {{
 *   skills: { slug: string, name: string, scope: string, agent: string | undefined }[],
 *   errors: string[], warnings: string[], notes: string[]
 * }} skills sorted by slug
 */
export function loadSkillCatalog({
  skillsDir = path.join(REPO_ROOT, 'skills'),
  nameMappingPath = resolveNameMappingPath(path.join(REPO_ROOT, 'personas')),
} = {}) {
  const errors = [];
  const warnings = [];
  const notes = [];
  const skills = [];

  const metaDir = path.join(skillsDir, 'meta');
  const files = fs.existsSync(metaDir)
    ? fs.readdirSync(metaDir).filter(f => f.endsWith('.yaml') && !f.startsWith('_')).sort()
    : [];

  const { agents, note } = loadKnownAgents(nameMappingPath);
  if (note) notes.push(note);

  for (const file of files) {
    const slug = file.replace(/\.yaml$/, '');
    const data = parseYamlScalars(fs.readFileSync(path.join(metaDir, file), 'utf8'), ['name', 'scope', 'agent']);

    const scope = data.scope === undefined ? DEFAULT_SKILL_SCOPE : data.scope;
    if (!SKILL_SCOPES.includes(scope)) {
      errors.push(`${file}: invalid scope "${scope}" (valid values: ${SKILL_SCOPES.join(', ')}).`);
    }

    if (data.name !== slug) {
      errors.push(`${file}: name "${data.name ?? ''}" does not match the file name "${slug}".`);
    }

    if (!fs.existsSync(path.join(skillsDir, 'src', `${slug}.md`))) {
      errors.push(`${file}: source file skills/src/${slug}.md is missing.`);
    }

    if (data.agent !== undefined && agents && !agents.has(data.agent)) {
      warnings.push(`${file}: agent "${data.agent}" matches no claude_code.agent_name in the persona name mapping.`);
    }

    skills.push({ slug, name: data.name ?? slug, scope, agent: data.agent });
  }

  skills.sort((a, b) => a.slug.localeCompare(b.slug));
  return { skills, errors, warnings, notes };
}

/**
 * Build-check descriptors for `runBuildChecks()`.
 *
 * @param {{ errors: string[], warnings: string[] }} catalog
 * @returns {import('./build-checks.js').CheckDescriptor[]}
 */
export function catalogCheckDescriptors(catalog) {
  return [
    { id: 'skill-catalog', label: 'Skill metadata', severity: 'error', run: () => catalog.errors },
    { id: 'skill-agent-refs', label: 'Skill agent references', severity: 'warn', run: () => catalog.warnings },
  ];
}
