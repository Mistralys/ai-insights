/**
 * scripts/tests/publish-locations.test.js
 *
 * COPILOT_HOME handling of the shared deploy-location resolver.
 */

import { describe, it, expect, afterEach } from 'vitest';
import os from 'os';
import path from 'path';

import {
  getVSCodeAgentsDir,
  getVSCodeSkillsDir,
  getCopilotMcpConfigPath,
  getClaudeCodeSkillsDir,
  getLocalVSCodeSkillsDir,
  getLocalClaudeCodeSkillsDir,
  getSkillTargetDirs,
  getPublishLocations,
} from '../publish-locations.js';

describe('publish-locations COPILOT_HOME', () => {
  const original = process.env.COPILOT_HOME;
  afterEach(() => {
    if (original === undefined) delete process.env.COPILOT_HOME;
    else process.env.COPILOT_HOME = original;
  });

  it('defaults to ~/.copilot when COPILOT_HOME is unset', () => {
    delete process.env.COPILOT_HOME;
    const home = path.join(os.homedir(), '.copilot');
    expect(getVSCodeAgentsDir()).toBe(path.join(home, 'agents'));
    expect(getVSCodeSkillsDir()).toBe(path.join(home, 'skills'));
    expect(getCopilotMcpConfigPath()).toBe(path.join(home, 'mcp-config.json'));
  });

  it('rebases every Copilot location onto COPILOT_HOME when set', () => {
    process.env.COPILOT_HOME = '/tmp/custom-copilot';
    const home = path.resolve('/tmp/custom-copilot');
    expect(getVSCodeAgentsDir()).toBe(path.join(home, 'agents'));
    expect(getVSCodeSkillsDir()).toBe(path.join(home, 'skills'));
    expect(getCopilotMcpConfigPath()).toBe(path.join(home, 'mcp-config.json'));
  });

  it('ignores a blank COPILOT_HOME', () => {
    process.env.COPILOT_HOME = '  ';
    expect(getVSCodeSkillsDir()).toBe(path.join(os.homedir(), '.copilot', 'skills'));
  });

  it('never rebases Claude Code locations', () => {
    process.env.COPILOT_HOME = '/tmp/custom-copilot';
    expect(getClaudeCodeSkillsDir()).toBe(path.join(os.homedir(), '.claude', 'skills'));
  });
});

describe('local skill locations and scope resolution', () => {
  const original = process.env.COPILOT_HOME;
  afterEach(() => {
    if (original === undefined) delete process.env.COPILOT_HOME;
    else process.env.COPILOT_HOME = original;
  });

  const root = path.resolve('/tmp/some-repo');

  it('resolves repo-relative local skill directories', () => {
    expect(getLocalVSCodeSkillsDir(root)).toBe(path.join(root, '.github', 'skills'));
    expect(getLocalClaudeCodeSkillsDir(root)).toBe(path.join(root, '.claude', 'skills'));
    expect(getSkillTargetDirs('local', root)).toEqual({
      vscode: path.join(root, '.github', 'skills'),
      claude: path.join(root, '.claude', 'skills'),
    });
  });

  it('resolves the global scope to the home helpers, with and without COPILOT_HOME', () => {
    delete process.env.COPILOT_HOME;
    expect(getSkillTargetDirs('global')).toEqual({ vscode: getVSCodeSkillsDir(), claude: getClaudeCodeSkillsDir() });
    process.env.COPILOT_HOME = '/tmp/custom-copilot';
    expect(getSkillTargetDirs('global')).toEqual({ vscode: getVSCodeSkillsDir(), claude: getClaudeCodeSkillsDir() });
    expect(getSkillTargetDirs('global').vscode).toBe(path.join(path.resolve('/tmp/custom-copilot'), 'skills'));
  });

  it('throws on unknown scopes and on a local scope without a repo root', () => {
    expect(() => getSkillTargetDirs('project', root)).toThrow();
    expect(() => getSkillTargetDirs('bogus')).toThrow();
    expect(() => getSkillTargetDirs('local')).toThrow();
  });

  it('gives every publish location a unique stable id', () => {
    const locations = getPublishLocations();
    const ids = locations.map((l) => l.id);
    expect(ids).toEqual(['vscode-agents', 'claude-code-agents']);
    expect(new Set(ids).size).toBe(ids.length);
    expect(locations.map((l) => l.label)).toEqual(['VS Code agents', 'Claude Code agents']);
    expect(locations[0].filter('x.agent.md')).toBe(true);
    expect(locations[1].filter('x.md')).toBe(true);
  });
});
