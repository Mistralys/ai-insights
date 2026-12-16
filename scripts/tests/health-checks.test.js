/**
 * scripts/tests/health-checks.test.js
 *
 * Unit tests for scripts/lib/health-checks.js
 *
 * Acceptance Criteria verified:
 *   AC-1: HEALTH_CHECKS contains the expected entries; each has id, label, cost, detect.
 *   AC-2: All instant-tier detect() functions return a plain boolean (no Promise).
 *   AC-2b: All fast-tier detect() functions return a plain boolean (no Promise).
 *   AC-3: runChecks('instant') excludes slow checks and resolves correctly.
 *   AC-4: runChecks('all') includes and awaits async slow checks.
 *   AC-6: personas-deployed check is NOT in HEALTH_CHECKS.
 *
 * Convention: Do NOT add checks for sibling-repo build artefacts (e.g. ../ai-persona-builder/dist).
 * Local symlinks are a development-time convenience only and must not be modelled as workspace
 * health requirements. @mistralys/persona-builder is an npm dependency; its build state is
 * irrelevant once published.
 */

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  HEALTH_CHECKS,
  runChecks,
  parseNvmrcMajor,
  readRequiredNodeMajor,
  isNodeVersionSufficient,
} from '../lib/health-checks.js';
import { SUBPROCESS_TEST_TIMEOUT_MS } from './helpers/timeouts.js';

// ─── AC-1: Registry shape ─────────────────────────────────────────────────────

describe('HEALTH_CHECKS registry', () => {
  it('has unique ids', () => {
    const ids = HEALTH_CHECKS.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every entry has id, label, cost, and detect fields', () => {
    for (const check of HEALTH_CHECKS) {
      expect(typeof check.id,     `${check.id}.id`).toBe('string');
      expect(typeof check.label,  `${check.id}.label`).toBe('string');
      expect(typeof check.cost,   `${check.id}.cost`).toBe('string');
      expect(typeof check.detect, `${check.id}.detect`).toBe('function');
    }
  });

  it('every cost field is one of the allowed tier values', () => {
    const allowed = new Set(['instant', 'fast', 'slow']);
    for (const check of HEALTH_CHECKS) {
      expect(allowed.has(check.cost), `${check.id}.cost = "${check.cost}"`).toBe(true);
    }
  });

  it('contains all expected ids in any order', () => {
    const expected = [
      'mcp-dist',
      'orchestrator-venv',
      'hooks-installed',
      'node-version',
      'name-mapping-present',
      'global-mcp-registered',
      'mcp-dist-fresh',
      'overview-fresh',
      'personas-deps-fresh',
      'mcp-deps-fresh',
      'orchestrator-deps-fresh',
      'global-cli-linked',
      'personas-fresh',
      'browser-tool-installed',
      'browser-deps-fresh',
      'browser-binaries-installed',
      'browser-shim-on-path',
    ];
    const actual = HEALTH_CHECKS.map(c => c.id);
    for (const id of expected) {
      expect(actual, `expected id "${id}" to be present`).toContain(id);
    }
  });
});

describe('personas-fresh fix hint', () => {
  it('points at the personas-only publish part', () => {
    const check = HEALTH_CHECKS.find(c => c.id === 'personas-fresh');
    expect(check.fix).toBe('node scripts/cli.js sync-personas --parts personas');
  });
});

// ─── AC-2: instant-tier detect() returns plain boolean ───────────────────────

describe('instant-tier detect() functions', () => {
  it('return a plain boolean (not a Promise)', () => {
    const instantChecks = HEALTH_CHECKS.filter(c => c.cost === 'instant');
    expect(instantChecks.length).toBeGreaterThan(0);
    for (const check of instantChecks) {
      const result = check.detect();
      expect(result, `${check.id}.detect() returned Promise`).not.toBeInstanceOf(Promise);
      expect(typeof result, `${check.id}.detect() type`).toBe('boolean');
    }
  });
});

// ─── AC-2b: fast-tier detect() returns plain boolean ─────────────────────────

describe('fast-tier detect() functions', () => {
  it('return a plain boolean (not a Promise)', () => {
    const fastChecks = HEALTH_CHECKS.filter(c => c.cost === 'fast');
    expect(fastChecks.length).toBeGreaterThan(0);
    for (const check of fastChecks) {
      const result = check.detect();
      expect(result, `${check.id}.detect() returned Promise`).not.toBeInstanceOf(Promise);
      expect(typeof result, `${check.id}.detect() type`).toBe('boolean');
    }
  });
});

// ─── AC-3: runChecks('instant') excludes slow checks ─────────────────────────

describe("runChecks('instant')", () => {
  it('excludes slow-tier checks from results', async () => {
    const results = await runChecks('instant');
    const slowIds = HEALTH_CHECKS.filter(c => c.cost === 'slow').map(c => c.id);
    const resultIds = results.map(r => r.id);
    for (const id of slowIds) {
      expect(resultIds, `slow check "${id}" should not appear`).not.toContain(id);
    }
  });

  it('returns exactly the instant-tier entries', async () => {
    const instantChecks = HEALTH_CHECKS.filter(c => c.cost === 'instant');
    const results = await runChecks('instant');
    expect(results).toHaveLength(instantChecks.length);
  });

  it('returns results with id, label, and boolean passed fields', async () => {
    const results = await runChecks('instant');
    for (const r of results) {
      expect(typeof r.id).toBe('string');
      expect(typeof r.label).toBe('string');
      expect(typeof r.passed).toBe('boolean');
    }
  });
});

// ─── runChecks('fast') ────────────────────────────────────────────────────────

