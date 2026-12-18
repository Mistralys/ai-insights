/**
 * scripts/tests/ax-adoption.test.js
 *
 * Pins the AX Feedback launch set: the persona-specific obligations of the
 * ledger roles, the gate roles, the Git Committer and the Workspace Architect,
 * and the includer count in the api-surface manifest. Persona sources are read
 * as text (same precedent as ax-build-wiring.test.js).
 */

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { discoverAxIncluders } from '../lib/ax-validation.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PERSONAS = path.join(ROOT, 'personas');

const read = (...parts) => fs.readFileSync(path.join(PERSONAS, ...parts), 'utf8');
const stripComments = t => t.replace(/\{\{!--[\s\S]*?--\}\}/g, '').replace(/\{\{![\s\S]*?\}\}/g, '');
const lines = t => t.split(/\r?\n/);
const count = (text, re) => (text.match(re) ?? []).length;

const INCLUDE_RE = /\{\{>\s*ax-feedback\s*\}\}/g;
const AX_STEP_LINE = /^\s*\d+\.\s+\*\*AX Feedback:\*\*/;
const REPEAT_STEP_LINE = /^\s*\d+\.\s+\*\*Repeat:\*\*/;
const HANDOFF_LINE = /^\s*\d+\.\s+\{\{>\s*handoff-block-(vscode|claude-code|manual)\s*\}\}/;

const LEDGER_ROLES = [
  { slug: '4-qa', role: 'QA' },
  { slug: '5-security-auditor', role: 'Security Auditor' },
  { slug: '6-reviewer', role: 'Reviewer' },
  { slug: '7-release-engineer', role: 'Release Engineer' },
  { slug: '8-documentation', role: 'Documentation' },
];
const GATE_SLUGS = ['4-qa', '5-security-auditor', '6-reviewer'];
const VERDICT_SENTENCE = 'Verdict findings and observations stay in the pipeline record';

