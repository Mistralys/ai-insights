/**
 * scripts/lib/health-checks.js
 *
 * Unified health-check registry for the ai-insights workspace.
 * Single source of detection logic shared by status lines, the doctor command,
 * and preflight flows.
 *
 * Cost tier boundaries:
 *   instant  — file-existence stats, process.versions checks (< 5 ms)
 *   fast     — mtime comparisons, JSON config parsing (< 50 ms)
 *   slow     — subprocess spawns, network reachability (100 ms – 2 s)
 *
 * Exports:
 *   HEALTH_CHECKS  — Array<HealthCheck> (see registry below for the full list).
 *   runChecks(costFilter) — Filter by tier and resolve all detectors.
 *
 * Dependency direction: this file MUST NOT import from scripts/cli.js,
 * SETUP_COMPONENTS, or any other file in scripts/ outside of scripts/lib/.
 */

import fs   from 'fs';
import os   from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { isCliLinked } from './npm-link.js';
import { latestMtime } from './mcp-dist-freshness.js';
import { isNameMappingPresent } from './name-mapping.js';
import {
  BROWSER_TOOL_DIR,
  isBrowserToolInstalled,
  isBrowserShimOnPath,
  areBrowsersInstalled,
} from './browser-tool.js';

// ─── Constants ────────────────────────────────────────────────────────────────

const WORKSPACE_ROOT    = path.resolve(import.meta.dirname, '../..');
const MCP_DIST_DIR      = path.join(WORKSPACE_ROOT, 'mcp-server', 'dist');
const MCP_DIST_SENTINEL = path.join(MCP_DIST_DIR, 'index.js');
const MCP_SRC_DIR       = path.join(WORKSPACE_ROOT, 'mcp-server', 'src');
const ORCHESTRATOR_DIR  = path.join(WORKSPACE_ROOT, 'orchestrator');
const VENV_DIR          = path.join(ORCHESTRATOR_DIR, '.venv');
const PERSONAS_DIR      = path.join(WORKSPACE_ROOT, 'personas');
const MCP_SERVER_DIR    = path.join(WORKSPACE_ROOT, 'mcp-server');
const OVERVIEW_FILE     = path.join(WORKSPACE_ROOT, 'docs', 'references', 'agents-overview.md');
const PERSONA_META_DIRS = [
  path.join(PERSONAS_DIR, 'ledger',        'src', 'meta'),
  path.join(PERSONAS_DIR, 'standalone',    'src', 'meta'),
  path.join(PERSONAS_DIR, 'ledger-support', 'src', 'meta'),
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Find the latest mtime (ms) among the immediate files of a flat directory
 * (no subdirectory recursion). Returns -Infinity when unreadable or empty.
 * Use this for known flat dirs (e.g. persona meta/ directories).
 * @param {string} dir
 * @returns {number}
 */
function latestMtimeFlat(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter(e => e.isFile())
      .reduce((max, e) => Math.max(max, fs.statSync(path.join(dir, e.name)).mtimeMs), -Infinity);
  } catch {
    return -Infinity;
  }
}

// `latestMtime(dir)` — recursive max mtime among all files in a directory,
// returning -Infinity for a missing or unreadable directory — is imported
// from the shared `./mcp-dist-freshness.js` module above; this file no
// longer defines its own copy.

// ─── Helpers (continued) ─────────────────────────────────────────────────────

/**
 * Returns true when the installed `node_modules` are up to date with
 * `package-lock.json`.  npm writes `node_modules/.package-lock.json` after
 * every successful install; comparing its mtime against the outer lock file
 * detects changes pulled in via git without a follow-up `npm install`.
 *
 * Returns false when:
 *   - `package-lock.json` is missing (no lock file → cannot determine state)
 *   - `node_modules/` is absent
 *   - `node_modules/.package-lock.json` is absent or older than the outer lock
 *
 * @param {string} dir  Directory containing `package-lock.json` and `node_modules/`
 * @returns {boolean}
 */
