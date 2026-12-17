import { describe, it, expect } from 'vitest';
import {
  parseAxSinkText, groupImportItems, frictionIdentityKey, noFrictionIdentityKey,
  importItemIdentityKey, AX_SKIP_TEXT_MAX,
} from '../../src/utils/ax-sink-parser.js';
import { AX_EVIDENCE_MAX, AX_AGENT_MAX, AX_LOC_MAX } from '../../src/schema/ax-feedback.js';

const line = (o: Record<string, unknown>) => JSON.stringify(o);
const f = { agent: 'A', agent_version: '1.0', date: '2026-12-11', category: 'tooling', severity: 'medium', evidence: 'ev' };

describe('parseAxSinkText', () => {
  it('parses friction and none lines, ignoring blank lines', () => {
    const r = parseAxSinkText([line(f), '', '   ', line({ agent: 'A', date: '2026-12-11', category: 'none' })].join('\n'));
    expect(r.skipped).toEqual([]);
    expect(r.items).toHaveLength(2);
    expect(r.items[0]).toMatchObject({ kind: 'friction', category: 'tooling', normalized: false });
    expect(r.items[1]).toEqual({ kind: 'none', agent: 'A', date: '2026-12-11' });
  });
  it('handles CRLF', () => {
    expect(parseAxSinkText(`${line(f)}\r\n${line(f)}\r\n`).items).toHaveLength(2);
  });
  it.each([
    ['not json', '{nope', 'not valid JSON'],
    ['array', '[1]', 'not a JSON object'],
    ['scalar', '3', 'not a JSON object'],
    ['null', 'null', 'not a JSON object'],
    ['missing agent', line({ ...f, agent: undefined }), 'agent'],
    ['missing date', line({ ...f, date: undefined }), 'date'],
    ['missing category', line({ ...f, category: undefined }), 'category'],
    ['missing severity', line({ ...f, severity: undefined }), 'severity'],
    ['missing evidence', line({ ...f, evidence: undefined }), 'evidence'],
    ['blank evidence', line({ ...f, evidence: '   ' }), 'evidence'],
    ['non-string agent', line({ ...f, agent: 5 }), 'agent'],
    ['non-string loc', line({ ...f, loc: 5 }), 'loc'],
    ['bad date', line({ ...f, date: '2026-13-40' }), 'date'],
    ['non-leap date', line({ ...f, date: '2026-02-29' }), 'date'],
    ['bad severity', line({ ...f, severity: 'critical' }), 'severity'],
    ['long evidence', line({ ...f, evidence: 'a'.repeat(AX_EVIDENCE_MAX + 1) }), 'evidence'],
    ['long agent', line({ ...f, agent: 'a'.repeat(AX_AGENT_MAX + 1) }), 'agent'],
    ['long loc', line({ ...f, loc: 'a'.repeat(AX_LOC_MAX + 1) }), 'loc'],
  ])('skips %s', (_n, text, fragment) => {
    const r = parseAxSinkText(`${line(f)}\n${text}`);
    expect(r.items).toHaveLength(1);
    expect(r.skipped).toHaveLength(1);
    expect(r.skipped[0].line).toBe(2);
    expect(r.skipped[0].reason).toContain(fragment);
  });
  it('truncates skipped text', () => {
    const r = parseAxSinkText('x'.repeat(1000));
    expect(r.skipped[0].text).toHaveLength(AX_SKIP_TEXT_MAX);
  });
  it('accepts fields at the limit', () => {
    expect(parseAxSinkText(line({ ...f, evidence: 'a'.repeat(AX_EVIDENCE_MAX) })).items).toHaveLength(1);
  });
  it('ignores unknown keys', () => {
    const r = parseAxSinkText(line({ ...f, extra: { a: 1 } }));
    expect(r.items[0]).not.toHaveProperty('extra');
  });
  it('normalises an unknown category to other', () => {
    const it0 = parseAxSinkText(line({ ...f, category: 'weird' })).items[0];
    expect(it0).toMatchObject({ category: 'other', normalized: true });
  });
  it('treats none as no-friction regardless of other keys', () => {
    const r = parseAxSinkText(line({ ...f, category: 'none', severity: 'bogus', evidence: 7 }));
    expect(r.skipped).toEqual([]);
    expect(r.items[0].kind).toBe('none');
  });
  it('trims strings and omits empty optional values', () => {
    const it0 = parseAxSinkText(line({ ...f, agent: '  A  ', agent_version: ' ', improvement: '', loc: '  x  ' })).items[0];
    expect(it0).toMatchObject({ agent: 'A', loc: 'x' });
    expect(it0).not.toHaveProperty('agent_version');
    expect(it0).not.toHaveProperty('improvement');
  });
});

