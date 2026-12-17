import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { AX_CATEGORIES } from '../../src/schema/ax-feedback.js';

const PARTIAL = join(
  dirname(fileURLToPath(import.meta.url)),
  '..', '..', '..', 'personas', 'shared', 'partials', 'ax-feedback.md',
);

describe('AX partial category parity', () => {
  it('lists the backticked category bullets in AX_CATEGORIES order', () => {
    const lines = readFileSync(PARTIAL, 'utf-8').split(/\r?\n/);
    const start = lines.findIndex((l) => l.startsWith('**Categories**'));
    expect(start).toBeGreaterThanOrEqual(0);
    const categories: string[] = [];
    for (const line of lines.slice(start + 1)) {
      const m = /^- `([a-z]+)` — /.exec(line);
      if (m) categories.push(m[1]);
      else if (categories.length > 0 && line.trim() !== '') break;
    }
    expect(categories).toEqual([...AX_CATEGORIES]);
  });
});
