/**
 * scripts/tests/skill-publish.test.js
 *
 * Unit tests for scripts/lib/skill-publish.js. Every root is a temporary
 * directory: the real home directories, .github/skills/ and .claude/skills/
 * are never read or written.
 */

import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  GENERATED_MARKER_PREFIX,
  planSkillDeployments,
  checkSkillDeployments,
  applySkillDeployments,
  findLocalOrphans,
  findShadowedSkills,
} from '../lib/skill-publish.js';

let tmpDirs = [];
afterEach(() => {
  for (const d of tmpDirs) fs.rmSync(d, { recursive: true, force: true });
  tmpDirs = [];
});

function makeRoots() {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'skill-publish-test-')));
  tmpDirs.push(base);
  const repoRoot = path.join(base, 'repo');
  const homeDirs = { vscode: path.join(base, 'home', '.copilot', 'skills'), claude: path.join(base, 'home', '.claude', 'skills') };
  fs.mkdirSync(repoRoot, { recursive: true });
  return { repoRoot, homeDirs };
}

const marker = slug => `${GENERATED_MARKER_PREFIX}${slug}.md by scripts/build-skills.js. -->`;
const built = (slug, { withMarker = true } = {}) => ({
  stem: slug,
  content: `---\nname: ${slug}\n---\n${withMarker ? marker(slug) + '\n' : ''}Body of ${slug}\n`,
});

const catalog = {
  skills: [
    { slug: 'alpha', name: 'alpha', scope: 'local' },
    { slug: 'beta', name: 'beta', scope: 'global' },
  ],
};
const builtFiles = {
  vscode: [built('alpha'), built('beta')],
  claude: [built('alpha'), built('beta')],
};

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

describe('planSkillDeployments', () => {
  it('routes local skills to the repo root and global skills to the home dirs, never crossing', () => {
    const { repoRoot, homeDirs } = makeRoots();
    const plan = planSkillDeployments({ builtFiles, catalog, repoRoot, homeDirs });
    const dest = (slug, ide) => plan.find(p => p.slug === slug && p.ide === ide).destFile;

    expect(dest('alpha', 'vscode')).toBe(path.join(repoRoot, '.github', 'skills', 'alpha', 'SKILL.md'));
    expect(dest('alpha', 'claude')).toBe(path.join(repoRoot, '.claude', 'skills', 'alpha', 'SKILL.md'));
    expect(dest('beta', 'vscode')).toBe(path.join(homeDirs.vscode, 'beta', 'SKILL.md'));
    expect(dest('beta', 'claude')).toBe(path.join(homeDirs.claude, 'beta', 'SKILL.md'));
    expect(plan).toHaveLength(4);
    expect(plan.find(p => p.slug === 'alpha').scope).toBe('local');
    expect(plan.find(p => p.slug === 'beta').scope).toBe('global');
  });

  it('restricts the plan with scopeFilter and yields an empty plan when nothing matches', () => {
    const { repoRoot, homeDirs } = makeRoots();
    const local = planSkillDeployments({ builtFiles, catalog, repoRoot, homeDirs, scopeFilter: 'local' });
    expect(local.every(p => p.scope === 'local')).toBe(true);
    expect(local).toHaveLength(2);

    const onlyLocalCatalog = { skills: [catalog.skills[0]] };
    const onlyLocalBuilt = { vscode: [built('alpha')], claude: [built('alpha')] };
    expect(planSkillDeployments({ builtFiles: onlyLocalBuilt, catalog: onlyLocalCatalog, repoRoot, homeDirs, scopeFilter: 'global' })).toEqual([]);
  });

  it('throws when a built stem has no catalog entry', () => {
    const { repoRoot, homeDirs } = makeRoots();
    const files = { vscode: [built('ghost')], claude: [] };
    expect(() => planSkillDeployments({ builtFiles: files, catalog, repoRoot, homeDirs }))
      .toThrow('rebuild: no metadata for built skill ghost');
  });

  it('rejects a catalog slug that would escape its directory', () => {
    const { repoRoot, homeDirs } = makeRoots();
    const evil = { skills: [{ slug: '..', name: '..', scope: 'local' }] };
    expect(() => planSkillDeployments({ builtFiles: { vscode: [built('..')] }, catalog: evil, repoRoot, homeDirs }))
      .toThrow(/unsafe skill slug/);
  });

  it('keeps the marker on the first line after the frontmatter and injects it when missing', () => {
    const { repoRoot, homeDirs } = makeRoots();
    const files = { vscode: [built('alpha'), ], claude: [built('alpha', { withMarker: false })] };
    const plan = planSkillDeployments({ builtFiles: files, catalog, repoRoot, homeDirs });

    for (const entry of plan) {
      const lines = entry.content.split('\n');
      expect(lines[3].startsWith(GENERATED_MARKER_PREFIX)).toBe(true);
      expect(lines[4]).toBe('Body of alpha');
    }
    expect(plan.find(p => p.ide === 'vscode').content).toBe(files.vscode[0].content);
  });
});

