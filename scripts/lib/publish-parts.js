/**
 * scripts/lib/publish-parts.js
 *
 * Selection layer of the combined personas-and-skills publish action
 * (`sync-personas`): which parts a run publishes, and how that choice is made.
 *
 *   - {@link PUBLISH_PARTS}            frozen registry, in display order
 *   - {@link countPublishParts}        item counts shown in the part labels
 *   - {@link parsePartsArg}            `--parts a,b` / `--parts=a,b` parsing
 *   - {@link loadPublishSelection} / {@link savePublishSelection}
 *                                      per-checkout remembered selection
 *   - {@link resolvePublishSelection}  the decision rules, with injected I/O
 *   - {@link planSkillsRun}            the one build-then-publish skills sequence
 *   - {@link planPublishRun} / {@link executePublishPlan} / {@link runPublishAction}
 *                                      the execution layer, with injected process I/O
 *
 * `scripts/cli.js` runs its menu at module top level and cannot be imported,
 * so the rules live here and take their I/O (`isTTY`, `prompt`, `statePath`)
 * as parameters, following scripts/lib/store-commands.js.
 *
 * Rules (see resolvePublishSelection):
 *   - `--parts` always wins; it never prompts and never touches the state file.
 *   - Without `--parts`, a non-interactive shell is an error: an agent that
 *     omits the flag must not publish every part, and a run must not depend on
 *     a hidden per-machine stored selection.
 *   - Without `--parts` in a TTY, the checkbox prompt is shown, pre-checked from
 *     the stored selection (everything on first use).
 */

import fs from 'fs';
import path from 'path';
import { listPersonaMetaFiles } from './name-mapping.js';
import { loadSkillCatalog } from './skill-catalog.js';

/** Per-checkout state file name, resolved against the repository root by callers. */
export const DEFAULT_CLI_STATE_FILE = '.cli-state.json';

/**
 * @typedef {object} PublishPart
 * @property {'personas'|'skills-global'|'skills-local'} id
 * @property {string} label - Display name without the count
 * @property {string} desc - Where the part is published to
 * @property {'global'|'local'} [skillScope] - Skill scope a skills part covers
 */

/** @type {ReadonlyArray<Readonly<PublishPart>>} */
export const PUBLISH_PARTS = Object.freeze([
  Object.freeze({
    id: 'personas',
    label: 'Personas',
    desc: 'VS Code and Claude Code agent folders',
  }),
  Object.freeze({
    id: 'skills-global',
    label: 'Skills - Global',
    desc: '~/.copilot/skills and ~/.claude/skills',
    skillScope: 'global',
  }),
  Object.freeze({
    id: 'skills-local',
    label: 'Skills - Local',
    desc: '.github/skills and .claude/skills in this repository',
    skillScope: 'local',
  }),
]);

/** @type {ReadonlyArray<string>} */
export const PUBLISH_PART_IDS = Object.freeze(PUBLISH_PARTS.map(p => p.id));

/** The value of `--parts` that selects every part. */
const ALL_KEYWORD = 'all';

/** Keeps `ids` that are known part ids, deduplicated, in registry order. */
function normalizeIds(ids) {
  const wanted = new Set(ids);
  return PUBLISH_PART_IDS.filter(id => wanted.has(id));
}

/**
 * Counts the items each part would publish.
 *
 * The persona count comes from the persona meta files (it does not need
 * `name-mapping.json`); the skill counts come from the skill catalog by scope.
 *
 * @param {{ personasDir: string, skillsDir: string, nameMappingPath?: string }} options
 * @returns {{ personas: number, 'skills-global': number, 'skills-local': number }}
 */
export function countPublishParts({ personasDir, skillsDir, nameMappingPath }) {
  const catalogOptions = { skillsDir };
  if (nameMappingPath !== undefined) catalogOptions.nameMappingPath = nameMappingPath;
  const { skills } = loadSkillCatalog(catalogOptions);

  return {
    personas: listPersonaMetaFiles(personasDir).length,
    'skills-global': skills.filter(s => s.scope === 'global').length,
    'skills-local': skills.filter(s => s.scope === 'local').length,
  };
}

