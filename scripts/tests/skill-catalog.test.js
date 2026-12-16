/**
 * scripts/tests/skill-catalog.test.js
 *
 * Unit tests for scripts/lib/skill-catalog.js. All fixtures live in temp
 * directories, so the suite needs neither personas/name-mapping.json nor dist/.
 */

import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  loadSkillCatalog,
  catalogCheckDescriptors,
  SKILL_SCOPES,
  DEFAULT_SKILL_SCOPE,
} from '../lib/skill-catalog.js';
import { runBuildChecks } from '../lib/build-checks.js';
import { nameMappingPath } from '../lib/name-mapping.js';

let tmpDirs = [];
afterEach(() => {
  for (const d of tmpDirs) fs.rmSync(d, { recursive: true, force: true });
  tmpDirs = [];
});

function makeFixture(skills, mapping) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-catalog-test-'));
  tmpDirs.push(dir);
  const skillsDir = path.join(dir, 'skills');
  fs.mkdirSync(path.join(skillsDir, 'meta'), { recursive: true });
  fs.mkdirSync(path.join(skillsDir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(skillsDir, 'meta', '_shared.yaml'), "default_version: '1.0.0'\n");
  for (const [slug, yaml] of Object.entries(skills)) {
    fs.writeFileSync(path.join(skillsDir, 'meta', `${slug}.yaml`), yaml);
    if (!yaml.includes('#nosrc')) fs.writeFileSync(path.join(skillsDir, 'src', `${slug}.md`), '# x\n');
  }
  const nameMappingPath = path.join(dir, 'name-mapping.json');
  if (mapping) fs.writeFileSync(nameMappingPath, JSON.stringify(mapping));
  return { skillsDir, nameMappingPath };
}

const mappingWith = (...names) => names.map(n => ({ claude_code: { agent_name: n } }));

describe('loadSkillCatalog() — scope', () => {
  it('exposes the valid scopes and the local default', () => {
    expect(SKILL_SCOPES).toEqual(['local', 'global']);
    expect(DEFAULT_SKILL_SCOPE).toBe('local');
  });

  it('defaults an omitted scope to local and accepts local and global', () => {
    const opts = makeFixture({
      a: 'name: a\n',
      b: 'name: b\nscope: global\n',
      c: 'name: c\nscope: local\n',
    }, mappingWith());
    const { skills, errors } = loadSkillCatalog(opts);
    expect(errors).toEqual([]);
    expect(skills.map(s => [s.slug, s.scope])).toEqual([['a', 'local'], ['b', 'global'], ['c', 'local']]);
  });

  it('rejects other scope values naming file, value and valid values', () => {
    const opts = makeFixture({ a: 'name: a\nscope: project\n' }, mappingWith());
    const { errors } = loadSkillCatalog(opts);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('a.yaml');
    expect(errors[0]).toContain('project');
    expect(errors[0]).toContain('local, global');
  });

  it('parses quoted values with trailing comments', () => {
    const opts = makeFixture({ a: 'name: a\nscope: "global" # why\n' }, mappingWith());
    expect(loadSkillCatalog(opts).skills[0].scope).toBe('global');
  });
});

describe('loadSkillCatalog() — name and source', () => {
  it('errors on a name that differs from the file stem', () => {
    const opts = makeFixture({ a: 'name: other\n' }, mappingWith());
    expect(loadSkillCatalog(opts).errors.join('\n')).toContain('does not match');
  });

  it('errors on a missing source file', () => {
    const opts = makeFixture({ a: 'name: a\n#nosrc\n' }, mappingWith());
    expect(loadSkillCatalog(opts).errors.join('\n')).toContain('skills/src/a.md');
  });

  it('ignores underscore-prefixed files and sorts by slug', () => {
    const opts = makeFixture({ z: 'name: z\n', m: 'name: m\n' }, mappingWith());
    expect(loadSkillCatalog(opts).skills.map(s => s.slug)).toEqual(['m', 'z']);
  });
});

describe('loadSkillCatalog() — agent references', () => {
  it('warns about an unknown agent and not about a known one', () => {
    const opts = makeFixture({
      a: 'name: a\nagent: ghost\n',
      b: 'name: b\nagent: real\n',
    }, mappingWith('real'));
    const { warnings, notes } = loadSkillCatalog(opts);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('ghost');
    expect(notes).toEqual([]);
  });

  it('records exactly one note and no warnings when the mapping is missing', () => {
    const opts = makeFixture({ a: 'name: a\nagent: ghost\n', b: 'name: b\nagent: x\n' });
    const { warnings, notes } = loadSkillCatalog(opts);
    expect(warnings).toEqual([]);
    expect(notes).toHaveLength(1);
  });
});

describe('catalogCheckDescriptors()', () => {
  it('reports counts and headings through runBuildChecks()', async () => {
    const opts = makeFixture({
      a: 'name: a\nscope: bad\nagent: ghost\n',
    }, mappingWith('real'));
    const catalog = loadSkillCatalog(opts);
    const descriptors = catalogCheckDescriptors(catalog);
    expect(descriptors.map(d => [d.id, d.severity])).toEqual([
      ['skill-catalog', 'error'],
      ['skill-agent-refs', 'warn'],
    ]);

    const out = [];
    const io = { log: m => out.push(m), warn: m => out.push(m), error: m => out.push(m) };
    const result = await runBuildChecks(descriptors, io);
    expect(result).toEqual({ errorCount: catalog.errors.length, warningCount: catalog.warnings.length });
    expect(out.join('\n')).toContain('[ERROR] Skill metadata:');
    expect(out.join('\n')).toContain('[WARN] Skill agent references:');
  });

  it('does not count the skipped-check note as a warning', async () => {
    const catalog = loadSkillCatalog(makeFixture({ a: 'name: a\nagent: ghost\n' }));
    const result = await runBuildChecks(catalogCheckDescriptors(catalog), { log() {}, warn() {}, error() {} });
    expect(result).toEqual({ errorCount: 0, warningCount: 0 });
    expect(catalog.notes).toHaveLength(1);
  });
});

describe('loadSkillCatalog on the real skills/ directory', () => {
  const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');

  it('resolves insights-pr-review to global and the other four skills to local', () => {
    const catalog = loadSkillCatalog({ skillsDir: path.join(REPO, 'skills') });
    expect(catalog.errors).toEqual([]);
    const scopes = Object.fromEntries(catalog.skills.map(s => [s.slug, s.scope]));
    expect(scopes).toEqual({
      'insights-audit-persona': 'local',
      'insights-changelog': 'local',
      'insights-changelog-archive': 'local',
      'insights-pr-review': 'global',
      'release-check': 'local',
    });
  });

  it('defaults the name mapping path to nameMappingPath() of the real personas/ directory', () => {
    const defaulted = loadSkillCatalog();
    const explicit = loadSkillCatalog({ nameMappingPath: nameMappingPath(path.join(REPO, 'personas')) });
    expect(defaulted).toEqual(explicit);
  });
});
