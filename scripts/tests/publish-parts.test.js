/**
 * scripts/tests/publish-parts.test.js
 *
 * Tests for scripts/lib/publish-parts.js — selection layer: registry, counts,
 * `--parts` parsing, remembered selection and resolvePublishSelection().
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  PUBLISH_PARTS,
  PUBLISH_PART_IDS,
  DEFAULT_CLI_STATE_FILE,
  countPublishParts,
  formatPartLabel,
  parsePartsArg,
  skillScopeForParts,
  loadPublishSelection,
  savePublishSelection,
  resolvePublishSelection,
  planSkillsRun,
  parseSkillsRunArgs,
  planPublishRun,
  executePublishPlan,
  runPublishAction,
} from '../lib/publish-parts.js';
import { listPersonaMetaFiles } from '../lib/name-mapping.js';
import { loadSkillCatalog } from '../lib/skill-catalog.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ALL = ['personas', 'skills-global', 'skills-local'];

let tmp;
beforeEach(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-parts-test-')); });
afterEach(() => { fs.rmSync(tmp, { recursive: true, force: true }); });

function write(rel, content = '') {
  const file = path.join(tmp, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
}

function makeTree() {
  write('personas/ledger/src/meta/1-a.yaml', 'name: A\n');
  write('personas/standalone/src/meta/b.yaml', 'name: B\n');
  write('skills/meta/g1.yaml', 'name: g1\nscope: global\n');
  write('skills/meta/l1.yaml', 'name: l1\n');
  write('skills/meta/l2.yaml', 'name: l2\nscope: local\n');
  for (const s of ['g1', 'l1', 'l2']) write(`skills/src/${s}.md`, '# x\n');
  return { personasDir: path.join(tmp, 'personas'), skillsDir: path.join(tmp, 'skills'), nameMappingPath: path.join(tmp, 'none.json') };
}

describe('registry', () => {
  it('is frozen, ordered and carries skill scopes', () => {
    expect(Object.isFrozen(PUBLISH_PARTS)).toBe(true);
    expect(PUBLISH_PARTS.every(p => Object.isFrozen(p))).toBe(true);
    expect(PUBLISH_PART_IDS).toEqual(ALL);
    expect(PUBLISH_PARTS.map(p => p.skillScope)).toEqual([undefined, 'global', 'local']);
  });

  it('describes destinations and exposes the state file name', () => {
    expect(PUBLISH_PARTS.map(p => p.desc)).toEqual([
      'VS Code and Claude Code agent folders',
      '~/.copilot/skills and ~/.claude/skills',
      '.github/skills and .claude/skills in this repository',
    ]);
    expect(DEFAULT_CLI_STATE_FILE).toBe('.cli-state.json');
  });

  it('formats labels with counts', () => {
    expect(formatPartLabel(PUBLISH_PARTS[0], 45)).toBe('Personas (45)');
    expect(formatPartLabel(PUBLISH_PARTS[2], 4)).toBe('Skills - Local (4)');
  });
});

describe('countPublishParts()', () => {
  it('counts a temporary tree', () => {
    expect(countPublishParts(makeTree())).toEqual({ personas: 2, 'skills-global': 1, 'skills-local': 2 });
  });

  it('matches the real tree without needing name-mapping.json', () => {
    const personasDir = path.join(REPO, 'personas');
    const skillsDir = path.join(REPO, 'skills');
    const catalog = loadSkillCatalog({ skillsDir, nameMappingPath: path.join(tmp, 'absent.json') });
    expect(countPublishParts({ personasDir, skillsDir, nameMappingPath: path.join(tmp, 'absent.json') })).toEqual({
      personas: listPersonaMetaFiles(personasDir).length,
      'skills-global': catalog.skills.filter(s => s.scope === 'global').length,
      'skills-local': catalog.skills.filter(s => s.scope === 'local').length,
    });
  });
});

describe('parsePartsArg()', () => {
  it('parses both flag forms, in registry order, deduplicated', () => {
    expect(parsePartsArg(['--parts', 'skills-local,personas,personas']).ids).toEqual(['personas', 'skills-local']);
    expect(parsePartsArg(['--parts=skills-global']).ids).toEqual(['skills-global']);
  });

  it('expands all and keeps other args in rest', () => {
    const r = parsePartsArg(['--dry-run', '--parts', 'all', 'x']);
    expect(r.ids).toEqual(ALL);
    expect(r.rest).toEqual(['--dry-run', 'x']);
  });

  it('returns null ids without the flag', () => {
    expect(parsePartsArg(['--dry-run'])).toEqual({ ids: null, rest: ['--dry-run'] });
  });

  it('reports empty and unknown values with the valid ids', () => {
    for (const args of [['--parts'], ['--parts='], ['--parts', '--dry-run'], ['--parts', 'bogus'], ['--parts=personas,bogus']]) {
      const r = parsePartsArg(args);
      expect(r.error).toContain('Valid parts: personas, skills-global, skills-local, all.');
    }
    expect(parsePartsArg(['--parts', 'bogus']).error).toContain('bogus');
  });
});

describe('skillScopeForParts()', () => {
  it('maps selections to a scope', () => {
    expect(skillScopeForParts(ALL)).toBe('all');
    expect(skillScopeForParts(['skills-global'])).toBe('global');
    expect(skillScopeForParts(['personas', 'skills-local'])).toBe('local');
    expect(skillScopeForParts(['personas'])).toBeNull();
  });
});

describe('load/savePublishSelection()', () => {
  it('returns all ids for a missing file', () => {
    expect(loadPublishSelection(path.join(tmp, 'nope.json'))).toEqual({ ids: ALL });
  });

  it('warns for an unparsable file and for one with no known id', () => {
    const bad = write('bad.json', '{nope');
    expect(loadPublishSelection(bad).ids).toEqual(ALL);
    expect(loadPublishSelection(bad).warning).toBeTruthy();
    const none = write('none.json', JSON.stringify({ publish: { parts: ['x'] } }));
    expect(loadPublishSelection(none).ids).toEqual(ALL);
    expect(loadPublishSelection(none).warning).toBeTruthy();
  });

  it('drops unknown ids and keeps a valid selection', () => {
    const mixed = write('mixed.json', JSON.stringify({ publish: { parts: ['skills-local', 'x', 'personas'] } }));
    expect(loadPublishSelection(mixed)).toEqual({ ids: ['personas', 'skills-local'] });
  });

  it('saves the documented shape and preserves other keys', () => {
    const file = write('state.json', JSON.stringify({ other: { a: 1 } }));
    savePublishSelection(file, ['skills-local', 'personas']);
    expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual({ other: { a: 1 }, publish: { parts: ['personas', 'skills-local'] } });
    expect(loadPublishSelection(file).ids).toEqual(['personas', 'skills-local']);
  });

  it('creates a missing file and replaces an unparsable one', () => {
    const fresh = path.join(tmp, 'sub', 's.json');
    savePublishSelection(fresh, ['personas']);
    expect(JSON.parse(fs.readFileSync(fresh, 'utf8'))).toEqual({ publish: { parts: ['personas'] } });
    const bad = write('bad.json', '{nope');
    savePublishSelection(bad, ['skills-global']);
    expect(JSON.parse(fs.readFileSync(bad, 'utf8'))).toEqual({ publish: { parts: ['skills-global'] } });
  });
});

describe('resolvePublishSelection()', () => {
  const counts = { personas: 2, 'skills-global': 1, 'skills-local': 3 };
  const noPrompt = () => { throw new Error('prompt must not be called'); };

  it('with --parts never prompts or touches the state file, in TTY and non-TTY', async () => {
    const planted = write('state.json', JSON.stringify({ publish: { parts: ['personas'] } }));
    const before = fs.readFileSync(planted, 'utf8');
    for (const isTTY of [true, false]) {
      const r = await resolvePublishSelection({ args: ['--parts', 'skills-local', '--x'], isTTY, prompt: noPrompt, statePath: planted, counts });
      expect(r).toEqual({ ids: ['skills-local'], rest: ['--x'], source: 'flag' });
    }
    expect(fs.readFileSync(planted, 'utf8')).toBe(before);
    const missing = path.join(tmp, 'never.json');
    await resolvePublishSelection({ args: ['--parts', 'all'], isTTY: true, prompt: noPrompt, statePath: missing, counts });
    expect(fs.existsSync(missing)).toBe(false);
  });

  it('errors on a bad --parts value without prompting', async () => {
    const r = await resolvePublishSelection({ args: ['--parts', 'zzz'], isTTY: true, prompt: noPrompt, statePath: path.join(tmp, 's.json'), counts });
    expect(r.ids).toEqual([]);
    expect(r.error).toContain('zzz');
  });

  it('requires --parts in a non-TTY and ignores the stored selection', async () => {
    const planted = write('state.json', JSON.stringify({ publish: { parts: ['personas'] } }));
    const before = fs.readFileSync(planted, 'utf8');
    const r = await resolvePublishSelection({ args: [], isTTY: false, prompt: noPrompt, statePath: planted, counts });
    expect(r.ids).toEqual([]);
    expect(r.source).toBeNull();
    expect(r.error).toBe('--parts is required in a non-interactive shell. Valid parts: personas, skills-global, skills-local, all.');
    expect(fs.readFileSync(planted, 'utf8')).toBe(before);
  });

  it('prompts in a TTY with all checked on first use and saves a confirmed selection', async () => {
    const statePath = path.join(tmp, 's.json');
    let seen;
    const r = await resolvePublishSelection({
      args: [], isTTY: true, statePath, counts,
      prompt: (items) => { seen = items; return ['skills-local', 'personas']; },
    });
    expect(seen.map(i => i.label)).toEqual(['Personas (2)', 'Skills - Global (1)', 'Skills - Local (3)']);
    expect(seen.map(i => i.id)).toEqual(ALL);
    expect(seen.every(i => i.checked && i.desc)).toBe(true);
    expect(r).toMatchObject({ ids: ['personas', 'skills-local'], source: 'prompt' });
    expect(loadPublishSelection(statePath).ids).toEqual(['personas', 'skills-local']);
  });

  it('pre-checks from the stored selection', async () => {
    const statePath = write('s.json', JSON.stringify({ publish: { parts: ['skills-global'] } }));
    let seen;
    await resolvePublishSelection({ args: [], isTTY: true, statePath, counts, prompt: (items) => { seen = items; return null; } });
    expect(seen.map(i => i.checked)).toEqual([false, true, false]);
  });

  it('reports empty confirm and null cancel as cancelled without saving', async () => {
    const statePath = path.join(tmp, 's.json');
    for (const answer of [[], null]) {
      const r = await resolvePublishSelection({ args: [], isTTY: true, statePath, counts, prompt: async () => answer });
      expect(r).toMatchObject({ ids: [], source: null, cancelled: true });
    }
    expect(fs.existsSync(statePath)).toBe(false);
  });
});

describe('parseSkillsRunArgs()', () => {
  it('reads --scope in both forms and the boolean flags', () => {
    expect(parseSkillsRunArgs(['--scope', 'local', '--dry-run', '--strict', '--check']))
      .toEqual({ scope: 'local', dryRun: true, strict: true, check: true });
    expect(parseSkillsRunArgs(['--scope=global'])).toEqual({ scope: 'global', dryRun: false, strict: false, check: false });
    expect(parseSkillsRunArgs([]).scope).toBeUndefined();
  });

  it('passes an unknown scope value through unvalidated', () => {
    expect(parseSkillsRunArgs(['--scope', 'project']).scope).toBe('project');
    expect(parseSkillsRunArgs(['--scope=bogus']).scope).toBe('bogus');
  });
});

describe('planSkillsRun()', () => {
  it('builds then publishes, with the flags mapped', () => {
    expect(planSkillsRun({ scope: 'local' })).toEqual([
      { script: 'build-skills.js', args: [] },
      { script: 'publish-skills.js', args: ['--scope', 'local'] },
    ]);
    expect(planSkillsRun({ scope: 'all', dryRun: true, strict: true })).toEqual([
      { script: 'build-skills.js', args: ['--dry-run', '--strict'] },
      { script: 'publish-skills.js', args: ['--scope', 'all', '--dry-run'] },
    ]);
    expect(planSkillsRun({})[1].args).toEqual([]);
  });

  it('never gives the build --dry-run in check mode', () => {
    const [build, publish] = planSkillsRun({ scope: 'local', check: true, dryRun: true });
    expect(build.args).toEqual([]);
    expect(publish.args).toEqual(['--scope', 'local', '--check']);
  });
});

describe('planPublishRun()', () => {
  it('puts personas first with only the persona flags, then the mapped skills sequence', () => {
    const args = ['--dry-run', '--target', 'vscode', '--custom-path', '/x', '--strict', '--scope', 'global'];
    expect(planPublishRun(ALL, args)).toEqual([
      { script: 'sync-personas.js', args: ['--dry-run', '--target', 'vscode', '--custom-path', '/x'] },
      { script: 'build-skills.js', args: ['--dry-run', '--strict'] },
      { script: 'publish-skills.js', args: ['--scope', 'all', '--dry-run'] },
    ]);
  });

  it('maps each skill part to its scope and omits unselected parts', () => {
    expect(planPublishRun(['skills-local'], [])).toEqual(planSkillsRun({ scope: 'local' }));
    expect(planPublishRun(['skills-global'], [])).toEqual(planSkillsRun({ scope: 'global' }));
    expect(planPublishRun(['personas'], ['--strict'])).toEqual([{ script: 'sync-personas.js', args: [] }]);
    expect(planPublishRun([], ['--dry-run'])).toEqual([]);
  });

  it('keeps --strict, --target and --custom-path out of the other script', () => {
    const plan = planPublishRun(['skills-local'], ['--target', 'claude-code', '--custom-path', '/x', '--strict']);
    expect(plan.flatMap(e => e.args)).not.toContain('--target');
    expect(plan.flatMap(e => e.args)).not.toContain('--custom-path');
    expect(plan[0].args).toEqual(['--strict']);
  });
});

describe('executePublishPlan()', () => {
  const entries = [
    { script: 'a.js', args: ['--x'] },
    { script: 'b.js', args: [] },
    { script: 'c.js', args: ['--y'] },
  ];

  it('runs entries in order through runScript with scriptsDir-joined paths', () => {
    const calls = [];
    const code = executePublishPlan(entries, { runScript: (...c) => { calls.push(c); return 0; }, cwd: '/cwd', scriptsDir: '/s' });
    expect(code).toBe(0);
    expect(calls).toEqual([
      ['node', [path.join('/s', 'a.js'), '--x'], { cwd: '/cwd' }],
      ['node', [path.join('/s', 'b.js')], { cwd: '/cwd' }],
      ['node', [path.join('/s', 'c.js'), '--y'], { cwd: '/cwd' }],
    ]);
  });

  it('stops after the first non-zero code and returns it', () => {
    const calls = [];
    const code = executePublishPlan(entries, { runScript: (_c, a) => { calls.push(a[0]); return calls.length === 2 ? 7 : 0; }, cwd: '/c', scriptsDir: '/s' });
    expect(code).toBe(7);
    expect(calls).toHaveLength(2);
  });

  it('defaults scriptsDir to the repository scripts directory', () => {
    const calls = [];
    executePublishPlan([{ script: 'a.js', args: [] }], { runScript: (_c, a) => { calls.push(a[0]); return 0; }, cwd: '/c' });
    expect(calls[0]).toBe(path.join(REPO, 'scripts', 'a.js'));
  });
});

describe('runPublishAction()', () => {
  const counts = { personas: 2, 'skills-global': 1, 'skills-local': 3 };

  function setup(overrides = {}) {
    const calls = [];
    const logs = [];
    const options = {
      args: [], isTTY: false, counts, cwd: '/cwd', scriptsDir: '/s',
      statePath: path.join(tmp, 'state.json'),
      prompt: () => { throw new Error('prompt must not be called'); },
      runScript: (_c, a) => { calls.push(path.basename(a[0])); return 0; },
      log: (m) => logs.push(m),
      ...overrides,
    };
    return { options, calls, logs };
  }

  it('returns 1, logs the valid ids and runs nothing on a flag error', async () => {
    const { options, calls, logs } = setup({ args: ['--parts', 'zzz'] });
    expect(await runPublishAction(options)).toEqual({ exitCode: 1, promptShown: false });
    expect(calls).toEqual([]);
    expect(logs.join('\n')).toContain('personas, skills-global, skills-local, all');
  });

  it('returns 1 without calling runScript in a non-TTY without --parts', async () => {
    const { options, calls, logs } = setup();
    expect(await runPublishAction(options)).toEqual({ exitCode: 1, promptShown: false });
    expect(calls).toEqual([]);
    expect(logs.join('\n')).toContain('--parts is required');
  });

  it.each([
    ['an empty confirm', [], 'Nothing selected — nothing published.'],
    ['a cancel', null, 'Cancelled — nothing published.'],
  ])('%s runs nothing and leaves the state file unchanged', async (_name, answer, message) => {
    const statePath = write('state.json', JSON.stringify({ publish: { parts: ['personas'] } }));
    const before = fs.readFileSync(statePath, 'utf8');
    const { options, calls, logs } = setup({ isTTY: true, statePath, prompt: async () => answer });
    expect(await runPublishAction(options)).toEqual({ exitCode: 0, promptShown: true });
    expect(calls).toEqual([]);
    expect(logs).toContain(message);
    expect(fs.readFileSync(statePath, 'utf8')).toBe(before);
  });

  it('runs the planned scripts for a prompted selection', async () => {
    const { options, calls } = setup({ isTTY: true, prompt: async () => ['personas', 'skills-local'] });
    expect(await runPublishAction(options)).toEqual({ exitCode: 0, promptShown: true });
    expect(calls).toEqual(['sync-personas.js', 'build-skills.js', 'publish-skills.js']);
  });

  it('runs --parts selections without a prompt, in a TTY too', async () => {
    for (const isTTY of [true, false]) {
      const { options, calls } = setup({ isTTY, args: ['--parts', 'personas', '--dry-run'] });
      expect(await runPublishAction(options)).toEqual({ exitCode: 0, promptShown: false });
      expect(calls).toEqual(['sync-personas.js']);
    }
  });

  it('returns the failing code and never runs the third script', async () => {
    const calls = [];
    const { options } = setup({
      args: ['--parts', 'all'],
      runScript: (_c, a) => { calls.push(path.basename(a[0])); return calls.length === 2 ? 3 : 0; },
    });
    expect(await runPublishAction(options)).toEqual({ exitCode: 3, promptShown: false });
    expect(calls).toEqual(['sync-personas.js', 'build-skills.js']);
  });

  it('logs a stored-selection warning', async () => {
    const statePath = write('state.json', '{ not json');
    const { options, logs } = setup({ isTTY: true, statePath, prompt: async () => null });
    await runPublishAction(options);
    expect(logs.some(m => m.includes('Could not read'))).toBe(true);
  });
});

describe('publish-parts.js source', () => {
  it('has no process.exit and no waitForKey call', () => {
    const source = fs.readFileSync(path.join(REPO, 'scripts', 'lib', 'publish-parts.js'), 'utf8');
    expect(source).not.toContain('process.exit');
    expect(source).not.toContain('waitForKey');
  });
});