/**
 * Display label of a part with its count, e.g. `Personas (45)`.
 *
 * @param {PublishPart} part
 * @param {number} count
 * @returns {string}
 */
export function formatPartLabel(part, count) {
  return `${part.label} (${count})`;
}

/**
 * Extracts `--parts` from an argument list.
 *
 * Accepts `--parts a,b` and `--parts=a,b`; `all` selects every part. The
 * returned ids are deduplicated and in registry order. Every other argument is
 * returned in `rest`, in its original order. When the flag is absent `ids` is
 * `null`.
 *
 * @param {string[]} args
 * @returns {{ ids: string[] | null, rest: string[], error?: string }}
 */
export function parsePartsArg(args) {
  const rest = [];
  let raw = null;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--parts') {
      const next = args[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        raw = next;
        i++;
      } else {
        raw = '';
      }
    } else if (arg.startsWith('--parts=')) {
      raw = arg.slice('--parts='.length);
    } else {
      rest.push(arg);
    }
  }

  if (raw === null) return { ids: null, rest };

  const validList = `${PUBLISH_PART_IDS.join(', ')}, ${ALL_KEYWORD}`;
  const tokens = raw.split(',').map(t => t.trim()).filter(t => t !== '');
  if (tokens.length === 0) {
    return { ids: null, rest, error: `--parts needs a value. Valid parts: ${validList}.` };
  }

  const unknown = tokens.filter(t => t !== ALL_KEYWORD && !PUBLISH_PART_IDS.includes(t));
  if (unknown.length > 0) {
    return {
      ids: null,
      rest,
      error: `Unknown part${unknown.length > 1 ? 's' : ''} for --parts: ${unknown.join(', ')}. Valid parts: ${validList}.`,
    };
  }

  const ids = tokens.includes(ALL_KEYWORD) ? [...PUBLISH_PART_IDS] : normalizeIds(tokens);
  return { ids, rest };
}

/**
 * Which skill scope(s) a selection covers.
 *
 * @param {string[]} ids
 * @returns {'all'|'global'|'local'|null} `null` when no skills part is selected
 */
export function skillScopeForParts(ids) {
  const global = ids.includes('skills-global');
  const local = ids.includes('skills-local');
  if (global && local) return 'all';
  if (global) return 'global';
  if (local) return 'local';
  return null;
}

/**
 * Reads the remembered selection. Never throws: a missing file yields all
 * parts; an unusable one yields all parts plus a `warning`.
 *
 * @param {string} statePath
 * @returns {{ ids: string[], warning?: string }}
 */
export function loadPublishSelection(statePath) {
  const all = [...PUBLISH_PART_IDS];
  if (!fs.existsSync(statePath)) return { ids: all };

  let stored;
  try {
    const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    stored = state?.publish?.parts;
  } catch (err) {
    return { ids: all, warning: `Could not read ${statePath} (${err.message}); all parts are selected.` };
  }

  const known = Array.isArray(stored) ? normalizeIds(stored.filter(id => typeof id === 'string')) : [];
  if (known.length === 0) {
    return { ids: all, warning: `${statePath} holds no known publish part; all parts are selected.` };
  }
  return { ids: known };
}

/**
 * Remembers a selection as `{ "publish": { "parts": [...] } }`, preserving any
 * other top-level key already in the file. An unparsable existing file is
 * replaced.
 *
 * @param {string} statePath
 * @param {string[]} ids
 */
export function savePublishSelection(statePath, ids) {
  let state = {};
  if (fs.existsSync(statePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) state = parsed;
    } catch {
      state = {};
    }
  }

  const previous = state.publish && typeof state.publish === 'object' && !Array.isArray(state.publish) ? state.publish : {};
  state.publish = { ...previous, parts: normalizeIds(ids) };

  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n');
}

