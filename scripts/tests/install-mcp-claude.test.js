/**
 * scripts/tests/install-mcp-claude.test.js
 *
 * Claude Code configuration in scripts/install-mcp-global.js: the server is
 * delivered through a dedicated `--mcp-config` file, never `claude mcp add`.
 * `child_process` and the `claude` PATH probe are mocked so no real CLI is invoked.
 *
 * Verified behaviour:
 *   - ensureClaudeMcpConfig() writes the file once, is a no-op when current,
 *     rewrites a stale one, and refuses while the shim is not installed.
 *   - installClaudeCode() never runs `claude mcp add`, and retires a legacy
 *     user-scope registration only when one exists.
 *   - install() reports success on the log channel and failures on the error channel.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';

const { spawnSyncMock, cliAvailableMock } = vi.hoisted(() => ({
  spawnSyncMock: vi.fn(),
  cliAvailableMock: vi.fn(),
}));

vi.mock('child_process', async (importOriginal) => ({
  ...(await importOriginal()),
  spawnSync: spawnSyncMock,
}));
vi.mock('../lib/claude-cli.js', () => ({ isClaudeCliAvailable: cliAvailableMock }));

import {
  installClaudeCode,
  ensureClaudeMcpConfig,
  getClaudeMcpConfigPath,
  install,
} from '../install-mcp-global.js';

const DIST = path.resolve(import.meta.dirname, '../../mcp-server/dist/index.js');

/** Route mocked `claude` invocations by their subcommand (`list`, `remove`, ...). */
function mockClaude(handlers = {}) {
  spawnSyncMock.mockImplementation((_cmd, args) => {
    const handler = handlers[args[1]];
    return handler ? handler(args) : { status: 0, stdout: '', stderr: '' };
  });
}

const claudeCalls = (sub) => spawnSyncMock.mock.calls.filter(([, args]) => args[1] === sub);

let tmpDir;
let shimPath;

function installFakeShim() {
  fs.mkdirSync(path.dirname(shimPath), { recursive: true });
  fs.writeFileSync(shimPath, '// shim', 'utf8');
}

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'install-mcp-claude-'));
  shimPath = path.join(tmpDir, 'bin', 'launch-server.js');
  spawnSyncMock.mockReset();
  cliAvailableMock.mockReset();
  cliAvailableMock.mockReturnValue(true);
  mockClaude();
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('ensureClaudeMcpConfig()', () => {
  it('skips while the shim is not installed and writes nothing', () => {
    const res = ensureClaudeMcpConfig({ shimBaseDir: tmpDir });
    expect(res.skipped).toBe(true);
    expect(fs.existsSync(getClaudeMcpConfigPath({ shimBaseDir: tmpDir }))).toBe(false);
  });

  it('writes an mcpServers file pointing at the shim', () => {
    installFakeShim();
    const res = ensureClaudeMcpConfig({ shimBaseDir: tmpDir });
    expect(res.changed).toBe(true);
    const parsed = JSON.parse(fs.readFileSync(res.path, 'utf8'));
    expect(parsed.mcpServers.central_pm).toEqual({ type: 'stdio', command: 'node', args: [shimPath] });
  });

  it('is a no-op when the file is already current', () => {
    installFakeShim();
    ensureClaudeMcpConfig({ shimBaseDir: tmpDir });
    const file = getClaudeMcpConfigPath({ shimBaseDir: tmpDir });
    const before = fs.statSync(file).mtimeMs;
    expect(ensureClaudeMcpConfig({ shimBaseDir: tmpDir }).changed).toBe(false);
    expect(fs.statSync(file).mtimeMs).toBe(before);
  });

  it('rewrites a stale file and leaves no temp file behind', () => {
    installFakeShim();
    const file = getClaudeMcpConfigPath({ shimBaseDir: tmpDir });
    fs.writeFileSync(file, '{"mcpServers":{"central_pm":{"command":"old"}}}', 'utf8');
    expect(ensureClaudeMcpConfig({ shimBaseDir: tmpDir }).changed).toBe(true);
    expect(JSON.parse(fs.readFileSync(file, 'utf8')).mcpServers.central_pm.args).toEqual([shimPath]);
    expect(fs.readdirSync(tmpDir).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });
});

describe('installClaudeCode()', () => {
  it('never registers through `claude mcp add`', () => {
    installFakeShim();
    installClaudeCode({ shimBaseDir: tmpDir });
    expect(claudeCalls('add')).toHaveLength(0);
  });

  it('works without the claude CLI on PATH', () => {
    installFakeShim();
    cliAvailableMock.mockReturnValue(false);
    const res = installClaudeCode({ shimBaseDir: tmpDir });
    expect(res.error).toBeUndefined();
    expect(fs.existsSync(res.path)).toBe(true);
  });

  it('removes a legacy user-scope registration', () => {
    installFakeShim();
    mockClaude({ list: () => ({ status: 0, stdout: 'central_pm: node /old/shim - Connected\n' }) });
    const res = installClaudeCode({ shimBaseDir: tmpDir });
    expect(res.legacyRemoved).toBe(true);
    expect(claudeCalls('remove')).toHaveLength(1);
  });

  it('does not run `remove` when no legacy registration exists', () => {
    installFakeShim();
    mockClaude({ list: () => ({ status: 0, stdout: 'other: x\n' }) });
    installClaudeCode({ shimBaseDir: tmpDir });
    expect(claudeCalls('remove')).toHaveLength(0);
  });

  it('flags a legacy entry that could not be removed', () => {
    installFakeShim();
    mockClaude({
      list: () => ({ status: 0, stdout: 'central_pm: x\n' }),
      remove: () => ({ status: 1, stderr: 'nope' }),
    });
    expect(installClaudeCode({ shimBaseDir: tmpDir }).legacyRemoveFailed).toBe(true);
  });

  it('dry run reports the content and writes nothing', () => {
    const res = installClaudeCode({ shimBaseDir: tmpDir, dryRun: true });
    expect(res.changed).toBe(true);
    expect(res.content).toContain('central_pm');
    expect(fs.existsSync(res.path)).toBe(false);
  });

  it('reports an error instead of throwing when the shim is missing', () => {
    expect(installClaudeCode({ shimBaseDir: tmpDir }).error).toMatch(/shim not installed/);
  });
});

// install() pre-flights on mcp-server/dist; skip the flow tests when it is not built.
describe.skipIf(!fs.existsSync(DIST))('install() Claude Code reporting', () => {
  function run() {
    const log = vi.fn();
    const error = vi.fn();
    const result = install({ shimBaseDir: tmpDir, mcpPath: path.join(tmpDir, 'mcp.json'), log, error });
    return { result, log, error };
  }

  it('writes the config file and logs success on the log channel', () => {
    const { result, error, log } = run();
    expect(result.claudeCode).toBe('configured');
    expect(error).not.toHaveBeenCalled();
    expect(fs.existsSync(getClaudeMcpConfigPath({ shimBaseDir: tmpDir }))).toBe(true);
    expect(log.mock.calls.some(([m]) => m.includes('Claude Code MCP config written'))).toBe(true);
  });

  it('is idempotent on a second run', () => {
    run();
    const { log } = run();
    expect(log.mock.calls.some(([m]) => m.includes('already registered'))).toBe(true);
  });

  it('reports a leftover legacy registration on the error channel when removal fails', () => {
    mockClaude({
      list: () => ({ status: 0, stdout: 'central_pm: x\n' }),
      remove: () => ({ status: 1 }),
    });
    const { error } = run();
    expect(error.mock.calls[0][0]).toMatch(/legacy[\s\S]*claude mcp remove/);
  });
});