describe("runChecks('fast')", () => {
  it('returns instant + fast checks (excludes slow)', async () => {
    const results = await runChecks('fast');
    const expected = HEALTH_CHECKS.filter(c => c.cost === 'instant' || c.cost === 'fast');
    const slowIds = HEALTH_CHECKS.filter(c => c.cost === 'slow').map(c => c.id);
    const resultIds = results.map(r => r.id);
    expect(results).toHaveLength(expected.length);
    for (const id of slowIds) {
      expect(resultIds).not.toContain(id);
    }
  });
});

// ─── AC-4: runChecks('all') awaits slow checks ───────────────────────────────

describe("runChecks('all')", () => {
  it('includes every entry from HEALTH_CHECKS', async () => {
    const results = await runChecks('all');
    expect(results).toHaveLength(HEALTH_CHECKS.length);
  });

  it('resolves with boolean passed for every entry including slow checks', async () => {
    const results = await runChecks('all');
    for (const r of results) {
      expect(typeof r.passed, `${r.id}.passed should be boolean`).toBe('boolean');
    }
  });

  it('includes all slow-tier check ids in the results', async () => {
    const results = await runChecks('all');
    const slowIds = HEALTH_CHECKS.filter(c => c.cost === 'slow').map(c => c.id);
    const resultIds = results.map(r => r.id);
    for (const id of slowIds) {
      expect(resultIds, `slow check "${id}" should appear in 'all' results`).toContain(id);
    }
  });
}, SUBPROCESS_TEST_TIMEOUT_MS);

// ─── runChecks('slow') ────────────────────────────────────────────────────────

describe("runChecks('slow')", () => {
  it('returns only slow-tier checks', async () => {
    const results = await runChecks('slow');
    const slowChecks = HEALTH_CHECKS.filter(c => c.cost === 'slow');
    expect(results).toHaveLength(slowChecks.length);
    const resultIds = results.map(r => r.id);
    for (const check of slowChecks) {
      expect(resultIds).toContain(check.id);
    }
  });
}, SUBPROCESS_TEST_TIMEOUT_MS);

// ─── runChecks error handling ─────────────────────────────────────────────────

describe('runChecks error handling', () => {
  it('throws on an unknown costFilter', async () => {
    await expect(runChecks('unknown')).rejects.toThrow(/unknown costFilter/i);
  });
});

// ─── AC-6: personas-deployed not included ─────────────────────────────────────

describe('deferred check exclusion', () => {
  it('does NOT contain a personas-deployed entry (explicitly deferred)', () => {
    const ids = HEALTH_CHECKS.map(c => c.id);
    expect(ids).not.toContain('personas-deployed');
  });
});

// ─── node-version check (.nvmrc driven) ───────────────────────────────────────

describe('parseNvmrcMajor', () => {
  it.each(['26', '26\n', '  26  ', 'v26'])('returns 26 for %j', (text) => {
    expect(parseNvmrcMajor(text)).toBe(26);
  });

  it.each(['', '   ', '26.12.1', 'lts/*', 'node', 'twenty-six', 'v'])('returns null for %j', (text) => {
    expect(parseNvmrcMajor(text)).toBeNull();
  });
});

describe('readRequiredNodeMajor', () => {
  it('returns 26 for the real workspace root', () => {
    expect(readRequiredNodeMajor()).toBe(26);
  });

  it('returns null for a directory with no .nvmrc', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nvmrc-'));
    try {
      expect(readRequiredNodeMajor(dir)).toBeNull();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns null for a garbage .nvmrc, and reads on every call without caching', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nvmrc-'));
    try {
      fs.writeFileSync(path.join(dir, '.nvmrc'), 'lts/*\n');
      expect(readRequiredNodeMajor(dir)).toBeNull();
      fs.writeFileSync(path.join(dir, '.nvmrc'), '26\n');
      expect(readRequiredNodeMajor(dir)).toBe(26);
      fs.writeFileSync(path.join(dir, '.nvmrc'), '27\n');
      expect(readRequiredNodeMajor(dir)).toBe(27);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns null when .nvmrc exists but cannot be read (a directory throws EISDIR)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nvmrc-'));
    try {
      const entry = path.join(dir, '.nvmrc');
      fs.mkdirSync(entry);
      expect(fs.existsSync(entry)).toBe(true);
      expect(readRequiredNodeMajor(dir)).toBeNull();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('isNodeVersionSufficient', () => {
  it('is true when the running major meets or exceeds the requirement', () => {
    expect(isNodeVersionSufficient('26.12.1', 26)).toBe(true);
    expect(isNodeVersionSufficient('27.0.0', 26)).toBe(true);
  });

  it('is false for a lower running major or an unknown requirement', () => {
    expect(isNodeVersionSufficient('24.11.0', 26)).toBe(false);
    expect(isNodeVersionSufficient('26.0.0', null)).toBe(false);
  });

  it.each(['abc', ''])('is false for the malformed running version %j', (running) => {
    expect(isNodeVersionSufficient(running, 26)).toBe(false);
  });

  it('is false for a NaN requirement and for an undefined requirement', () => {
    expect(isNodeVersionSufficient('26.0.0', NaN)).toBe(false);
    expect(isNodeVersionSufficient('26.0.0', undefined)).toBe(false);
  });
});

describe('node-version health check descriptor', () => {
  const check = HEALTH_CHECKS.find(c => c.id === 'node-version');

  it('passes on the running Node.js', () => {
    expect(check.detect()).toBe(true);
  });

  it('exposes label and fix as plain string data properties that name .nvmrc without a number', () => {
    for (const key of ['label', 'fix']) {
      const desc = Object.getOwnPropertyDescriptor(check, key);
      expect(desc.get, `${key} must not be an accessor`).toBeUndefined();
      expect(typeof desc.value).toBe('string');
      expect(desc.value).toContain('.nvmrc');
      expect(desc.value).not.toMatch(/\d/);
    }
  });
});
