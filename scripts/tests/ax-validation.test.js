/**
 * scripts/tests/ax-validation.test.js
 *
 * Fixture tests for the AX Feedback source and rendered build checks.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { validateAxFields, validateAxFieldsInDirs, discoverAxIncluders, checkRenderedAxBranches, SINK_MARKER, AX_RECONCILIATION_CONTRACT, AX_CONTRACT_RENDERERS, AX_HEADING_RE } from '../lib/ax-validation.js';

const INC = 'Body\n\n1. **AX Feedback:** record it.\n\n{{> ax-feedback}}\n';
const INC_NO_STEP = 'Body\n\n{{> ax-feedback}}\n';
const LEDGER_YAML = 'role: Developer\nax_agent: Developer\nax_ledger: true\nmcp_tools:\n  - tool: ledger_add_ax_feedback\n    purpose: "x"\n';
const STANDALONE_YAML = 'slug: dev\nax_agent: Developer\ninsight_agent: Developer\n';

const run = (y, c) => validateAxFields(y, c, 'p.yaml');

describe('validateAxFields', () => {
  it('passes a ledger persona', () => expect(run(LEDGER_YAML, INC)).toEqual([]));
  it('passes a standalone persona', () => expect(run(STANDALONE_YAML, INC)).toEqual([]));
  it('passes a persona without AX', () => expect(run('slug: x\n', 'Body')).toEqual([]));

  it('errors on include without ax_agent', () =>
    expect(run('slug: x\n', INC).join()).toMatch(/declares no ax_agent/));
  it('errors on ax_agent without include', () =>
    expect(run(STANDALONE_YAML, 'Body').join()).toMatch(/does not include/));
  it('errors when ax_agent differs from role', () =>
    expect(run(LEDGER_YAML.replace('ax_agent: Developer', 'ax_agent: Other'), INC).join()).toMatch(/differs from role/));
  it('errors when a role includer lacks ax_ledger', () =>
    expect(run('role: Developer\nax_agent: Developer\n', INC).join()).toMatch(/lacks ax_ledger: true/));
  it('errors on ax_ledger without role', () =>
    expect(run('ax_agent: A\nax_ledger: true\nmcp_tools:\n  - tool: ledger_add_ax_feedback\n', INC).join()).toMatch(/has no role/));
  it('errors on ax_ledger without the mcp tool', () =>
    expect(run('role: Developer\nax_agent: Developer\nax_ledger: true\n', INC).join()).toMatch(/no ledger_add_ax_feedback entry/));
  it('errors when ax_agent differs from insight_agent', () =>
    expect(run('ax_agent: A\ninsight_agent: B\n', INC).join()).toMatch(/differs from insight_agent/));

  it('ignores a comment-wrapped include', () => {
    expect(run('slug: x\n', '{{!-- {{> ax-feedback}} --}}')).toEqual([]);
    expect(run(STANDALONE_YAML, '{{!-- {{> ax-feedback}} --}}').join()).toMatch(/does not include/);
  });
});

describe('ax-step rule', () => {
  it('errors naming the persona and the expected step', () => {
    const e = validateAxFields(STANDALONE_YAML, INC_NO_STEP, 'dev.yaml').join();
    expect(e).toContain('dev.yaml');
    expect(e).toMatch(/ax-step/);
    expect(e).toContain('**AX Feedback:**');
  });
  it('ignores a step inside a template comment', () =>
    expect(validateAxFields(STANDALONE_YAML, INC_NO_STEP + '{{!-- 1. **AX Feedback:** x --}}', 'p.yaml').join()).toMatch(/ax-step/));
  it('passes with an indented step', () =>
    expect(validateAxFields(STANDALONE_YAML, INC_NO_STEP + '  12. **AX Feedback:** x\n', 'p.yaml')).toEqual([]));
  it('does not apply to non-includers', () =>
    expect(validateAxFields('slug: x\n', 'Body', 'p.yaml')).toEqual([]));
});

describe('validateAxFieldsInDirs', () => {
  let tmp;
  const mk = (suite, name, yaml, md) => {
    const meta = path.join(tmp, suite, 'meta');
    const content = path.join(tmp, suite, 'content');
    fs.mkdirSync(meta, { recursive: true });
    fs.mkdirSync(content, { recursive: true });
    fs.writeFileSync(path.join(meta, name + '.yaml'), yaml);
    fs.writeFileSync(path.join(content, name + '.md'), md);
  };
  beforeAll(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ax-val-'));
    mk('ledger', 'dev', LEDGER_YAML, INC);
    mk('ledger', 'commented', 'slug: c\n', '{{!-- {{> ax-feedback}} --}}');
    mk('standalone', 'bad', 'slug: x\n', INC);
    mk('ledger-support', 'bad2', 'slug: y\n', INC);
    mk('ledger-support', '_shared', 'slug: z\n', INC);
  });
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('covers every suite and skips _-prefixed YAML and missing dirs', () => {
    const list = ['ledger', 'standalone', 'ledger-support', 'missing'].map(s => ({
      metaDir: path.join(tmp, s, 'meta'), contentDir: path.join(tmp, s, 'content'),
    }));
    const errors = validateAxFieldsInDirs(list);
    expect(errors).toHaveLength(2);
    expect(errors.join()).toContain('bad.yaml');
    expect(errors.join()).toContain('bad2.yaml');
    expect(errors.join()).not.toContain('_shared');
  });

  it('discoverAxIncluders returns includers only', () => {
    const list = ['ledger', 'standalone', 'ledger-support', 'missing'].map(s => ({
      metaDir: path.join(tmp, s, 'meta'), contentDir: path.join(tmp, s, 'content'),
    }));
    const found = discoverAxIncluders(list);
    expect(found.map(f => f.yamlFile).sort()).toEqual(['bad.yaml', 'bad2.yaml', 'dev.yaml']);
    const dev = found.find(f => f.yamlFile === 'dev.yaml');
    expect(dev.metaPath).toBe(path.join(tmp, 'ledger', 'meta', 'dev.yaml'));
    expect(dev.contentPath).toBe(path.join(tmp, 'ledger', 'content', 'dev.md'));
    expect(dev.yamlText).toBe(LEDGER_YAML);
    expect(dev.contentText).toBe(INC);
  });

  it('still reports a stray ax_agent on a non-includer', () => {
    mk('standalone', 'stray', STANDALONE_YAML, 'Body');
    const errors = validateAxFieldsInDirs([{ metaDir: path.join(tmp, 'standalone', 'meta'), contentDir: path.join(tmp, 'standalone', 'content') }]);
    expect(errors.join()).toMatch(/stray.yaml: declares ax_agent but does not include/);
  });
});

describe('checkRenderedAxBranches', () => {
  let tmp, ledgerYaml, plainYaml;
  const LEDGER_TEXT = '## AX Feedback\nCall `ledger_add_ax_feedback` now.';
  const SINK_TEXT = '## AX Feedback\nthe durable copy is a transient, gitignored sink file.';
  const res = (yamlPath, content) => ({ suite: 's', target: 't', personaYamlPath: yamlPath, content });

  beforeAll(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ax-rend-'));
    ledgerYaml = path.join(tmp, 'l.yaml');
    plainYaml = path.join(tmp, 'p.yaml');
    fs.writeFileSync(ledgerYaml, LEDGER_YAML);
    fs.writeFileSync(plainYaml, STANDALONE_YAML);
  });
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it('accepts the correct pair', () =>
    expect(checkRenderedAxBranches([res(ledgerYaml, LEDGER_TEXT), res(plainYaml, SINK_TEXT)])).toEqual([]));
  it('ignores output without an AX section', () =>
    expect(checkRenderedAxBranches([res(plainYaml, 'nothing')])).toEqual([]));
  it('flags a ledger persona with the sink branch', () =>
    expect(checkRenderedAxBranches([res(ledgerYaml, SINK_TEXT)]).join()).toMatch(/renders no ledger_add_ax_feedback/));
  it('flags a standalone persona with the ledger branch', () =>
    expect(checkRenderedAxBranches([res(plainYaml, LEDGER_TEXT)]).join()).toMatch(/non-ledger persona renders ledger_add_ax_feedback/));
  it('flags unresolved variables', () => {
    expect(checkRenderedAxBranches([res(plainYaml, SINK_TEXT + ' {{ax_agent}}')]).join()).toContain('{{ax_agent}}');
    expect(checkRenderedAxBranches([res(plainYaml, SINK_TEXT + ' {{version}}')]).join()).toContain('{{version}}');
  });
  const LIFECYCLE = ['ledger_update_ax_feedback', 'ledger_delete_ax_feedback', 'ledger_import_ax_feedback'];

  it.each(LIFECYCLE)('flags %s rendered by a non-owner, naming tool and persona', (tool) => {
    const errors = checkRenderedAxBranches([res(plainYaml, tool), res(ledgerYaml, LEDGER_TEXT + ' ' + tool)]).join('\n');
    expect(errors).toContain(tool);
    expect(errors).toContain('s/p [t]');
    expect(errors).toContain('s/l [t]');
    expect(errors).toContain('ledger-ax-curator');
  });

  describe('with the owner persona', () => {
    let ownerYaml;
    const C = ' Entry ID | Outcome | Change';
    beforeAll(() => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ax-owner-'));
      ownerYaml = path.join(dir, 'ledger-ax-curator.yaml');
      fs.writeFileSync(ownerYaml, LEDGER_YAML);
    });

    it('passes when the owner renders all three tools', () =>
      expect(checkRenderedAxBranches([res(ownerYaml, LEDGER_TEXT + C + ' ' + LIFECYCLE.join(' '))])).toEqual([]));

    it.each(LIFECYCLE)('flags the owner missing %s', (tool) => {
      const text = LEDGER_TEXT + C + ' ' + LIFECYCLE.filter(t => t !== tool).join(' ');
      const errors = checkRenderedAxBranches([res(ownerYaml, text)]);
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain(`does not render ${tool}`);
    });

    it('still flags non-owners alongside the owner', () => {
      const errors = checkRenderedAxBranches([
        res(ownerYaml, LEDGER_TEXT + C + ' ' + LIFECYCLE.join(' ')),
        res(plainYaml, 'ledger_import_ax_feedback'),
      ]);
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain('s/p [t]');
    });
  });

  describe('reconciliation contract parity', () => {
    let dir, curatorYaml, plannerYaml;
    beforeAll(() => {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ax-contract-'));
      curatorYaml = path.join(dir, 'ledger-ax-curator.yaml');
      plannerYaml = path.join(dir, '1-planner.yaml');
      fs.writeFileSync(curatorYaml, LEDGER_YAML);
      fs.writeFileSync(plannerYaml, LEDGER_YAML);
    });
    afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
    const TOOLS = LIFECYCLE.join(' ');

    it('exports the contract constants', () => {
      expect(AX_RECONCILIATION_CONTRACT).toBe('Entry ID | Outcome | Change');
      expect(AX_CONTRACT_RENDERERS['1-planner']).toBe('| Entry ID | Outcome | Change |');
    });
    it('fails a listed slug missing the string', () => {
      const errors = checkRenderedAxBranches([res(curatorYaml, 'plain ' + TOOLS)]);
      expect(errors.join()).toContain('renders no AX reconciliation contract "Entry ID | Outcome | Change"');
      expect(errors.join()).toContain('s/ledger-ax-curator [t]');
    });
    it('passes a listed slug carrying the string', () =>
      expect(checkRenderedAxBranches([res(curatorYaml, 'Entry ID | Outcome | Change ' + TOOLS)])).toEqual([]));
    it('fails 1-planner with the phrase only in prose', () =>
      expect(checkRenderedAxBranches([res(plannerYaml, 'columns Entry ID | Outcome | Change in prose')]).join())
        .toContain('renders no AX reconciliation contract "| Entry ID | Outcome | Change |"'));
    it('passes 1-planner with the piped header', () =>
      expect(checkRenderedAxBranches([res(plannerYaml, '| Entry ID | Outcome | Change |')])).toEqual([]));
    it('accepts the bare phrase for ledger-ax-curator', () =>
      expect(checkRenderedAxBranches([res(curatorYaml, 'x Entry ID | Outcome | Change ' + TOOLS)])).toEqual([]));
    it('does not check an unlisted slug', () =>
      expect(checkRenderedAxBranches([res(plainYaml, 'nothing')])).toEqual([]));
  });

  describe('exact heading trigger', () => {
    it('exports a line-anchored regex', () => expect(AX_HEADING_RE.test('a\n## AX Feedback\nb')).toBe(true));
    it('ignores headings that merely contain the phrase', () => {
      const text = '## AX Feedback Ownership\n### AX Feedback\n## AX Feedback Summary\n';
      expect(checkRenderedAxBranches([res(plainYaml, text)])).toEqual([]);
    });
    it('still fails an exact line without sink text', () =>
      expect(checkRenderedAxBranches([res(plainYaml, 'x\n## AX Feedback\nnothing')]).join())
        .toContain('renders no standalone sink text'));
    it('matches a CRLF heading and still rejects look-alikes', () => {
      expect(AX_HEADING_RE.test('## AX Feedback\r\nb')).toBe(true);
      expect(AX_HEADING_RE.test('## AX Feedback Ownership\r\n')).toBe(false);
      expect(AX_HEADING_RE.test('### AX Feedback\r\n')).toBe(false);
    });
    it('flags a ledger-branch error in a CRLF-rendered fixture', () =>
      expect(checkRenderedAxBranches([res(ledgerYaml, '## AX Feedback\r\nnothing')]).join())
        .toMatch(/renders no ledger_add_ax_feedback/));
    it('enters on trailing spaces', () =>
      expect(checkRenderedAxBranches([res(plainYaml, '## AX Feedback  \t\nnothing')]).join())
        .toContain('renders no standalone sink text'));
  });

  it('exports the sink marker the standalone branch is detected by', () =>
    expect(SINK_TEXT).toContain(SINK_MARKER));
});
