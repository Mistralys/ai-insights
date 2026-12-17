/**
 * scripts/tests/publish-skills.test.js
 *
 * Subprocess tests for scripts/publish-skills.js: flags, exit codes and logging.
 * Two kinds of run:
 *   - against the real repository (invalid arguments, the empty-dist cases and
 *     the source-text check), after `build-skills.js` has produced `dist/`;
 *   - against a temporary tree (`PUBLISH_SKILLS_ROOT`, with `HOME` and
 *     `COPILOT_HOME` redirected) for everything that writes or lists output.
 * Real-set routing assertions belong to the later routing suite.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

import { SUBPROCESS_TEST_TIMEOUT_MS } from './helpers/timeouts.js';

const __dirname   = path.dirname(fileURLToPath(import.meta.url));
const ROOT        = path.resolve(__dirname, '..', '..');
const SCRIPT      = path.join(ROOT, 'scripts', 'publish-skills.js');
const BUILD       = path.join(ROOT, 'scripts', 'build-skills.js');
const DIST_VSCODE = path.join(ROOT, 'dist', 'vscode-skills');
const DIST_CLAUDE = path.join(ROOT, 'dist', 'claude-skills');

const MARKER = '<!-- Generated from skills/src/';

/**
 * @param {string[]} args
 * @param {Record<string, string>} [env]
 */
function run(args, env = {}) {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8',
    cwd: ROOT,
    env: { ...process.env, ...env },
  });
  return { exitCode: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

/**
 * Creates a temporary tree with the given skills built and cataloged.
 * @param {Record<string, 'local'|'global'>} skills slug -> scope
 * @returns {{ root: string, home: string, env: Record<string, string>, cleanup: () => void }}
 */
function makeTree(skills) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-skills-'));
  const root = path.join(base, 'repo');
  const home = path.join(base, 'home');
  for (const dir of ['skills/meta', 'skills/src', 'dist/vscode-skills', 'dist/claude-skills']) {
    fs.mkdirSync(path.join(root, dir), { recursive: true });
  }
  fs.mkdirSync(home, { recursive: true });

  for (const [slug, scope] of Object.entries(skills)) {
    fs.writeFileSync(path.join(root, 'skills/meta', `${slug}.yaml`), `name: ${slug}\nscope: ${scope}\n`);
    fs.writeFileSync(path.join(root, 'skills/src', `${slug}.md`), `# ${slug}\n`);
    for (const dist of ['vscode-skills', 'claude-skills']) {
      fs.writeFileSync(
        path.join(root, 'dist', dist, `${slug}.md`),
        `---\nname: ${slug}\n---\n${MARKER}${slug}.md by scripts/build-skills.js. -->\n# ${slug}\n`,
      );
    }
  }
  return {
    root,
    home,
    env: { PUBLISH_SKILLS_ROOT: root, HOME: home, COPILOT_HOME: path.join(home, '.copilot') },
    cleanup: () => fs.rmSync(base, { recursive: true, force: true }),
  };
}

/** @param {string} dir */
function snapshotMd(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.md')).map(f => ({ name: f, content: fs.readFileSync(path.join(dir, f), 'utf8') }));
}

/** @param {string} dir @param {{ name: string, content: string }[]} files */
function restoreMd(dir, files) {
  if (files.length === 0) return;
  fs.mkdirSync(dir, { recursive: true });
  for (const { name, content } of files) fs.writeFileSync(path.join(dir, name), content, 'utf8');
}

/** @param {string} dir */
function clearMd(dir) {
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.md'))) fs.unlinkSync(path.join(dir, f));
}

beforeAll(() => {
  const build = spawnSync(process.execPath, [BUILD], { encoding: 'utf8', cwd: ROOT });
  if (build.status !== 0) throw new Error(`build-skills.js failed:\n${build.stdout}\n${build.stderr}`);
}, SUBPROCESS_TEST_TIMEOUT_MS);

