import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import {
  AX_SINK_RELATIVE_PATH,
  AX_SINK_SET_ASIDE_RELATIVE_PATH,
} from '../../src/storage/ax-sink-file.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (...segments: string[]): string => readFileSync(join(ROOT, ...segments), 'utf-8');

const IGNORE_LINE = `/${AX_SINK_RELATIVE_PATH}*`;

/** Standalone branch of the partial: the paragraph that names the sink file. */
function standaloneBranch(): string {
  const text = read('personas', 'shared', 'partials', 'ax-feedback.md');
  const start = text.indexOf('Standalone agents are not ledger-aware');
  expect(start).toBeGreaterThanOrEqual(0);
  return text.slice(start);
}

describe('AX sink path parity', () => {
  it('has the sink path in the partial standalone branch', () => {
    expect(standaloneBranch()).toContain(AX_SINK_RELATIVE_PATH);
  });

  it('has the sink and set-aside paths in the reference', () => {
    const ref = read('docs', 'references', 'ax-feedback-sink-reference.md');
    expect(ref).toContain(AX_SINK_RELATIVE_PATH);
    expect(ref).toContain(AX_SINK_SET_ASIDE_RELATIVE_PATH);
  });

  it.each([
    ['.gitignore', ['.gitignore']],
    ['gitignore-template.txt', ['docs', 'references', 'gitignore-template.txt']],
  ])('has the ignore wildcard line in %s', (_label, segments) => {
    const lines = read(...segments).split(/\r?\n/).map((l) => l.trim());
    expect(lines).toContain(IGNORE_LINE);
  });

  it('has an ignore wildcard that matches the set-aside path', () => {
    const pattern = IGNORE_LINE.slice(1, -1); // drop leading "/" and trailing "*"
    expect(AX_SINK_SET_ASIDE_RELATIVE_PATH.startsWith(pattern)).toBe(true);
    expect(AX_SINK_SET_ASIDE_RELATIVE_PATH.length).toBeGreaterThan(pattern.length);
  });
});