describe('applySkillDeployments', () => {
  it('clears each stem directory, writes SKILL.md and preserves siblings', () => {
    const { repoRoot, homeDirs } = makeRoots();
    const plan = planSkillDeployments({ builtFiles, catalog, repoRoot, homeDirs, scopeFilter: 'local' });
    const stem = path.join(repoRoot, '.github', 'skills', 'alpha');
    write(path.join(stem, 'extra.txt'), 'leftover');
    write(path.join(repoRoot, '.github', 'skills', 'hand-written', 'SKILL.md'), 'mine');

    const result = applySkillDeployments(plan);

    expect(result.errors).toEqual([]);
    expect(result.applied).toHaveLength(2);
    expect(fs.existsSync(path.join(stem, 'extra.txt'))).toBe(false);
    expect(fs.readFileSync(path.join(stem, 'SKILL.md'), 'utf8')).toBe(plan[0].content);
    expect(fs.readFileSync(path.join(repoRoot, '.github', 'skills', 'hand-written', 'SKILL.md'), 'utf8')).toBe('mine');
  });

  it('writes nothing under dryRun', () => {
    const { repoRoot, homeDirs } = makeRoots();
    const plan = planSkillDeployments({ builtFiles, catalog, repoRoot, homeDirs });
    const result = applySkillDeployments(plan, { dryRun: true });

    expect(result.applied).toHaveLength(plan.length);
    expect(fs.existsSync(path.join(repoRoot, '.github'))).toBe(false);
    expect(fs.existsSync(path.join(repoRoot, '.claude'))).toBe(false);
    expect(fs.existsSync(homeDirs.vscode)).toBe(false);
  });

  it('records a failing entry and continues with the rest', () => {
    const { repoRoot, homeDirs } = makeRoots();
    const plan = planSkillDeployments({ builtFiles, catalog, repoRoot, homeDirs, scopeFilter: 'local' });
    // A file where the skills root must be a directory makes the first entry fail.
    write(path.join(repoRoot, '.github', 'skills'), 'not a directory');

    const result = applySkillDeployments(plan);

    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain('vscode / alpha');
    expect(result.applied).toHaveLength(1);
    expect(result.applied[0].ide).toBe('claude');
  });
});

describe('findLocalOrphans', () => {
  it('returns marker-bearing directories whose slug is no longer local, including a slug moved to global', () => {
    const { repoRoot } = makeRoots();
    write(path.join(repoRoot, '.github', 'skills', 'alpha', 'SKILL.md'), built('alpha').content);
    write(path.join(repoRoot, '.github', 'skills', 'removed', 'SKILL.md'), built('removed').content);
    write(path.join(repoRoot, '.claude', 'skills', 'beta', 'SKILL.md'), built('beta').content);

    const orphans = findLocalOrphans(catalog, repoRoot);

    expect(orphans.map(o => `${o.ide}:${o.slug}`).sort()).toEqual(['claude:beta', 'vscode:removed']);
    expect(orphans.find(o => o.slug === 'removed').dir).toBe(path.join(repoRoot, '.github', 'skills', 'removed'));
  });

  it('never returns a directory without the marker', () => {
    const { repoRoot } = makeRoots();
    write(path.join(repoRoot, '.github', 'skills', 'hand-written', 'SKILL.md'), built('hand-written', { withMarker: false }).content);
    write(path.join(repoRoot, '.claude', 'skills', 'no-file', 'readme.txt'), 'x');
    // The marker text elsewhere in the body does not count.
    write(path.join(repoRoot, '.claude', 'skills', 'quoted', 'SKILL.md'), `---\nname: quoted\n---\nIntro\n${marker('quoted')}\n`);

    expect(findLocalOrphans(catalog, repoRoot)).toEqual([]);
  });

  it('returns an empty list when the local roots do not exist', () => {
    const { repoRoot } = makeRoots();
    expect(findLocalOrphans(catalog, repoRoot)).toEqual([]);
  });
});

describe('findShadowedSkills', () => {
  it('reports a local slug present in a home dir without deleting it, and ignores global slugs', () => {
    const { homeDirs } = makeRoots();
    write(path.join(homeDirs.vscode, 'alpha', 'SKILL.md'), 'old');
    write(path.join(homeDirs.claude, 'beta', 'SKILL.md'), 'global copy');

    const shadowed = findShadowedSkills(catalog, homeDirs);

    expect(shadowed).toEqual([{ slug: 'alpha', ide: 'vscode', dir: path.join(homeDirs.vscode, 'alpha') }]);
    expect(fs.existsSync(path.join(homeDirs.vscode, 'alpha', 'SKILL.md'))).toBe(true);
  });
});

describe('checkSkillDeployments', () => {
  it('reports missing, stale and orphaned local files and writes nothing', () => {
    const { repoRoot, homeDirs } = makeRoots();
    const plan = planSkillDeployments({ builtFiles, catalog, repoRoot, homeDirs });
    write(path.join(repoRoot, '.github', 'skills', 'alpha', 'SKILL.md'), 'stale content');
    write(path.join(repoRoot, '.github', 'skills', 'removed', 'SKILL.md'), built('removed').content);

    const result = checkSkillDeployments(plan, { repoRoot, catalog });

    expect(result.ok).toBe(false);
    expect(result.stale).toEqual([path.join(repoRoot, '.github', 'skills', 'alpha', 'SKILL.md')]);
    expect(result.missing).toEqual([path.join(repoRoot, '.claude', 'skills', 'alpha', 'SKILL.md')]);
    expect(result.orphaned).toEqual([path.join(repoRoot, '.github', 'skills', 'removed')]);
    expect(fs.readFileSync(path.join(repoRoot, '.github', 'skills', 'alpha', 'SKILL.md'), 'utf8')).toBe('stale content');
    expect(fs.existsSync(path.join(repoRoot, '.claude'))).toBe(false);
    expect(fs.existsSync(homeDirs.vscode)).toBe(false);
  });

  it('is ok after an apply of the local plan, and ignores global entries', () => {
    const { repoRoot, homeDirs } = makeRoots();
    const plan = planSkillDeployments({ builtFiles, catalog, repoRoot, homeDirs });
    applySkillDeployments(plan.filter(p => p.scope === 'local'));

    expect(checkSkillDeployments(plan, { repoRoot, catalog })).toEqual({ ok: true, stale: [], missing: [], orphaned: [] });
  });
});
