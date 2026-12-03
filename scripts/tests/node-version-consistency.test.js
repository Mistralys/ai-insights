/**
 * scripts/tests/node-version-consistency.test.js
 *
 * Pins the relationships between `.nvmrc` (the single source of truth for the
 * required Node.js major), the GitHub workflows and the package manifests.
 * Dependency-free: workflows are read as text, manifests as JSON.
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseNvmrcMajor } from '../lib/health-checks.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const WORKFLOWS = ['.github/workflows/ci.yml', '.github/workflows/release-personas.yml'];
const MANIFESTS = [
  'package.json',
  'mcp-server/package.json',
  'personas/package.json',
  'tools/browser/package.json',
];

/** Counts the `actions/setup-node@` steps and the `node-version-file: .nvmrc` entries of a workflow text. */
export function analyseWorkflow(text) {
  return {
    setupNodeCount: (text.match(/actions\/setup-node@/g) ?? []).length,
    nvmrcFileCount: (text.match(/node-version-file:\s*['"]?\.nvmrc['"]?/g) ?? []).length,
    hardcodedVersionLines: text.split('\n').filter((line) => /node-version:\s/.test(line)),
  };
}

/** Returns the `engines.node` string of a manifest, or fails loudly when the file is missing. */
function readEnginesNode(relPath) {
  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Listed manifest is missing: ${relPath}`);
  }
  return JSON.parse(fs.readFileSync(abs, 'utf8')).engines?.node;
}

const nvmrcMajor = parseNvmrcMajor(fs.readFileSync(path.join(ROOT, '.nvmrc'), 'utf8'));

describe('.nvmrc', () => {
  it('parses to a Node.js major', () => {
    expect(nvmrcMajor).toEqual(expect.any(Number));
  });
});

describe('workflows use .nvmrc as the Node.js version source', () => {
  for (const wf of WORKFLOWS) {
    it(`${wf}: every setup-node step uses node-version-file and no hardcoded node-version`, () => {
      const a = analyseWorkflow(fs.readFileSync(path.join(ROOT, wf), 'utf8'));
      expect(a.setupNodeCount).toBeGreaterThanOrEqual(1);
      expect(a.nvmrcFileCount).toBe(a.setupNodeCount);
      expect(a.hardcodedVersionLines).toEqual([]);
    });
  }

  it('analyseWorkflow detects a count mismatch and a hardcoded version', () => {
    const bad =
      'uses: actions/setup-node@abc\n  with:\n    node-version-file: ".nvmrc"\n' +
      'uses: actions/setup-node@abc\n  with:\n    node-version: 20\n';
    const a = analyseWorkflow(bad);
    expect(a.setupNodeCount).toBe(2);
    expect(a.nvmrcFileCount).toBe(1);
    expect(a.hardcodedVersionLines).toHaveLength(1);
  });
});

describe('manifests declare engines.node matching .nvmrc', () => {
  for (const manifest of MANIFESTS) {
    it(`${manifest}: engines.node is >=<major>`, () => {
      expect(readEnginesNode(manifest)).toBe(`>=${nvmrcMajor}`);
    });
  }

  it('a missing listed manifest fails', () => {
    expect(() => readEnginesNode('does-not-exist/package.json')).toThrow(/missing/);
  });
});

describe('vitest ranges are locked together', () => {
  const readVitest = (relPath) =>
    JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8')).devDependencies?.vitest;

  it('root and mcp-server declare the identical vitest range', () => {
    expect(readVitest('mcp-server/package.json')).toBe(readVitest('package.json'));
  });

  it('the shared vitest range starts at major 5', () => {
    expect(readVitest('package.json')).toMatch(/^\^5\./);
  });
});
