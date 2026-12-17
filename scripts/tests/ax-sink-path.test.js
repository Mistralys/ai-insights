/**
 * scripts/tests/ax-sink-path.test.js
 *
 * Pins the standalone AX sink path across the shared partial, the sink
 * reference, the repository .gitignore and the consumer ignore template.
 */

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SINK_MARKER } from '../lib/ax-validation.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SINK_PATH = 'docs/agents/ax-feedback.jsonl';
const IGNORE_LINE = '/docs/agents/ax-feedback.jsonl*';

function read(...segments) {
  return fs.readFileSync(path.join(ROOT, ...segments), 'utf8');
}

describe('AX sink path', () => {
  it('appears in the shared AX partial', () => {
    expect(read('personas', 'shared', 'partials', 'ax-feedback.md')).toContain(SINK_PATH);
  });

  it('appears in the sink reference', () => {
    expect(read('docs', 'references', 'ax-feedback-sink-reference.md')).toContain(SINK_PATH);
  });

  it('has the sink marker phrase in the standalone branch of the shared AX partial', () => {
    const partial = read('personas', 'shared', 'partials', 'ax-feedback.md');
    expect(partial).toContain(SINK_MARKER);
    // The marker must sit in the standalone (else) branch, not the ledger branch.
    const elseAt = partial.search(/\{\{\s*else\s*\}\}/);
    expect(elseAt).toBeGreaterThan(-1);
    expect(partial.indexOf(SINK_MARKER)).toBeGreaterThan(elseAt);
  });

  it('names the set-aside file in the sink reference', () => {
    expect(read('docs', 'references', 'ax-feedback-sink-reference.md')).toContain(`${SINK_PATH}.importing`);
  });

  it('is ignored in the repository .gitignore', () => {
    expect(read('.gitignore').split(/\r?\n/)).toContain(IGNORE_LINE);
  });

  it('is ignored in the consumer gitignore template', () => {
    expect(read('docs', 'references', 'gitignore-template.txt').split(/\r?\n/)).toContain(IGNORE_LINE);
  });
});