function lockfileFresh(dir) {
  const outerLock = path.join(dir, 'package-lock.json');
  const innerLock = path.join(dir, 'node_modules', '.package-lock.json');
  if (!fs.existsSync(outerLock) || !fs.existsSync(innerLock)) return false;
  return fs.statSync(outerLock).mtimeMs <= fs.statSync(innerLock).mtimeMs;
}

// ─── Type definitions ─────────────────────────────────────────────────────────

/**
 * @typedef {{ id: string, label: string, cost: 'instant'|'fast', detect(): boolean, fix?: string }} SyncCheck
 * @typedef {{ id: string, label: string, cost: 'slow', detect(): Promise<boolean>, fix?: string }} SlowCheck
 * @typedef {SyncCheck | SlowCheck} HealthCheck
 * @typedef {{ id: string, label: string, passed: boolean, fix?: string }} CheckResult
 */

// ─── Node version helpers ─────────────────────────────────────────────────────

/**
 * Parses the contents of an `.nvmrc` file into a Node.js major version.
 * Accepts only a bare major with an optional `v` prefix (e.g. `26`, `v26`);
 * full versions and aliases (`26.12.1`, `lts/*`) are rejected so a malformed
 * file fails loudly instead of being guessed at.
 *
 * @param {string} text
 * @returns {number|null} The major version, or null when the text is not a bare major.
 */
export function parseNvmrcMajor(text) {
  const match = /^v?(\d+)$/.exec(String(text).trim());
  return match ? parseInt(match[1], 10) : null;
}

/**
 * Reads the required Node.js major from `<root>/.nvmrc`. Reads on every call
 * (no caching) so the check follows the file and stays testable.
 *
 * @param {string} [root=WORKSPACE_ROOT]
 * @returns {number|null} The major version, or null when the file is missing, unreadable or unparseable.
 */
export function readRequiredNodeMajor(root = WORKSPACE_ROOT) {
  try {
    return parseNvmrcMajor(fs.readFileSync(path.join(root, '.nvmrc'), 'utf8'));
  } catch {
    return null;
  }
}

/**
 * @param {string} runningVersion - A Node.js version string, e.g. `process.versions.node`.
 * @param {number|null} requiredMajor
 * @returns {boolean} False when no requirement is known or the running major is lower.
 */
export function isNodeVersionSufficient(runningVersion, requiredMajor) {
  if (requiredMajor === null || requiredMajor === undefined) return false;
  const major = parseInt(String(runningVersion).split('.')[0], 10);
  return Number.isInteger(major) && major >= requiredMajor;
}

// ─── Health-Check Registry ───────────────────────────────────────────────────

