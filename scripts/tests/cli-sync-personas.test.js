/**
 * scripts/tests/cli-sync-personas.test.js
 *
 * Source-text assertions for the skills commands in scripts/cli.js. cli.js
 * runs its menu at module top level and cannot be imported (see
 * cli-cmd-agent.test.js), so the cmd functions are checked as text.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, '..', '..');

function extractFunctionBody(source, pattern) {
  const match = source.match(pattern);
  if (!match) throw new Error(`Could not locate a function matching ${pattern}.`);
  const start = match.index + match[0].length - 1;
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error('No matching closing brace.');
}

describe('scripts/cli.js skills commands', () => {
  let cliSource;
  let publishBody;
  let maintainBody;

  beforeAll(() => {
    const result = spawnSync('node', [path.join(REPO, 'scripts', 'build-skills.js')], { cwd: REPO, encoding: 'utf8' });
    expect(result.status).toBe(0);
    cliSource = fs.readFileSync(path.join(REPO, 'scripts', 'cli.js'), 'utf8');
    publishBody = extractFunctionBody(cliSource, /function cmdPublishSkills\([^)]*\)\s*\{/);
    maintainBody = extractFunctionBody(cliSource, /async function cmdBuildMaintain\([^)]*\)\s*\{/);
  });

  it('cmdPublishSkills runs the shared plan built from the parsed arguments', () => {
    expect(publishBody).toContain('executePublishPlan(planSkillsRun(parseSkillsRunArgs(args))');
    expect(publishBody).toContain('cwd: WORKSPACE_ROOT');
    expect(publishBody).toContain('return code;');
    expect(publishBody).not.toContain('process.exit');
  });

  it('cmdBuildMaintain runs the local skills sequence last, after check-known-roles.js', () => {
    const rolesAt = maintainBody.indexOf('check-known-roles.js');
    const skillsAt = maintainBody.indexOf("planSkillsRun({ scope: 'local' })");
    expect(rolesAt).toBeGreaterThan(-1);
    expect(skillsAt).toBeGreaterThan(rolesAt);
    expect(maintainBody).toContain('executePublishPlan(');
    expect(maintainBody).toMatch(/return skillsCode;/);
    expect(maintainBody).not.toContain('process.exit');
  });

  it('keeps no publish-skills.js path literal and no runSkillsBuildAndPublish helper', () => {
    expect(cliSource).not.toContain('publish-skills.js');
    expect(cliSource).not.toContain('runSkillsBuildAndPublish');
  });

  it('describes the publish-skills and build-maintain commands', () => {
    expect(cliSource).toContain("'Build & deploy skills (local skills into this repository, global skills into the home directories)'");
    expect(cliSource).toContain("'Sync versions, build personas & local skills'");
  });

  describe('sync-personas publish action', () => {
    const run = (...args) => spawnSync('node', [path.join(REPO, 'scripts', 'cli.js'), 'sync-personas', ...args], {
      cwd: REPO, encoding: 'utf8', input: '',
    });
    const statePath = path.join(REPO, '.cli-state.json');
    const stateSnapshot = () => (fs.existsSync(statePath) ? fs.readFileSync(statePath, 'utf8') : null);

    it('cmdSyncPersonas only wires I/O into runPublishAction', () => {
      const body = extractFunctionBody(cliSource, /async function cmdSyncPersonas\([^)]*\)\s*\{/);
      expect(body).toContain('runPublishAction(');
      expect(body).toContain("title: 'Select what to publish:'");
      expect(body).toContain('isTTY: isRawModeSupported()');
      expect(body).toContain('if (exitCode !== 0) return exitCode;');
      expect(body).not.toContain('process.exit');
      expect(body).toMatch(/promptShown\) await waitForKey\(\)/);
      expect(cliSource).toMatch(/runCheckboxPrompt,[\s\S]*isRawModeSupported,[\s\S]*\} from '@mistralys\/cli-menu';/);
    });

    it('keeps the p hotkey on sync-personas with the new label and no publish command', () => {
      expect(cliSource).toMatch(/id:\s+'sync-personas',\s+key:\s+'p',\s+label:\s+'Publish personas & skills'/);
      expect(cliSource).toContain("'Choose and deploy personas, global skills and local skills'");
      expect(cliSource).not.toMatch(/id:\s+'publish'/);
    });

    it('lists sync-personas with its --parts and --dry-run variants in help', () => {
      const r = spawnSync('node', [path.join(REPO, 'scripts', 'cli.js'), 'help'], { cwd: REPO, encoding: 'utf8' });
      expect(r.stdout).toContain('sync-personas --parts');
      expect(r.stdout).toContain('sync-personas --dry-run');
      expect(r.stdout).not.toMatch(/^\s*publish\s/m);
    });

    it('rejects an unknown part and names the valid ids', () => {
      const r = run('--parts', 'bogus');
      expect(r.status).toBe(1);
      expect(r.stdout + r.stderr).toContain('skills-local');
    });

    it('requires --parts in a non-interactive shell and leaves the state file alone', () => {
      const before = stateSnapshot();
      const r = run('--dry-run');
      expect(r.status).toBe(1);
      expect(r.stdout + r.stderr).toContain('--parts');
      expect(stateSnapshot()).toBe(before);
    });

    it('previews only the local skills part for --parts skills-local --dry-run', () => {
      const before = stateSnapshot();
      const r = run('--parts', 'skills-local', '--dry-run');
      expect(r.status).toBe(0);
      expect(stateSnapshot()).toBe(before);
    });

    it('previews only the persona sync for --parts personas --dry-run', () => {
      // The generated persona directories are gitignored, and a dry-run build
      // writes nothing, so the preview sync exits 1 on a clean checkout (CI)
      // until a real build has produced them. Build them like the skills above.
      const build = spawnSync('node', [path.join(REPO, 'scripts', 'build-personas.js')], { cwd: REPO, encoding: 'utf8' });
      expect(build.status).toBe(0);
      const r = run('--parts', 'personas', '--dry-run');
      expect(r.status).toBe(0);
    });
  });

  it('plans insights-pr-review only for publish-skills --scope global --dry-run', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-publish-skills-'));
    try {
      const r = spawnSync('node', [path.join(REPO, 'scripts', 'cli.js'), 'publish-skills', '--scope', 'global', '--dry-run'], {
        cwd: REPO, encoding: 'utf8', input: '',
        env: { ...process.env, HOME: home, COPILOT_HOME: path.join(home, '.copilot') },
      });
      expect(r.status).toBe(0);
      const planned = r.stdout.split('\n').filter(l => l.includes('would deploy'));
      expect(planned).toHaveLength(2);
      expect(planned.every(l => l.includes('insights-pr-review'))).toBe(true);
    } finally {
      fs.rmSync(home, { recursive: true, force: true });
    }
  });

  it('points the empty-agents message at the personas part', () => {
    const src = fs.readFileSync(path.join(REPO, 'scripts', 'launch-agent.js'), 'utf8');
    expect(src).toContain('sync-personas --parts personas');
  });

  it('gitignores the CLI state file', () => {
    expect(fs.readFileSync(path.join(REPO, '.gitignore'), 'utf8')).toMatch(/^\/\.cli-state\.json$/m);
  });
});
