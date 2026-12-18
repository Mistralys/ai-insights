/**
 * scripts/lib/ax-validation.js
 *
 * Validates the AX Feedback wiring of persona sources and rendered output.
 *
 * Source rules (per persona YAML + content pair): the `{{> ax-feedback}}`
 * include and the `ax_agent` field come together; an includer with a `role`
 * records through the ledger (`ax_agent` equals `role`, `ax_ledger: true`,
 * and a `ledger_add_ax_feedback` `mcp_tools` entry); `ax_ledger` needs a
 * `role`; `ax_agent` matches `insight_agent` where both exist.
 *
 * Rendered rules: the ledger branch of the shared partial appears in an
 * `ax_ledger` persona only, the standalone sink branch everywhere else, no
 * placeholder survives, and the update/delete/import lifecycle tools render in
 * the `ledger-ax-curator` persona only (which must render all three). The
 * branch check is entered only by an exact `## AX Feedback` heading line
 * (`AX_HEADING_RE`, line-anchored, CRLF-tolerant: a trailing `\r` is allowed),
 * so headings such as `## AX Feedback Ownership` do not trigger it. Rendered
 * targets of the slugs in `AX_CONTRACT_RENDERERS` must also carry the
 * reconciliation contract string.
 *
 * Used by build-personas.js.
 */

import fs from 'fs';
import path from 'path';
import { parseYamlScalars } from './yaml-utils.js';

const INCLUDE_RE      = /\{\{>\s*ax-feedback\s*\}\}/;
/** A numbered workflow step that points at the AX Feedback section. */
const AX_STEP_RE      = /^\s*\d+\.\s+\*\*AX Feedback:\*\*/m;
const ADD_TOOL        = 'ledger_add_ax_feedback';
/**
 * Ownership map: persona slug (YAML basename) -> AX lifecycle tools only that
 * persona may render, and which it must render in full. Tool names are matched
 * as text, so every other persona refers to the Ledger AX Curator instead.
 */
const TOOL_OWNERS = {
  'ledger-ax-curator': [
    'ledger_update_ax_feedback',
    'ledger_delete_ax_feedback',
    'ledger_import_ax_feedback',
  ],
};
/** Line-anchored exact AX Feedback heading (trailing blanks and CR allowed). */
export const AX_HEADING_RE = /^## AX Feedback[ \t]*\r?$/m;
/** Column header of the AX reconciliation table shared by Curator and Planner. */
export const AX_RECONCILIATION_CONTRACT = 'Entry ID | Outcome | Change';
/** Persona slug -> string its rendered output must contain (contract parity). */
export const AX_CONTRACT_RENDERERS = {
  'ledger-ax-curator': AX_RECONCILIATION_CONTRACT,
  '1-planner': '| ' + AX_RECONCILIATION_CONTRACT + ' |',
};
/** Text that only the standalone branch of the shared partial renders. */
export const SINK_MARKER = 'transient, gitignored sink file';

/** Fallback comment stripper, used when the library's own is unavailable. */
function defaultStripComments(text) {
  return text.replace(/\{\{!--[\s\S]*?--\}\}/g, '').replace(/\{\{![\s\S]*?\}\}/g, '');
}

/**
 * Validate one persona's source files for AX Feedback consistency.
 *
 * The `ax-step` rule requires an includer's comment-stripped content to carry
 * at least one numbered `**AX Feedback:**` workflow step. It checks presence
 * only; it does not enforce per-mode coverage.
 * @param {string} yamlText - raw persona YAML
 * @param {string} contentText - raw persona content template
 * @param {string} filename - filename for error messages
 * @param {{stripComments?: (text: string) => string}} [options]
 * @returns {string[]} error strings (empty = valid)
 */
export function validateAxFields(yamlText, contentText, filename, options = {}) {
  const strip = options.stripComments ?? defaultStripComments;
  const fields = parseYamlScalars(yamlText, ['role', 'ax_agent', 'ax_ledger', 'insight_agent']);
  const errors = [];

  const includes  = INCLUDE_RE.test(strip(contentText ?? ''));
  const hasAgent  = 'ax_agent' in fields;
  const isLedger  = fields.ax_ledger === 'true';
  const hasTool   = new RegExp(`^\\s*-\\s*tool:\\s*${ADD_TOOL}\\s*(#.*)?$`, 'm').test(yamlText);

  if (includes && !hasAgent) {
    errors.push(`${filename}: includes {{> ax-feedback}} but declares no ax_agent.`);
  }
  if (hasAgent && !includes) {
    errors.push(`${filename}: declares ax_agent but does not include {{> ax-feedback}}.`);
  }
  if (includes && !AX_STEP_RE.test(strip(contentText ?? ''))) {
    errors.push(
      `${filename}: ax-step: includes {{> ax-feedback}} but its workflow has no numbered ` +
      '"**AX Feedback:**" step (expected a line such as "6. **AX Feedback:** ...").',
    );
  }

  if (includes && fields.role) {
    if (hasAgent && fields.ax_agent !== fields.role) {
      errors.push(
        `${filename}: ax_agent "${fields.ax_agent}" differs from role "${fields.role}". ` +
        'They must be identical for ledger personas.',
      );
    }
    if (!isLedger) {
      errors.push(`${filename}: has a role and includes {{> ax-feedback}} but lacks ax_ledger: true.`);
    }
  }

  if (isLedger && !fields.role) {
    errors.push(`${filename}: declares ax_ledger: true but has no role.`);
  }
  if (isLedger && !hasTool) {
    errors.push(`${filename}: declares ax_ledger: true but mcp_tools has no ${ADD_TOOL} entry.`);
  }

  if (hasAgent && 'insight_agent' in fields && fields.ax_agent !== fields.insight_agent) {
    errors.push(
      `${filename}: ax_agent "${fields.ax_agent}" differs from insight_agent "${fields.insight_agent}".`,
    );
  }

  return errors;
}