/**
 * Decides which parts a run publishes.
 *
 * @param {object} options
 * @param {string[]} options.args - command arguments (may hold `--parts`)
 * @param {boolean} options.isTTY - whether the checkbox prompt can be shown
 * @param {(items: { id: string, label: string, desc: string, checked: boolean }[]) => (Promise<string[] | null> | string[] | null)} options.prompt
 *   - checkbox prompt; resolves to the confirmed ids, or `null` when cancelled
 * @param {string} options.statePath - per-checkout state file
 * @param {Record<string, number>} options.counts - result of {@link countPublishParts}
 * @returns {Promise<{
 *   ids: string[], rest: string[], source: 'flag'|'prompt'|null,
 *   error?: string, cancelled?: boolean, emptyConfirm?: boolean, warning?: string
 * }>}
 */
export async function resolvePublishSelection({ args, isTTY, prompt, statePath, counts }) {
  const parsed = parsePartsArg(args);

  if (parsed.error) {
    return { ids: [], rest: parsed.rest, source: null, error: parsed.error };
  }
  if (parsed.ids) {
    return { ids: parsed.ids, rest: parsed.rest, source: 'flag' };
  }

  if (!isTTY) {
    return {
      ids: [],
      rest: parsed.rest,
      source: null,
      error: `--parts is required in a non-interactive shell. Valid parts: ${PUBLISH_PART_IDS.join(', ')}, ${ALL_KEYWORD}.`,
    };
  }

  const stored = loadPublishSelection(statePath);
  const items = PUBLISH_PARTS.map(part => ({
    id: part.id,
    label: formatPartLabel(part, counts[part.id] ?? 0),
    desc: part.desc,
    checked: stored.ids.includes(part.id),
  }));

  const answer = await prompt(items);
  const ids = Array.isArray(answer) ? normalizeIds(answer) : [];
  const base = stored.warning ? { warning: stored.warning } : {};

  if (ids.length === 0) {
    // `cancelled` covers both outcomes; `emptyConfirm` tells a confirmed empty
    // selection (array) from a cancelled prompt (null).
    const emptyConfirm = Array.isArray(answer);
    return { ids: [], rest: parsed.rest, source: null, cancelled: true, ...(emptyConfirm ? { emptyConfirm } : {}), ...base };
  }

  savePublishSelection(statePath, ids);
  return { ids, rest: parsed.rest, source: 'prompt', ...base };
}

// ─── Execution layer ─────────────────────────────────────────────────────────

/** Default directory the scripts of a plan live in (`scripts/`). */
const DEFAULT_SCRIPTS_DIR = path.join(import.meta.dirname, '..');

/**
 * @typedef {{ script: string, args: string[] }} ScriptEntry
 *   One script run: file name relative to the scripts directory, plus its arguments.
 */

/**
 * Reads the skills-run flags: `--scope x` / `--scope=x`, `--dry-run`, `--strict`
 * and `--check`. The scope value is passed through unvalidated; the publish
 * script owns that validation. Other arguments are ignored.
 *
 * @param {string[]} args
 * @returns {{ scope: string | undefined, dryRun: boolean, strict: boolean, check: boolean }}
 */
export function parseSkillsRunArgs(args) {
  const result = { scope: undefined, dryRun: false, strict: false, check: false };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--dry-run') result.dryRun = true;
    else if (arg === '--strict') result.strict = true;
    else if (arg === '--check') result.check = true;
    else if (arg === '--scope') {
      const next = args[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        result.scope = next;
        i++;
      }
    } else if (arg.startsWith('--scope=')) {
      result.scope = arg.slice('--scope='.length);
    }
  }
  return result;
}

/**
 * The one build-then-publish sequence for skills, executed by `publish-skills`,
 * Build & Maintain and the publish action alike.
 *
 * In check mode the build runs for real (never with `--dry-run`): the check
 * compares the published files with a fresh build, which a dry-run build would
 * not write.
 *
 * @param {{ scope?: string, dryRun?: boolean, strict?: boolean, check?: boolean }} [options]
 * @returns {ScriptEntry[]} the build entry, then the publish entry
 */
export function planSkillsRun({ scope, dryRun = false, strict = false, check = false } = {}) {
  const buildArgs = [];
  if (dryRun && !check) buildArgs.push('--dry-run');
  if (strict) buildArgs.push('--strict');

  const publishArgs = [];
  if (scope !== undefined) publishArgs.push('--scope', scope);
  if (check) publishArgs.push('--check');
  else if (dryRun) publishArgs.push('--dry-run');

  return [
    { script: 'build-skills.js', args: buildArgs },
    { script: 'publish-skills.js', args: publishArgs },
  ];
}