/** @type {Array<HealthCheck>} */
export const HEALTH_CHECKS = [

  // ── instant tier (< 5 ms — safe on every menu render) ────────────────────

  /** @type {SyncCheck} */
  {
    id: 'mcp-dist',
    label: 'MCP Server dist built',
    cost: 'instant',
    /** @returns {boolean} */
    detect() {
      return fs.existsSync(MCP_DIST_SENTINEL);
    },
    fix: 'cd mcp-server && npm run build',
  },

  /** @type {SyncCheck} */
  {
    id: 'orchestrator-venv',
    label: 'Orchestrator venv present',
    cost: 'instant',
    /** @returns {boolean} */
    detect() {
      return fs.existsSync(VENV_DIR);
    },
    fix: 'node scripts/cli.js setup --components orchestrator',
  },

  /** @type {SyncCheck} */
  {
    id: 'hooks-installed',
    label: 'Git hooks installed',
    cost: 'instant',
    /** @returns {boolean} */
    detect() {
      try {
        const gitConfig = fs.readFileSync(
          path.join(WORKSPACE_ROOT, '.git', 'config'),
          'utf8'
        );
        return /hooksPath\s*=\s*\.githooks/.test(gitConfig);
      } catch {
        return false;
      }
    },
    fix: 'node scripts/cli.js install-hooks',
  },

  /** @type {SyncCheck} */
  {
    id: 'node-version',
    label: 'Node.js matches .nvmrc',
    cost: 'instant',
    /** @returns {boolean} */
    detect() {
      return isNodeVersionSufficient(process.versions.node, readRequiredNodeMajor());
    },
    fix: 'Install the Node.js major named in .nvmrc (e.g. nvm install && nvm use) from https://nodejs.org',
  },

  /** @type {SyncCheck} */
  {
    id: 'name-mapping-present',
    label: 'Persona name mapping built',
    cost: 'instant',
    /** @returns {boolean} */
    detect() {
      return isNameMappingPresent(PERSONAS_DIR);
    },
    fix: 'node scripts/build-personas.js',
  },

  // ── fast tier (< 50 ms — mtime comparisons, JSON reads) ──────────────────

  /** @type {SyncCheck} */
  {
    id: 'global-mcp-registered',
    label: 'Global MCP registered',
    cost: 'fast',
    /** @returns {boolean} */
    detect() {
      return fs.existsSync(path.join(os.homedir(), '.ai-insights', 'config.json'));
    },
    fix: 'node scripts/cli.js install-mcp',
  },

  /** @type {SyncCheck} */
  {
    id: 'mcp-dist-fresh',
    label: 'MCP Server dist up to date',
    cost: 'fast',
    /** @returns {boolean} */
    detect() {
      if (!fs.existsSync(MCP_DIST_SENTINEL)) return false;
      const distMtime = latestMtime(MCP_DIST_DIR);
      return latestMtime(MCP_SRC_DIR) <= distMtime;
    },
    fix: 'cd mcp-server && npm run build',
  },

  /** @type {SyncCheck} */
  {
    id: 'overview-fresh',
    label: 'Agents overview up to date',
    cost: 'fast',
    /** @returns {boolean} */
    detect() {
      if (!fs.existsSync(OVERVIEW_FILE)) return false;
      const overviewMtime = fs.statSync(OVERVIEW_FILE).mtimeMs;
      const latestYaml = Math.max(...PERSONA_META_DIRS.map(d => latestMtimeFlat(d)));
      return latestYaml <= overviewMtime;
    },
    fix: 'node scripts/cli.js generate-overview',
  },

  /** @type {SyncCheck} */
  {
    id: 'personas-deps-fresh',
    label: 'Personas dependencies up to date',
    cost: 'instant',
    /** @returns {boolean} */
    detect() {
      return lockfileFresh(PERSONAS_DIR);
    },
    fix: 'cd personas && npm install',
  },

  /** @type {SyncCheck} */
  {
    id: 'mcp-deps-fresh',
    label: 'MCP Server dependencies up to date',
    cost: 'instant',
    /** @returns {boolean} */
    detect() {
      return lockfileFresh(MCP_SERVER_DIR);
    },
    fix: 'cd mcp-server && npm install',
  },

  /** @type {SyncCheck} */
  {
    id: 'orchestrator-deps-fresh',
    label: 'Orchestrator Python dependencies up to date',
    cost: 'instant',
    /** @returns {boolean} */
    detect() {
      const pyproject  = path.join(ORCHESTRATOR_DIR, 'pyproject.toml');
      const reqsTxt    = path.join(ORCHESTRATOR_DIR, 'requirements.txt');
      const eggInfo    = path.join(ORCHESTRATOR_DIR, 'ai_insights_orchestrator.egg-info', 'requires.txt');
      if (!fs.existsSync(eggInfo)) return false;
      const eggMtime = fs.statSync(eggInfo).mtimeMs;
      const srcMtime = Math.max(
        fs.existsSync(pyproject) ? fs.statSync(pyproject).mtimeMs : 0,
        fs.existsSync(reqsTxt)   ? fs.statSync(reqsTxt).mtimeMs   : 0,
      );
      return srcMtime <= eggMtime;
    },
  },

  /** @type {SyncCheck} */
  {
    id: 'browser-tool-installed',
    label: 'Browser tool (Playwright CLI) installed',
    cost: 'instant',
    /** @returns {boolean} */
    detect() {
      return isBrowserToolInstalled();
    },
    fix: 'node scripts/cli.js setup --components browser',
  },

  /** @type {SyncCheck} */
  {
    id: 'browser-deps-fresh',
    label: 'Browser tool dependencies up to date',
    cost: 'instant',
    /** @returns {boolean} */
    detect() {
      return lockfileFresh(BROWSER_TOOL_DIR);
    },
    fix: 'node scripts/cli.js setup --components browser',
  },

  /** @type {SyncCheck} */
  {
    id: 'browser-binaries-installed',
    label: 'Browser tool Chromium downloaded',
    cost: 'fast',
    /** @returns {boolean} */
    detect() {
      return areBrowsersInstalled();
    },
    fix: 'node scripts/cli.js setup --components browser',
  },

  /** @type {SyncCheck} */
  {
    id: 'browser-shim-on-path',
    label: 'Global ai-insights-browser command available',
    cost: 'fast',
    /** @returns {boolean} */
    detect() {
      return isBrowserShimOnPath();
    },
    fix: 'node scripts/cli.js link-cli',
  },

  // ── slow tier (100 ms – 2 s — subprocess spawns) ─────────────────────────

  /** @type {SlowCheck} */
  {
    id: 'global-cli-linked',
    label: 'Global CLI linked (npm link)',
    cost: 'slow',
    /** @returns {boolean} */
    detect() {
      return isCliLinked({ cwd: WORKSPACE_ROOT });
    },
    fix: 'node scripts/cli.js link-cli',
  },

  /** @type {SlowCheck} */
  {
    id: 'personas-fresh',
    label: 'Personas up to date',
    cost: 'slow',
    /** @returns {Promise<boolean>} */
    detect() {
      return new Promise((resolve) => {
        const proc = spawn(
          'node',
          [path.join(WORKSPACE_ROOT, 'scripts', 'build-personas.js'), '--check'],
          { stdio: 'ignore', shell: false }
        );
        proc.on('close', (code) => resolve(code === 0));
        proc.on('error', () => resolve(false));
      });
    },
    fix: 'node scripts/cli.js sync-personas --parts personas',
  },

];

