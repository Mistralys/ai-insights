/**
 * scripts/tests/ax-build-wiring.test.js
 *
 * Proves the AX checks are wired into the build script. build-personas.js
 * cannot be imported without running a build, so its source text is asserted
 * (same precedent as ctx-removal.test.js).
 */

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const source = fs.readFileSync(path.join(ROOT, 'scripts', 'build-personas.js'), 'utf8');

/** Text of the check descriptor object that declares the given id. */
function descriptor(id) {
  const start = source.indexOf(`id: '${id}'`);
  expect(start, `descriptor ${id} not found`).toBeGreaterThan(-1);
  const next = source.indexOf("\n    id: '", start + 1);
  return source.slice(start, next === -1 ? undefined : next);
}

describe('AX build wiring', () => {
  it('registers ax-fields and calls validateAxFieldsInDirs', () => {
    expect(descriptor('ax-fields')).toContain('validateAxFieldsInDirs(');
  });

  it('registers ax-rendered and calls checkRenderedAxBranches', () => {
    expect(descriptor('ax-rendered')).toContain('checkRenderedAxBranches(');
  });

  it('imports both checks from the validation module', () => {
    expect(source).toMatch(/import \{[^}]*validateAxFieldsInDirs[^}]*checkRenderedAxBranches[^}]*\} from '\.\/lib\/ax-validation\.js'/);
  });
});
