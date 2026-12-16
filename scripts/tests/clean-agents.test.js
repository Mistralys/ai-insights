/**
 * scripts/tests/clean-agents.test.js
 *
 * Tests for scripts/lib/clean-agents.js (selection logic of `clean-agents`),
 * the cmdCleanAgents wiring in scripts/cli.js, and a non-TTY subprocess run.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import {
  collectCleanTargets,
  buildCleanPromptItems,
  selectCleanTargets,
  formatFileCount,
} from '../lib/clean-agents.js';
import { getPublishLocations } from '../publish-locations.js';

const SCRIPTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let tmp;
beforeEach(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clean-agents-test-')); });
afterEach(() => { fs.rmSync(tmp, { recursive: true, force: true }); });

function locations() {
  const a = path.join(tmp, 'a');
  const b = path.join(tmp, 'b');
  const c = path.join(tmp, 'missing');
  fs.mkdirSync(a, { recursive: true }); fs.mkdirSync(b, { recursive: true });
  fs.writeFileSync(path.join(a, 'one.agent.md'), '');
  fs.writeFileSync(path.join(a, 'two.agent.md'), '');
  fs.writeFileSync(path.join(a, 'ignored.txt'), '');
  return [
    { id: 'loc-a', label: 'A', dir: a, filter: f => f.endsWith('.agent.md') },
    { id: 'loc-b', label: 'B', dir: b, filter: f => f.endsWith('.md') },
    { id: 'loc-c', label: 'C', dir: c, filter: () => true },
  ];
}

describe('formatFileCount()', () => {
  it('handles singular and plural', () => {
    expect(formatFileCount(1)).toBe('1 file');
    expect(formatFileCount(0)).toBe('0 files');
    expect(formatFileCount(3)).toBe('3 files');
  });
});

describe('collectCleanTargets()', () => {
  it('keeps ids, filters files, treats a missing dir as empty and does not mutate input', () => {
    const locs = locations();
    const snapshot = JSON.stringify(locs.map(l => Object.keys(l)));
    const targets = collectCleanTargets(locs);
    expect(targets.map(t => t.id)).toEqual(['loc-a', 'loc-b', 'loc-c']);
    expect(targets[0].files.sort()).toEqual(['one.agent.md', 'two.agent.md']);
    expect(targets[1].files).toEqual([]);
    expect(targets[2].files).toEqual([]);
    expect(JSON.stringify(locs.map(l => Object.keys(l)))).toBe(snapshot);
    expect(locs[0].files).toBeUndefined();
  });
});

describe('buildCleanPromptItems()', () => {
  it('builds unchecked items with dir, tag and order', () => {
    const items = buildCleanPromptItems(collectCleanTargets(locations()));
    expect(items.map(i => i.id)).toEqual(['loc-a', 'loc-b', 'loc-c']);
    expect(items.map(i => i.tag)).toEqual(['(2 files)', '(empty)', '(empty)']);
    expect(items.every(i => i.checked === false)).toBe(true);
    expect(items[0].desc).toBe(path.join(tmp, 'a'));
  });

  it('uses the real location ids', () => {
    const items = buildCleanPromptItems(collectCleanTargets(getPublishLocations()));
    expect(items.map(i => i.id)).toEqual(['vscode-agents', 'claude-code-agents']);
  });
});

describe('selectCleanTargets()', () => {
  it('returns non-empty chosen targets in location order and drops empty/unknown ids', () => {
    const targets = collectCleanTargets(locations());
    fs.writeFileSync(path.join(tmp, 'b', 'x.md'), '');
    const withB = collectCleanTargets(locations());
    expect(selectCleanTargets(['loc-b', 'loc-a', 'nope', 'loc-c'], withB).map(t => t.id)).toEqual(['loc-a', 'loc-b']);
    expect(selectCleanTargets(['loc-b', 'loc-c'], targets)).toEqual([]);
    expect(selectCleanTargets([], targets)).toEqual([]);
  });
});

describe('cmdCleanAgents wiring (source text)', () => {
  const cli = fs.readFileSync(path.join(SCRIPTS, 'cli.js'), 'utf8');

  it('uses the checkbox prompt and selectCleanTargets, not the numbered prompt', () => {
    expect(cli).toContain('runCheckboxPrompt');
    expect(cli).toContain('selectCleanTargets(');
    expect(cli).not.toContain('Enter numbers separated by commas');
    expect(cli).toContain('function askCleanInput');
    expect(cli).toContain("id:           'clean-agents'");
    expect(cli).toContain("'clean-agents --force'");
  });
});

describe('clean-agents subprocess without a TTY', () => {
  it('deletes nothing and names --force', () => {
    const home = path.join(tmp, 'home');
    const copilot = path.join(tmp, 'copilot');
    const planted = [
      path.join(home, '.claude', 'agents', 'planted.md'),
      path.join(copilot, 'agents', 'planted.agent.md'),
    ];
    for (const f of planted) {
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, 'x');
    }
    const result = spawnSync(process.execPath, [path.join(SCRIPTS, 'cli.js'), 'clean-agents'], {
      encoding: 'utf8',
      input: '',
      env: { ...process.env, HOME: home, USERPROFILE: home, COPILOT_HOME: copilot },
    });
    expect(result.status).toBe(0);
    expect(result.stdout + result.stderr).toContain('--force');
    for (const f of planted) expect(fs.existsSync(f)).toBe(true);
  });
});