describe('groupImportItems', () => {
  const items = (n: number, over: Record<string, unknown> = {}) =>
    parseAxSinkText(Array.from({ length: n }, (_, i) => line({ ...f, evidence: `e${i}`, ...over })).join('\n')).items;

  it('chunks friction items of one group by 3', () => {
    const d = groupImportItems(items(7));
    expect(d.map(x => x.entries.length)).toEqual([3, 3, 1]);
  });
  it('groups per agent, version and date in first-appearance order', () => {
    const all = parseAxSinkText([
      line({ ...f, agent: 'B' }), line(f), line({ ...f, agent: 'B' }), line({ ...f, date: '2026-12-12' }),
      line({ ...f, agent_version: '2.0' }),
    ].join('\n')).items;
    const d = groupImportItems(all);
    expect(d.map(x => [x.agent, x.agent_version, x.date, x.entries.length])).toEqual([
      ['B', '1.0', '2026-12-11', 2], ['A', '1.0', '2026-12-11', 1],
      ['A', '1.0', '2026-12-12', 1], ['A', '2.0', '2026-12-11', 1],
    ]);
  });
  it('makes each none line its own empty report', () => {
    const all = parseAxSinkText([
      line({ agent: 'A', date: '2026-12-11', category: 'none' }),
      line({ agent: 'A', date: '2026-12-11', category: 'none' }), line(f),
    ].join('\n')).items;
    const d = groupImportItems(all);
    expect(d.map(x => x.entries.length)).toEqual([0, 0, 1]);
    expect(d[0]).not.toHaveProperty('agent_version');
  });
  it('returns nothing for no items', () => {
    expect(groupImportItems([])).toEqual([]);
  });
});

describe('identity keys', () => {
  const base = { agent: 'A', agent_version: '1', date: '2026-12-11', category: 'tooling', severity: 'low', evidence: 'e', improvement: 'i', loc: 'l' };
  it('is stable and differs per field', () => {
    expect(frictionIdentityKey(base)).toBe(frictionIdentityKey({ ...base }));
    const variants: Array<Record<string, string>> = [
      { agent: 'B' }, { agent_version: '2' }, { date: '2026-12-12' }, { category: 'other' },
      { severity: 'high' }, { evidence: 'f' }, { improvement: 'j' }, { loc: 'm' },
    ];
    const keys = new Set([frictionIdentityKey(base), ...variants.map(v => frictionIdentityKey({ ...base, ...v }))]);
    expect(keys.size).toBe(variants.length + 1);
  });
  it('does not collide across field boundaries', () => {
    expect(frictionIdentityKey({ ...base, evidence: 'a', improvement: 'b' }))
      .not.toBe(frictionIdentityKey({ ...base, evidence: 'ab', improvement: '' }));
  });
  it('keys none lines by agent, version and date', () => {
    const n = { agent: 'A', agent_version: '1', date: '2026-12-11' };
    expect(noFrictionIdentityKey(n)).toBe(noFrictionIdentityKey({ ...n }));
    expect(new Set([noFrictionIdentityKey(n), noFrictionIdentityKey({ ...n, agent: 'B' }),
      noFrictionIdentityKey({ ...n, agent_version: '2' }), noFrictionIdentityKey({ ...n, date: '2026-12-12' })]).size).toBe(4);
    expect(noFrictionIdentityKey(n)).not.toBe(frictionIdentityKey(base));
  });
  it('dispatches by item kind', () => {
    const [a, b] = parseAxSinkText([line(f), line({ agent: 'A', date: '2026-12-11', category: 'none' })].join('\n')).items;
    expect(importItemIdentityKey(a)).toBe(frictionIdentityKey(a as never));
    expect(importItemIdentityKey(b)).toBe(noFrictionIdentityKey(b));
  });
});