describe('AX adoption: ledger roles', () => {
  for (const { slug, role } of LEDGER_ROLES) {
    describe(role, () => {
      const meta = read('ledger', 'src', 'meta', `${slug}.yaml`);
      const content = stripComments(read('ledger', 'src', 'content', `${slug}.md`));

      it('declares ax_agent equal to role, ax_ledger and the tool row', () => {
        expect(meta).toMatch(new RegExp(`^role:\\s*${role}\\s*$`, 'm'));
        expect(meta).toMatch(new RegExp(`^ax_agent:\\s*${role}\\s*$`, 'm'));
        expect(meta).toMatch(/^ax_ledger:\s*true\s*$/m);
        expect(meta).toMatch(/^\s*-\s*tool:\s*ledger_add_ax_feedback\s*$/m);
      });

      it('includes the partial exactly once', () => {
        expect(count(content, INCLUDE_RE)).toBe(1);
      });

      it('places the AX step after Repeat and directly before the handoff branches', () => {
        const ls = lines(content);
        const repeatIdx = ls.findIndex(l => REPEAT_STEP_LINE.test(l));
        expect(repeatIdx, 'Repeat step not found').toBeGreaterThan(-1);
        expect(AX_STEP_LINE.test(ls[repeatIdx + 1]), 'AX step must directly follow Repeat').toBe(true);
        expect(ls[repeatIdx + 2]).toMatch(/^\{\{#if target_vscode\}\}\s*$/);

        const branchLines = ls.slice(repeatIdx + 2);
        const end = branchLines.findIndex(l => l.startsWith('{{/if}}'));
        expect(end).toBeGreaterThan(-1);
        const handoffs = branchLines.slice(0, end).filter(l => HANDOFF_LINE.test(l));
        expect(handoffs.map(l => l.match(HANDOFF_LINE)[1])).toEqual(['vscode', 'claude-code', 'manual']);
        expect(count(content, /\*\*AX Feedback:\*\*/g)).toBe(1);
      });
    });
  }
});

describe('AX adoption: gate roles', () => {
  for (const slug of GATE_SLUGS) {
    it(`${slug} keeps verdict findings out of AX`, () => {
      const step = lines(stripComments(read('ledger', 'src', 'content', `${slug}.md`)))
        .find(l => AX_STEP_LINE.test(l));
      expect(step, 'AX step not found').toBeDefined();
      expect(step).toContain(VERDICT_SENTENCE);
    });
  }
});

describe('AX adoption: Git Committer', () => {
  const meta = read('standalone', 'src', 'meta', 'git-committer.yaml');
  const content = stripComments(read('standalone', 'src', 'content', 'git-committer.md'));

  it('declares ax_agent and includes the partial once', () => {
    expect(meta).toMatch(/^ax_agent:\s*Git Committer\s*$/m);
    expect(count(content, INCLUDE_RE)).toBe(1);
  });

  it('carves the sink append out of the no-modification rule', () => {
    const rule = lines(content).find(l => l.startsWith('- **No code modifications.**'));
    expect(rule).toBeDefined();
    expect(rule).toContain('docs/agents/ax-feedback.jsonl');
    expect(rule).toContain('appending the AX Feedback report');
  });

  it('never stages the AX sink', () => {
    const rule = lines(content).find(l => l.startsWith('- **Never stage the AX sink.**'));
    expect(rule).toBeDefined();
    expect(rule).toContain('docs/agents/ax-feedback.jsonl');
  });

  it('carries the checklist item and a workflow AX step', () => {
    expect(content).toMatch(/^- \[ \] No AX sink file \(`docs\/agents\/ax-feedback\.jsonl\*`\) is staged\./m);
    expect(count(content, /^\s*\d+\.\s+\*\*AX Feedback:\*\*/gm)).toBe(1);
  });
});

describe('AX adoption: Workspace Architect', () => {
  const meta = read('standalone', 'src', 'meta', 'workspace-architect.yaml');
  const content = stripComments(read('standalone', 'src', 'content', 'workspace-architect.md'));

  /** Count of AX steps inside the workflow section with the given heading suffix. */
  function axStepsIn(heading) {
    const start = content.indexOf(`## Workflow — ${heading}`);
    expect(start, `section ${heading} not found`).toBeGreaterThan(-1);
    const next = content.indexOf('\n## ', start + 1);
    const section = content.slice(start, next === -1 ? undefined : next);
    return count(section, /^\s*\d+\.\s+\*\*AX Feedback:\*\*/gm);
  }

  it('declares ax_agent and includes the partial once', () => {
    expect(meta).toMatch(/^ax_agent:\s*Workspace Architect\s*$/m);
    expect(count(content, INCLUDE_RE)).toBe(1);
  });

  it('has exactly one AX step in Onboard, Upgrade and Amend', () => {
    expect(axStepsIn('Onboard Mode')).toBe(1);
    expect(axStepsIn('Upgrade Mode')).toBe(1);
    expect(axStepsIn('Amend Mode')).toBe(1);
  });

  it('has no AX step in Session Entry', () => {
    expect(axStepsIn('Session Entry')).toBe(0);
  });
});

describe('AX adoption: includer-count drift guard', () => {
  it('matches the api-surface includer row to the discovered includers', () => {
    const suites = ['ledger', 'standalone', 'ledger-support'].map(s => ({
      metaDir: path.join(PERSONAS, s, 'src', 'meta'),
      contentDir: path.join(PERSONAS, s, 'src', 'content'),
    }));
    const actual = discoverAxIncluders(suites).length;

    const surface = read('docs', 'agents', 'project-manifest', 'api-surface.md');
    const row = lines(surface).find(l => l.startsWith('| `ax-feedback.md` |'));
    expect(row, 'api-surface.md has no `ax-feedback.md` row').toBeDefined();
    const usedBy = row.split('|')[2] ?? '';
    const m = usedBy.trim().match(/^(\d+) personas:/);
    expect(m, 'the `ax-feedback.md` row Used By cell must open with "{N} personas:"').not.toBeNull();
    const documented = Number(m[1]);

    expect(
      documented,
      `api-surface.md \`ax-feedback.md\` row documents ${documented} personas but ${actual} include {{> ax-feedback}}`,
    ).toBe(actual);
  });
});