/**
 * Keeps the persona-only flags (`--dry-run`, `--target`, `--custom-path`) of an
 * argument list, in `--flag value` form.
 *
 * @param {string[]} args
 * @returns {string[]}
 */
function personaArgs(args) {
  const kept = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--dry-run') {
      kept.push(arg);
    } else if (arg === '--target' || arg === '--custom-path') {
      const next = args[i + 1];
      if (next !== undefined) {
        kept.push(arg, next);
        i++;
      }
    } else if (arg.startsWith('--target=') || arg.startsWith('--custom-path=')) {
      const eq = arg.indexOf('=');
      kept.push(arg.slice(0, eq), arg.slice(eq + 1));
    }
  }
  return kept;
}

/**
 * Plans a publish run: the Personas entry first, then the skills sequence for
 * the scope the selected skill parts map to. `--strict` reaches only the skills
 * build; `--target` and `--custom-path` only the personas script.
 *
 * @param {string[]} ids - selected part ids
 * @param {string[]} args - the command arguments without `--parts`
 * @returns {ScriptEntry[]} empty when nothing is selected
 */
export function planPublishRun(ids, args) {
  const entries = [];
  if (ids.includes('personas')) {
    entries.push({ script: 'sync-personas.js', args: personaArgs(args) });
  }

  const scope = skillScopeForParts(ids);
  if (scope !== null) {
    const { dryRun, strict } = parseSkillsRunArgs(args);
    entries.push(...planSkillsRun({ scope, dryRun, strict }));
  }
  return entries;
}

/**
 * Runs the entries of a plan in order, synchronously, and stops after the first
 * failure.
 *
 * @param {ScriptEntry[]} entries
 * @param {object} options
 * @param {(command: string, args: string[], options: { cwd: string }) => number} options.runScript
 *   runs a command and returns its exit code
 * @param {string} options.cwd
 * @param {string} [options.scriptsDir] - default: the repository's `scripts/`
 * @returns {number} 0 when every entry succeeded, otherwise the first non-zero code
 */
export function executePublishPlan(entries, { runScript, cwd, scriptsDir = DEFAULT_SCRIPTS_DIR }) {
  for (const { script, args } of entries) {
    const code = runScript('node', [path.join(scriptsDir, script), ...args], { cwd });
    if (code !== 0) return code;
  }
  return 0;
}

/**
 * The publish action: choose the parts, plan, execute. Reports its outcome only
 * through the return value; process and terminal I/O are all injected.
 *
 * @param {object} options
 * @param {string[]} options.args - command arguments (may hold `--parts`)
 * @param {boolean} options.isTTY
 * @param {Parameters<typeof resolvePublishSelection>[0]['prompt']} options.prompt
 * @param {(command: string, args: string[], options: { cwd: string }) => number} options.runScript
 * @param {(message: string) => void} options.log
 * @param {string} options.statePath
 * @param {Record<string, number>} options.counts
 * @param {string} options.cwd
 * @param {string} [options.scriptsDir]
 * @returns {Promise<{ exitCode: number, promptShown: boolean }>}
 */
export async function runPublishAction({ args, isTTY, prompt, runScript, log, statePath, counts, cwd, scriptsDir }) {
  const selection = await resolvePublishSelection({ args, isTTY, prompt, statePath, counts });
  const promptShown = selection.source === 'prompt' || selection.cancelled === true;

  if (selection.warning) log(selection.warning);

  if (selection.error) {
    log(selection.error);
    return { exitCode: 1, promptShown };
  }
  if (selection.cancelled) {
    log(selection.emptyConfirm ? 'Nothing selected — nothing published.' : 'Cancelled — nothing published.');
    return { exitCode: 0, promptShown };
  }

  const entries = planPublishRun(selection.ids, selection.rest);
  const exitCode = executePublishPlan(entries, { runScript, cwd, scriptsDir });
  return { exitCode, promptShown };
}
