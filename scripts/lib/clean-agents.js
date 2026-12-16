/**
 * scripts/lib/clean-agents.js
 *
 * Selection logic of the `clean-agents` command, extracted from
 * `cmdCleanAgents` in scripts/cli.js so it can be unit-tested: collecting the
 * files per publish location, building the checkbox prompt items, and turning
 * the confirmed ids back into deletion targets.
 *
 * The command is destructive, so nothing is pre-checked and nothing is
 * remembered: a bare Enter selects nothing, and the `[y/N]` confirmation in
 * `cmdCleanAgents` still follows any selection.
 */

import fs from 'fs';

/**
 * @typedef {object} PublishLocation
 * @property {string} id
 * @property {string} label
 * @property {string} dir
 * @property {(filename: string) => boolean} filter
 */

/**
 * @typedef {object} CleanTarget
 * @property {string} id
 * @property {string} label
 * @property {string} dir
 * @property {string[]} files - File names in `dir` matching the location filter
 */

/**
 * Human-readable file count: `1 file`, `3 files`.
 *
 * @param {number} n
 * @returns {string}
 */
export function formatFileCount(n) {
  return `${n} file${n === 1 ? '' : 's'}`;
}

/**
 * Lists the files of every publish location. A missing directory counts as
 * empty. The input location objects are not mutated.
 *
 * @param {PublishLocation[]} locations
 * @returns {CleanTarget[]} one target per location, in location order
 */
export function collectCleanTargets(locations) {
  return locations.map(location => ({
    id: location.id,
    label: location.label,
    dir: location.dir,
    files: fs.existsSync(location.dir) ? fs.readdirSync(location.dir).filter(location.filter) : [],
  }));
}

/**
 * Checkbox prompt items for `runCheckboxPrompt`: one per target, in order,
 * with the directory as description and the file count as tag. Nothing is
 * checked.
 *
 * @param {CleanTarget[]} targets
 * @returns {{ id: string, label: string, desc: string, checked: boolean, tag: string }[]}
 */
export function buildCleanPromptItems(targets) {
  return targets.map(target => ({
    id: target.id,
    label: target.label,
    desc: target.dir,
    checked: false,
    tag: target.files.length === 0 ? '(empty)' : `(${formatFileCount(target.files.length)})`,
  }));
}

/**
 * Resolves confirmed prompt ids to deletion targets: non-empty targets only,
 * in location order. Unknown ids and empty locations are dropped.
 *
 * @param {string[]} ids
 * @param {CleanTarget[]} targets
 * @returns {CleanTarget[]}
 */
export function selectCleanTargets(ids, targets) {
  const wanted = new Set(ids);
  return targets.filter(target => wanted.has(target.id) && target.files.length > 0);
}