/**
 * Walk every non-`_` persona YAML of the suites, pairing it with its content file.
 * @param {Array<{metaDir: string, contentDir: string}>} suites
 * @returns {Generator<{yamlFile: string, metaPath: string, contentPath: string, yamlText: string, contentText: string}>}
 */
function* iterateAxPairs(suites) {
  for (const { metaDir, contentDir } of suites) {
    if (!fs.existsSync(metaDir)) continue;
    const yamlFiles = fs.readdirSync(metaDir).filter(
      f => f.endsWith('.yaml') && !f.startsWith('_'),
    );

    for (const yamlFile of yamlFiles) {
      const metaPath    = path.join(metaDir, yamlFile);
      const contentPath = path.join(contentDir, yamlFile.replace(/\.yaml$/, '.md'));
      const yamlText    = fs.readFileSync(metaPath, 'utf8');
      const contentText = fs.existsSync(contentPath) ? fs.readFileSync(contentPath, 'utf8') : '';
      yield { yamlFile, metaPath, contentPath, yamlText, contentText };
    }
  }
}

/**
 * Validate AX fields across persona suites.
 * @param {Array<{metaDir: string, contentDir: string}>} suites
 * @param {{stripComments?: (text: string) => string}} [options]
 * @returns {string[]} error strings (empty = all valid)
 */
export function validateAxFieldsInDirs(suites, options = {}) {
  const errors = [];
  for (const { yamlFile, yamlText, contentText } of iterateAxPairs(suites)) {
    errors.push(...validateAxFields(yamlText, contentText, yamlFile, options));
  }
  return errors;
}

/**
 * Discover the personas that include the AX Feedback partial (an include inside
 * a template comment does not count; `_`-prefixed YAML is skipped).
 * @param {Array<{metaDir: string, contentDir: string}>} suites
 * @param {{stripComments?: (text: string) => string}} [options]
 * @returns {Array<{yamlFile: string, metaPath: string, contentPath: string, yamlText: string, contentText: string}>}
 */
export function discoverAxIncluders(suites, options = {}) {
  const strip = options.stripComments ?? defaultStripComments;
  return [...iterateAxPairs(suites)].filter(p => INCLUDE_RE.test(strip(p.contentText)));
}

/**
 * Validate the AX branches of rendered persona output.
 * @param {Array<{suite: string, target: string, personaYamlPath: string, content: string}>} results
 *   The `results` array returned by the persona-builder library's `build()`.
 * @returns {string[]} error strings (empty = all valid)
 */
export function checkRenderedAxBranches(results) {
  const errors = [];
  const ledgerByYaml = new Map();

  for (const r of results) {
    if (!ledgerByYaml.has(r.personaYamlPath)) {
      const yaml = fs.readFileSync(r.personaYamlPath, 'utf8');
      ledgerByYaml.set(r.personaYamlPath, parseYamlScalars(yaml, ['ax_ledger']).ax_ledger === 'true');
    }
    const isLedger = ledgerByYaml.get(r.personaYamlPath);
    const where = `${r.suite}/${path.basename(r.personaYamlPath, '.yaml')} [${r.target}]`;
    const text = r.content ?? '';

    const slug = path.basename(r.personaYamlPath, '.yaml');
    for (const [owner, tools] of Object.entries(TOOL_OWNERS)) {
      for (const tool of tools) {
        const renders = text.includes(tool);
        if (slug !== owner && renders) {
          errors.push(`${where}: renders ${tool}, which only ${owner} may hold.`);
        }
        if (slug === owner && !renders) {
          errors.push(`${where}: ${owner} does not render ${tool}.`);
        }
      }
    }

    const required = AX_CONTRACT_RENDERERS[slug];
    if (required && !text.includes(required)) {
      errors.push(`${where}: renders no AX reconciliation contract "${required}"`);
    }

    if (!AX_HEADING_RE.test(text)) continue;

    const hasAdd  = text.includes(ADD_TOOL);
    const hasSink = text.includes(SINK_MARKER);
    if (isLedger && !hasAdd)  errors.push(`${where}: ax_ledger persona renders no ${ADD_TOOL}.`);
    if (!isLedger && hasAdd)  errors.push(`${where}: non-ledger persona renders ${ADD_TOOL}.`);
    if (isLedger && hasSink)  errors.push(`${where}: ax_ledger persona renders the standalone sink text.`);
    if (!isLedger && !hasSink) errors.push(`${where}: non-ledger persona renders no standalone sink text.`);

    for (const v of ['{{ax_agent}}', '{{version}}']) {
      if (text.includes(v)) errors.push(`${where}: unresolved variable ${v} in AX Feedback output.`);
    }
  }

  return errors;
}