describe('publish-skills.js arguments', () => {
  it.each(['project', 'everything', ''])('rejects --scope "%s" naming the valid values', value => {
    const { exitCode, stderr } = run(['--scope', value]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('local, global, all');
  });

  it('rejects --check combined with a non-local scope', () => {
    for (const scope of ['global', 'all']) {
      const { exitCode, stderr } = run(['--check', '--scope', scope]);
      expect(exitCode).toBe(1);
      expect(stderr).toContain('--check');
    }
  });

  it('exits 1 on a catalog error naming the file, value and valid scopes, writing nothing', () => {
    const tree = makeTree({});
    try {
      fs.writeFileSync(path.join(tree.root, 'skills/meta/bad.yaml'), 'name: bad\nscope: project\n');
      fs.writeFileSync(path.join(tree.root, 'skills/src/bad.md'), '# bad\n');
      const { exitCode, stderr } = run([], tree.env);
      expect(exitCode).toBe(1);
      expect(stderr).toContain('[ERROR] Skill metadata:');
      expect(stderr).toContain('bad.yaml');
      expect(stderr).toContain('"project"');
      expect(stderr).toContain('local, global');
      expect(fs.existsSync(path.join(tree.root, '.github'))).toBe(false);
    } finally {
      tree.cleanup();
    }
  });

  it('reports catalog findings through runBuildChecks(catalogCheckDescriptors(', () => {
    const source = fs.readFileSync(SCRIPT, 'utf8');
    expect(source).toContain('runBuildChecks(catalogCheckDescriptors(');
  });
}, SUBPROCESS_TEST_TIMEOUT_MS);

describe('publish-skills.js on a temporary tree', () => {
  it('logs each planned deployment with scope and destination in --dry-run and writes nothing', () => {
    const tree = makeTree({ 'zz-local-skill': 'local', 'zz-global-skill': 'global' });
    try {
      const { exitCode, stdout } = run(['--dry-run'], tree.env);
      expect(exitCode).toBe(0);
      const localLine  = stdout.split('\n').find(l => l.includes('zz-local-skill') && l.includes('VS Code'));
      const globalLine = stdout.split('\n').find(l => l.includes('zz-global-skill') && l.includes('VS Code'));
      expect(localLine).toContain('local');
      expect(localLine).toContain(path.join(tree.root, '.github', 'skills', 'zz-local-skill', 'SKILL.md'));
      expect(globalLine).toContain('global');
      expect(globalLine).toContain(path.join(tree.home, '.copilot', 'skills', 'zz-global-skill', 'SKILL.md'));
      expect(fs.existsSync(path.join(tree.root, '.github'))).toBe(false);
      expect(fs.existsSync(path.join(tree.home, '.claude'))).toBe(false);
    } finally {
      tree.cleanup();
    }
  });

  it('logs each deployment on a real publish and routes by scope', () => {
    const tree = makeTree({ 'zz-local-skill': 'local', 'zz-global-skill': 'global' });
    try {
      const { exitCode, stdout } = run([], tree.env);
      expect(exitCode).toBe(0);
      expect(stdout).toMatch(/deployed \(local, Claude, zz-local-skill\)/);
      expect(stdout).toMatch(/deployed \(global, Claude, zz-global-skill\)/);
      expect(fs.existsSync(path.join(tree.root, '.claude/skills/zz-local-skill/SKILL.md'))).toBe(true);
      expect(fs.existsSync(path.join(tree.root, '.claude/skills/zz-global-skill'))).toBe(false);
      expect(fs.existsSync(path.join(tree.home, '.claude/skills/zz-global-skill/SKILL.md'))).toBe(true);
    } finally {
      tree.cleanup();
    }
  });

  it('--check passes on a freshly published tree, and lists stale, missing and orphaned files after drift', () => {
    const tree = makeTree({ 'zz-local-skill': 'local', 'zz-other-skill': 'local' });
    try {
      expect(run([], tree.env).exitCode).toBe(0);
      const ok = run(['--check'], tree.env);
      expect(ok.exitCode).toBe(0);

      const staleFile   = path.join(tree.root, '.github/skills/zz-local-skill/SKILL.md');
      const missingFile = path.join(tree.root, '.claude/skills/zz-other-skill/SKILL.md');
      const orphanDir   = path.join(tree.root, '.claude/skills/zz-gone');
      fs.appendFileSync(staleFile, 'drift\n');
      fs.rmSync(missingFile);
      fs.mkdirSync(orphanDir);
      fs.writeFileSync(path.join(orphanDir, 'SKILL.md'), `---\nname: zz-gone\n---\n${MARKER}zz-gone.md by x -->\n`);

      const snapshot = fs.readFileSync(staleFile, 'utf8');
      const bad = run(['--check'], tree.env);
      expect(bad.exitCode).toBe(1);
      expect(bad.stderr).toContain(staleFile);
      expect(bad.stderr).toContain(missingFile);
      expect(bad.stderr).toContain(orphanDir);
      expect(fs.readFileSync(staleFile, 'utf8')).toBe(snapshot);
      expect(fs.existsSync(missingFile)).toBe(false);
      expect(fs.existsSync(orphanDir)).toBe(true);
    } finally {
      tree.cleanup();
    }
  });

  it('removes local orphans on a real publish and only lists them in --dry-run', () => {
    const tree = makeTree({ 'zz-local-skill': 'local' });
    try {
      const orphanDir = path.join(tree.root, '.github/skills/zz-gone');
      const handDir   = path.join(tree.root, '.github/skills/hand-written');
      fs.mkdirSync(orphanDir, { recursive: true });
      fs.mkdirSync(handDir, { recursive: true });
      fs.writeFileSync(path.join(orphanDir, 'SKILL.md'), `---\nname: zz-gone\n---\n${MARKER}zz-gone.md by x -->\n`);
      fs.writeFileSync(path.join(handDir, 'SKILL.md'), '# mine\n');

      const dry = run(['--dry-run'], tree.env);
      expect(dry.stdout).toContain(`would remove orphan`);
      expect(dry.stdout).toContain(orphanDir);
      expect(fs.existsSync(orphanDir)).toBe(true);

      expect(run([], tree.env).exitCode).toBe(0);
      expect(fs.existsSync(orphanDir)).toBe(false);
      expect(fs.existsSync(handDir)).toBe(true);
    } finally {
      tree.cleanup();
    }
  });

  it('warns about shadowed local slugs, not global ones, in a real publish and in --dry-run', () => {
    const tree = makeTree({ 'zz-local-skill': 'local', 'zz-global-skill': 'global' });
    try {
      fs.mkdirSync(path.join(tree.home, '.claude/skills/zz-local-skill'), { recursive: true });
      fs.mkdirSync(path.join(tree.home, '.claude/skills/zz-global-skill'), { recursive: true });
      for (const args of [['--dry-run'], []]) {
        const { exitCode, stderr, stdout } = run(args, tree.env);
        expect(exitCode).toBe(0);
        const out = stdout + stderr;
        expect(out).toMatch(/WARN.*"zz-local-skill"/);
        expect(out).not.toMatch(/WARN.*"zz-global-skill"/);
      }
    } finally {
      tree.cleanup();
    }
  });

  it('exits 0 with a message when the selected scope holds no skills', () => {
    const tree = makeTree({ 'zz-local-skill': 'local' });
    try {
      const { exitCode, stdout } = run(['--scope', 'global'], tree.env);
      expect(exitCode).toBe(0);
      expect(stdout).toContain('[publish-skills] No global skills to publish.');
    } finally {
      tree.cleanup();
    }
    const empty = makeTree({});
    try {
      for (const scope of ['local', 'global', 'all']) {
        const { exitCode, stdout } = run(['--scope', scope], empty.env);
        expect(exitCode).toBe(0);
        expect(stdout).toContain(`[publish-skills] No ${scope} skills to publish.`);
      }
    } finally {
      empty.cleanup();
    }
  });

  it('does not stop a publish on agent-reference warnings', () => {
    const tree = makeTree({ 'zz-local-skill': 'local' });
    try {
      fs.writeFileSync(path.join(tree.root, 'skills/meta/zz-local-skill.yaml'), 'name: zz-local-skill\nscope: local\nagent: no-such-agent-zz\n');
      fs.mkdirSync(path.join(tree.root, 'personas'), { recursive: true });
      const { exitCode } = run(['--dry-run'], tree.env);
      expect(exitCode).toBe(0);
    } finally {
      tree.cleanup();
    }
  });
}, SUBPROCESS_TEST_TIMEOUT_MS);

describe('publish-skills.js routing for the real skill set', () => {
  let home;
  let env;

  beforeAll(() => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-skills-real-'));
    env = { HOME: home, COPILOT_HOME: path.join(home, '.copilot') };
  });

  afterAll(() => { fs.rmSync(home, { recursive: true, force: true }); });

  const LOCAL = ['insights-audit-persona', 'insights-changelog', 'insights-changelog-archive', 'release-check'];

  it('routes insights-pr-review to the two home directories and the local skills to the repository', () => {
    const { exitCode, stdout } = run(['--dry-run'], env);
    expect(exitCode).toBe(0);
    const lines = stdout.split('\n').filter(l => l.includes('would deploy'));
    const prReview = lines.filter(l => l.includes('insights-pr-review'));
    expect(prReview).toHaveLength(2);
    expect(prReview.some(l => l.includes(path.join(home, '.copilot', 'skills')))).toBe(true);
    expect(prReview.some(l => l.includes(path.join(home, '.claude', 'skills')))).toBe(true);
    for (const slug of LOCAL) {
      const planned = lines.filter(l => l.includes(`, ${slug})`));
      expect(planned).toHaveLength(2);
      expect(planned.every(l => l.includes('(local,') && l.includes(ROOT) && !l.includes(home))).toBe(true);
    }
  });

  it('plans insights-pr-review alone with --scope global', () => {
    const { exitCode, stdout } = run(['--scope', 'global', '--dry-run'], env);
    expect(exitCode).toBe(0);
    const lines = stdout.split('\n').filter(l => l.includes('would deploy'));
    expect(lines).toHaveLength(2);
    expect(lines.every(l => l.includes('insights-pr-review'))).toBe(true);
  });

  it('omits insights-pr-review with --scope local and logs no shadowing warning for it', () => {
    const { exitCode, stdout, stderr } = run(['--scope', 'local', '--dry-run'], env);
    expect(exitCode).toBe(0);
    expect(stdout).not.toContain('insights-pr-review');
    expect(stdout + stderr).not.toMatch(/WARN.*insights-pr-review/);
  });

  it('logs no shadowing warning for insights-pr-review on the default dry-run', () => {
    const { stdout, stderr } = run(['--dry-run'], env);
    expect(stdout + stderr).not.toMatch(/WARN.*insights-pr-review/);
  });
}, SUBPROCESS_TEST_TIMEOUT_MS);

describe('publish-skills.js with no built dist files', () => {
  let vsBackup = [];
  let ccBackup = [];

  function restore() {
    restoreMd(DIST_VSCODE, vsBackup);
    restoreMd(DIST_CLAUDE, ccBackup);
  }

  beforeAll(() => {
    vsBackup = snapshotMd(DIST_VSCODE);
    ccBackup = snapshotMd(DIST_CLAUDE);
    clearMd(DIST_VSCODE);
    clearMd(DIST_CLAUDE);
    process.once('exit', restore);
  });

  afterAll(() => {
    restore();
    process.removeListener('exit', restore);
  });

  it('a real publish exits 1 with a [publish-skills] message', () => {
    const { exitCode, stderr } = run([]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('[publish-skills]');
  });

  it('a dry-run exits 0 with the nothing-to-preview message', () => {
    const { exitCode, stdout } = run(['--dry-run']);
    expect(exitCode).toBe(0);
    expect(stdout).toContain('[publish-skills] [dry-run] No built skill files found — nothing to preview. Run node scripts/build-skills.js first.');
  });
}, SUBPROCESS_TEST_TIMEOUT_MS);