// ─── runChecks helper ─────────────────────────────────────────────────────────

/**
 * Run the subset of health checks matching the given cost filter and resolve
 * all detectors, awaiting async slow checks.
 *
 * Filter behaviour:
 *   'instant' — only instant-tier checks; all detectors are synchronous.
 *   'fast'    — instant + fast checks; all detectors are synchronous.
 *   'slow'    — only slow-tier checks; all detectors are async (Promise).
 *   'all'     — all checks; async slow detectors are awaited.
 *
 * @param {'instant'|'fast'|'slow'|'all'} costFilter
 * @returns {Promise<CheckResult[]>}
 */
export async function runChecks(costFilter) {
  /** @type {Record<string, string[]>} */
  const tierSets = {
    instant: ['instant'],
    fast:    ['instant', 'fast'],
    slow:    ['slow'],
    all:     ['instant', 'fast', 'slow'],
  };

  const allowed = tierSets[costFilter];
  if (!allowed) {
    throw new Error(
      `Unknown costFilter "${costFilter}". Expected: instant | fast | slow | all`
    );
  }

  const checks = HEALTH_CHECKS.filter(c => allowed.includes(c.cost));

  const results = await Promise.all(
    checks.map(async (check) => {
      let passed;
      try {
        const raw = check.detect();
        // instant/fast detectors return a plain boolean — no await needed.
        // slow detectors return a Promise — await it.
        passed = raw instanceof Promise ? await raw : raw;
      } catch {
        passed = false;
      }

      /** @type {CheckResult} */
      const result = { id: check.id, label: check.label, passed: Boolean(passed) };
      if (check.fix) result.fix = check.fix;
      return result;
    })
  );

  return results;
}
