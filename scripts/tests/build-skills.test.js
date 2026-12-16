/**
 * scripts/tests/build-skills.test.js
 *
 * Tests for scripts/build-skills.js: catalog checks run before the build, the
 * generated marker, `argument-hint` in the Claude template and the exit rules.
 *
 * Behavioural cases run a copy of the script inside a temporary repository
 * layout (scripts/, scripts/lib/, skills/, and a symlinked personas/node_modules)
 * so the real `dist/` is never touched.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

import { SUBPROCESS_TEST_TIMEOUT_MS } from './helpers/timeouts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, '..', '..');
const SCRIPT_SRC = path.join(REPO, 'scripts', 'build-skills.js');

const MARKER = '<!-- Generated from skills/src/demo.md by scripts/build-skills.js. Edit the source, then run: node scripts/cli.js publish-skills -->';

let tmp;

function makeRepo(metaYaml, { nameMapping } = {}) {
  const root = fs.mkdtempSync(path.join(tmp, 'repo-'));
  fs.cpSync(path.join(REPO, 'scripts', 'lib'), path.join(root, 'scripts', 'lib'), { recursive: true });
  fs.copyFileSync(SCRIPT_SRC, path.join(root, 'scripts', 'build-skills.js'));
  fs.mkdirSync(path.join(root, 'personas'), { recursive: true });
  fs.symlinkSync(path.join(REPO, 'personas', 'node_modules'), path.join(root, 'personas', 'node_modules'));
  fs.mkdirSync(path.join(root, 'skills', 'meta'), { recursive: true });
  fs.mkdirSync(path.join(root, 'skills', 'src'), { recursive: true });
  fs.writeFileSync(path.join(root, 'skills', 'meta', 'demo.yaml'), metaYaml);
  fs.writeFileSync(path.join(root, 'skills', 'src', 'demo.md'), '# Demo\n\nBody.\n');
  if (nameMapping) {
    fs.writeFileSync(path.join(root, 'personas', 'name-mapping.json'), JSON.stringify(nameMapping));
  }
  return root;
}

function run(root, args = []) {
  return spawnSync(process.execPath, [path.join(root, 'scripts', 'build-skills.js'), ...args], { encoding: 'utf8' });
}

beforeAll(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'build-skills-test-')); });
afterAll(() => { fs.rmSync(tmp, { recursive: true, force: true }); });

describe('build-skills.js source text', () => {
  const text = fs.readFileSync(SCRIPT_SRC, 'utf8');

  it('imports the check runner and the catalog helpers', () => {
    expect(text).toMatch(/import\s*\{[^}]*runBuildChecks[^}]*\}\s*from\s*'\.\/lib\/build-checks\.js'/);
    expect(text).toMatch(/import\s*\{[^}]*loadSkillCatalog[^}]*catalogCheckDescriptors[^}]*\}\s*from\s*'\.\/lib\/skill-catalog\.js'/);
  });

  it('runs the catalog checks before the build', () => {
    const checkIdx = text.indexOf('runBuildChecks(catalogCheckDescriptors(');
    expect(checkIdx).toBeGreaterThan(-1);
    expect(checkIdx).toBeLessThan(text.indexOf('await build('));
  });

  it('declares argument-hint in the Claude template', () => {
    expect(text).toContain('{{#if argument_hint}}argument-hint: "{{argument_hint}}"');
  });
});

describe('build-skills.js behaviour', () => {
  it('emits the generated marker right after the frontmatter of both targets', () => {
    const root = makeRepo('name: demo\ndescription: "A demo"\n');
    const result = run(root);
    expect(result.status).toBe(0);
    for (const dir of ['vscode-skills', 'claude-skills']) {
      const out = fs.readFileSync(path.join(root, 'dist', dir, 'demo.md'), 'utf8');
      expect(out).toMatch(new RegExp(`\\n---\\n${MARKER.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\n`));
    }
  });

  it('emits argument-hint in the Claude frontmatter when set', () => {
    const root = makeRepo('name: demo\ndescription: "A demo"\nargument_hint: "<pr-url>"\n');
    expect(run(root).status).toBe(0);
    const out = fs.readFileSync(path.join(root, 'dist', 'claude-skills', 'demo.md'), 'utf8');
    expect(out).toContain('argument-hint: "<pr-url>"');
  });

  it('exits 1 without writing dist/ on a catalog error', () => {
    const root = makeRepo('name: demo\ndescription: "A demo"\nscope: nowhere\n');
    const result = run(root);
    expect(result.status).toBe(1);
    expect(fs.existsSync(path.join(root, 'dist'))).toBe(false);
  });

  it('prints the skipped-check note without a warning heading and passes --strict', () => {
    const root = makeRepo('name: demo\ndescription: "A demo"\nagent: some-agent\n');
    const result = run(root, ['--check', '--strict']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('[build-skills] Skill agent references were not checked');
    expect(result.stdout + result.stderr).not.toContain('[WARN]');
  });

  it('fails under --strict on an agent warning but not without it', () => {
    const mapping = [{ claude_code: { agent_name: 'known-agent' } }];
    const root = makeRepo('name: demo\ndescription: "A demo"\nagent: other-agent\n', { nameMapping: mapping });
    expect(run(root, ['--check']).status).toBe(0);
    expect(run(root, ['--check', '--strict']).status).toBe(1);
  });
});

describe('build-skills.js against the real skill set', () => {
  const realBuild = (args = []) => spawnSync(process.execPath, [SCRIPT_SRC, ...args], { encoding: 'utf8', cwd: REPO });
  const read = (dir, slug) => fs.readFileSync(path.join(REPO, 'dist', dir, `${slug}.md`), 'utf8');
  const slugs = fs.readdirSync(path.join(REPO, 'skills', 'meta'))
    .filter(f => f.endsWith('.yaml') && !f.startsWith('_'))
    .map(f => f.replace(/\.yaml$/, ''));

  beforeAll(() => {
    const result = realBuild();
    expect(result.status).toBe(0);
  });

  it('passes --check --strict and reports 10 built files', () => {
    const result = realBuild(['--check', '--strict']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('10 built');
  });

  it('builds insights-changelog with fork context for Claude Code only', () => {
    for (const slug of ['insights-changelog', 'insights-changelog-archive']) {
      const claude = read('claude-skills', slug);
      expect(claude).toContain('context: fork');
      expect(claude).toContain('agent: changelog-curator');
      expect(claude).not.toContain('Delegate this task to the **Changelog Curator**');

      const vscode = read('vscode-skills', slug);
      expect(vscode).not.toContain('context: fork');
      expect(vscode).not.toMatch(/^agent:/m);
      expect(vscode).toContain('Delegate this task to the **Changelog Curator**');
    }
  });

  it('carries the generated marker in every built file', () => {
    for (const slug of slugs) {
      for (const dir of ['vscode-skills', 'claude-skills']) {
        expect(read(dir, slug)).toContain(`<!-- Generated from skills/src/${slug}.md by scripts/build-skills.js.`);
      }
    }
  });

  it('gives no instruction to create or consolidate interim versions', () => {
    for (const slug of slugs) {
      for (const dir of ['vscode-skills', 'claude-skills']) {
        // The only permitted mention is the prohibition "Do not merge or renumber interim version headings by hand".
        for (const m of read(dir, slug).matchAll(/.{0,40}interim version/gi)) {
          expect(m[0]).toMatch(/Do not .*interim version/);
        }
      }
    }
  });

  it('builds release-check without scoped tag commands or hardcoded test counts', () => {
    for (const dir of ['vscode-skills', 'claude-skills']) {
      const out = read(dir, 'release-check');
      expect(out).not.toContain('git tag v');
      expect(out).not.toMatch(/\b\d+\s+(?:tests?|passed|test files)\b/i);
    }
  });
}, SUBPROCESS_TEST_TIMEOUT_MS);
