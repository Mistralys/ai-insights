/**
 * scripts/tests/planner-ax-remediation.test.js
 *
 * Reads GENERATED Planner output, so it passes only after
 * `node scripts/build-personas.js` has run. Pins the AX Remediation mode in
 * the ledger Planner and its absence from the standalone Planner.
 */

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { checkRenderedAxBranches, AX_RECONCILIATION_CONTRACT } from '../lib/ax-validation.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const LEDGER_TARGETS = [
  { target: 'claude-code', file: 'personas/ledger/claude-code/1-planner.md' },
  { target: 'vs-code', file: 'personas/ledger/vs-code/1-planner.agent.md' },
  { target: 'deep-agents', file: 'personas/ledger/deep-agents/1-planner.md' },
];
const STANDALONE_TARGETS = [
  'personas/standalone/claude-code/planner.md',
  'personas/standalone/vs-code/planner.agent.md',
  'personas/standalone/deep-agents/planner.md',
];
const CURATOR_TOOLS = [
  'ledger_import_ax_feedback',
  'ledger_update_ax_feedback',
  'ledger_delete_ax_feedback',
];

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe.each(LEDGER_TARGETS)('ledger Planner AX Remediation ($target)', ({ file }) => {
  const text = read(file);

  it('contains the AX Remediation markers', () => {
    for (const marker of [
      'AX Remediation',
      'ledger_list_ax_feedback',
      "view: 'entries'",
      'sink',
      'set_aside',
      AX_RECONCILIATION_CONTRACT,
      'Ledger AX Curator',
    ]) {
      expect(text, marker).toContain(marker);
    }
  });

  it('names none of the Curator-owned tools and not the importing file', () => {
    for (const tool of CURATOR_TOOLS) expect(text).not.toContain(tool);
    expect(text).not.toContain('ax-feedback.jsonl.importing');
  });

  it('starts the reconciliation table header with the contract columns', () => {
    expect(text).toContain('| Entry ID | Outcome | Change |');
  });
});

describe.each(STANDALONE_TARGETS)('standalone Planner has no AX remediation (%s)', (file) => {
  const text = read(file);

  it('contains no AX remediation markers', () => {
    for (const marker of ['AX Remediation', 'ledger_list_ax_feedback', 'AX Reconciliation']) {
      expect(text, marker).not.toContain(marker);
    }
  });
});

describe('rendered AX branches of the ledger Planner', () => {
  it('reports no errors for the three targets', () => {
    const results = LEDGER_TARGETS.map(({ target, file }) => ({
      suite: 'ledger',
      target,
      personaYamlPath: path.join(ROOT, 'personas/ledger/src/meta/1-planner.yaml'),
      content: read(file),
    }));
    expect(checkRenderedAxBranches(results)).toEqual([]);
  });
});
