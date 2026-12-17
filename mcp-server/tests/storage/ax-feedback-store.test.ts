import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readFile, writeFile, mkdir } from 'fs/promises';
import { randomUUID } from 'crypto';
import { join } from 'path';
import { tmpdir } from 'os';
import {
  axFeedbackDir,
  axFeedbackPath,
  readAxFeedbackFile,
  appendAxReport,
  updateAxEntryStatus,
  deleteAxEntries,
  importAxReports,
  AxFeedbackFileInvalidError,
} from '../../src/storage/ax-feedback-store.js';
import { LedgerStore } from '../../src/storage/ledger-store.js';
import type { AxImportItem } from '../../src/utils/ax-sink-parser.js';
import { atomicWriteJson } from '../../src/storage/atomic-writer.js';

const REPO = 'ai-insights';

describe('storage/ax-feedback-store.ts', () => {
  let store: string;

  beforeEach(async () => {
    store = await mkdtemp(join(tmpdir(), 'ax-store-test-'));
  });

  afterEach(async () => {
    await rm(store, { recursive: true, force: true });
  });

  const input = (evidence: string, n = 1) => ({
    agent: 'Developer',
    entries: Array.from({ length: n }, (_, i) => ({
      category: 'tooling' as const,
      severity: 'low' as const,
      evidence: `${evidence}${i}`,
    })),
  });

  async function writeRaw(content: string): Promise<void> {
    await mkdir(axFeedbackDir(store), { recursive: true });
    await writeFile(axFeedbackPath(store, REPO), content, 'utf-8');
  }

  it('reads a missing file as an empty log and creates nothing', async () => {
    const f = await readAxFeedbackFile(store, REPO);
    expect(f.version).toBe(1);
    expect(f.reports).toEqual([]);
    await expect(readFile(axFeedbackPath(store, REPO), 'utf-8')).rejects.toThrow();
  });

  it('creates the file on first append and keeps recording order', async () => {
    await appendAxReport(store, REPO, input('first'));
    await appendAxReport(store, REPO, input('second'));
    expect(axFeedbackPath(store, REPO)).toBe(join(store, '.ax-feedback', `${REPO}.json`));
    const raw = JSON.parse(await readFile(axFeedbackPath(store, REPO), 'utf-8'));
    expect(raw.version).toBe(1);
    expect(typeof raw.last_updated).toBe('string');
    expect(raw.reports.map((r: any) => r.entries[0].evidence)).toEqual(['first0', 'second0']);
    expect(raw.reports[0].entries[0].status).toBe('open');
  });

  it('stamps resolved_at for closing statuses and clears for open', async () => {
    const { report } = await appendAxReport(store, REPO, input('x', 2));
    const [a, b] = report.entries.map((e) => e.id);
    const missing = randomUUID();

    const r1 = await updateAxEntryStatus(store, REPO, [a, missing], { status: 'resolved', resolution: 'fixed' });
    expect(r1).toEqual({ matched: [a], unmatched: [missing], pointersRepointed: 0 });
    let f = await readAxFeedbackFile(store, REPO);
    expect(f.reports[0].entries[0]).toMatchObject({ status: 'resolved', resolution: 'fixed' });
    expect(f.reports[0].entries[0].resolved_at).toBeTruthy();

    await updateAxEntryStatus(store, REPO, [b], { status: 'dismissed' });
    f = await readAxFeedbackFile(store, REPO);
    expect(f.reports[0].entries[1].status).toBe('dismissed');
    expect(f.reports[0].entries[1].resolved_at).toBeTruthy();

    await updateAxEntryStatus(store, REPO, [a], { status: 'open' });
    f = await readAxFeedbackFile(store, REPO);
    expect(f.reports[0].entries[0].status).toBe('open');
    expect(f.reports[0].entries[0].resolution).toBeUndefined();
    expect(f.reports[0].entries[0].resolved_at).toBeUndefined();
  });

  it('deletes entries, returns matched/unmatched and removes emptied reports', async () => {
    const { report: r1 } = await appendAxReport(store, REPO, input('a', 2));
    await appendAxReport(store, REPO, input('b', 1));
    const missing = randomUUID();
    const [e1, e2] = r1.entries.map((e) => e.id);

    const res = await deleteAxEntries(store, REPO, [e1, missing]);
    expect(res).toEqual({ matched: [e1], unmatched: [missing], reportsRemoved: 0, pointersCleared: 0 });
    expect((await readAxFeedbackFile(store, REPO)).reports).toHaveLength(2);

    await deleteAxEntries(store, REPO, [e2]);
    const f = await readAxFeedbackFile(store, REPO);
    expect(f.reports).toHaveLength(1);
    expect(f.reports[0].id).not.toBe(r1.id);
  });

  describe.each([
    ['unparsable', '<<<<<<< HEAD\n{'],
    ['schema-invalid', JSON.stringify({ version: 1, reports: 'nope' })],
  ])('%s file', (_label, content) => {
    it('throws AxFeedbackFileInvalidError from every operation and leaves bytes unchanged', async () => {
      await writeRaw(content);
      const path = axFeedbackPath(store, REPO);
      const ops: Array<() => Promise<unknown>> = [
        () => readAxFeedbackFile(store, REPO),
        () => appendAxReport(store, REPO, input('x')),
        () => updateAxEntryStatus(store, REPO, [randomUUID()], { status: 'resolved' }),
        () => deleteAxEntries(store, REPO, [randomUUID()]),
      ];
      for (const op of ops) {
        const err = await op().catch((e) => e);
        expect(err).toBeInstanceOf(AxFeedbackFileInvalidError);
        expect(err.message).toContain(path);
        expect(err.path).toBe(path);
      }
      expect(await readFile(path, 'utf-8')).toBe(content);
    });
  });

  it('rejects "unknown" and traversal repository names', async () => {
    expect(() => axFeedbackPath(store, 'unknown')).toThrow();
    expect(() => axFeedbackPath(store, '../evil')).toThrow();
    expect(() => axFeedbackPath(store, 'a/b')).toThrow();
    expect(() => axFeedbackPath(store, '')).toThrow();
    await expect(appendAxReport(store, '..', input('x'))).rejects.toThrow();
  });

  it('keeps project enumeration unaffected by .ax-feedback/', async () => {
    const projDir = join(store, 'repo-a', '2026-02-01-proj');
    await mkdir(projDir, { recursive: true });
    await atomicWriteJson(join(projDir, '.meta.json'), { slug: '2026-02-01-proj' });
    await appendAxReport(store, REPO, input('x'));
    const dirs = await LedgerStore.listAllProjectDirs(store);
    expect(dirs).toEqual([projDir]);
  });

  describe('duplicate retirement', () => {
    async function seed(n: number): Promise<string[]> {
      const { report } = await appendAxReport(store, REPO, input('d', n));
      return report.entries.map((e) => e.id);
    }
    async function entries() {
      const f = await readAxFeedbackFile(store, REPO);
      return new Map(f.reports.flatMap((r) => r.entries).map((e) => [e.id, e]));
    }

    it('returns total_reports from appendAxReport', async () => {
      expect((await appendAxReport(store, REPO, input('a'))).total_reports).toBe(1);
      expect((await appendAxReport(store, REPO, input('b'))).total_reports).toBe(2);
    });

    it('retires several ids onto one survivor, tolerating duplicate ids', async () => {
      const [a, b, s] = await seed(3);
      const res = await updateAxEntryStatus(store, REPO, [a, b, a], { status: 'dismissed', duplicate_of: s });
      expect(res.matched).toEqual([a, b, a]);
      expect(res.pointersRepointed).toBe(0);
      const m = await entries();
      expect(m.get(a)!.duplicate_of).toBe(s);
      expect(m.get(b)!.duplicate_of).toBe(s);
      expect(m.get(s)!.duplicate_of).toBeUndefined();
    });

    it('rejects an invalid survivor and writes nothing', async () => {
      const [a, b, s] = await seed(3);
      await updateAxEntryStatus(store, REPO, [b], { status: 'dismissed', duplicate_of: s });
      const before = await readFile(axFeedbackPath(store, REPO), 'utf-8');
      await expect(updateAxEntryStatus(store, REPO, [a], { status: 'dismissed', duplicate_of: randomUUID() })).rejects.toThrow(/not found/);
      await expect(updateAxEntryStatus(store, REPO, [a], { status: 'dismissed', duplicate_of: a })).rejects.toThrow(/among/);
      await expect(updateAxEntryStatus(store, REPO, [a], { status: 'dismissed', duplicate_of: b })).rejects.toThrow(/itself a duplicate/);
      await expect(updateAxEntryStatus(store, REPO, [a], { status: 'resolved', duplicate_of: s })).rejects.toThrow();
      expect(await readFile(axFeedbackPath(store, REPO), 'utf-8')).toBe(before);
    });

    it('re-points dependants when a survivor is retired (A->B, B->C)', async () => {
      const [a, b, c] = await seed(3);
      await updateAxEntryStatus(store, REPO, [a], { status: 'dismissed', duplicate_of: b });
      const res = await updateAxEntryStatus(store, REPO, [b], { status: 'dismissed', duplicate_of: c });
      expect(res.pointersRepointed).toBe(1);
      const m = await entries();
      expect(m.get(a)!.duplicate_of).toBe(c);
      expect(m.get(b)!.duplicate_of).toBe(c);
    });

    it('re-points dependants of two survivors retired in one batch', async () => {
      const [a, b, x, y, c] = await seed(5);
      await updateAxEntryStatus(store, REPO, [x], { status: 'dismissed', duplicate_of: a });
      await updateAxEntryStatus(store, REPO, [y], { status: 'dismissed', duplicate_of: b });
      const res = await updateAxEntryStatus(store, REPO, [a, b], { status: 'dismissed', duplicate_of: c });
      expect(res.pointersRepointed).toBe(2);
      const m = await entries();
      for (const id of [a, b, x, y]) expect(m.get(id)!.duplicate_of).toBe(c);
    });

    it('removes the pointer on open/resolved, keeps it on plain dismissed, leaves dependants alone', async () => {
      const [a, b, s] = await seed(3);
      await updateAxEntryStatus(store, REPO, [a, b], { status: 'dismissed', duplicate_of: s });
      await updateAxEntryStatus(store, REPO, [a], { status: 'dismissed', resolution: 'again' });
      expect((await entries()).get(a)!.duplicate_of).toBe(s);
      await updateAxEntryStatus(store, REPO, [a], { status: 'open' });
      expect((await entries()).get(a)!.duplicate_of).toBeUndefined();
      await updateAxEntryStatus(store, REPO, [b], { status: 'resolved' });
      expect((await entries()).get(b)!.duplicate_of).toBeUndefined();
      // Reopening/resolving a survivor does not touch dependants.
      await updateAxEntryStatus(store, REPO, [a], { status: 'dismissed', duplicate_of: s });
      await updateAxEntryStatus(store, REPO, [s], { status: 'resolved' });
      expect((await entries()).get(a)!.duplicate_of).toBe(s);
    });

    it('clears pointers on delete, tolerating duplicate ids and empty reports', async () => {
      await appendAxReport(store, REPO, { agent: 'Developer', entries: [] });
      const [a, b, s] = await seed(3);
      await updateAxEntryStatus(store, REPO, [a, b], { status: 'dismissed', duplicate_of: s });
      const res = await deleteAxEntries(store, REPO, [s, s]);
      expect(res.pointersCleared).toBe(2);
      expect(res.matched).toEqual([s, s]);
      const m = await entries();
      expect(m.get(a)!.duplicate_of).toBeUndefined();
      expect(m.get(b)!.duplicate_of).toBeUndefined();
    });
  });

  describe('importAxReports', () => {
    const fr = (evidence: string, date = '2026-12-01', agent = 'Developer'): AxImportItem => ({
      kind: 'friction', agent, date, category: 'tooling', severity: 'low', evidence, normalized: false,
    });
    const none = (date = '2026-12-01'): AxImportItem => ({ kind: 'none', agent: 'Developer', date });

    it('imports into an empty store with dated reports, open status and no project', async () => {
      const res = await importAxReports(store, REPO, [fr('a'), fr('b')]);
      expect(res.alreadyStored).toBe(0);
      expect(res.reportIds).toHaveLength(1);
      expect(res.entryIds).toHaveLength(2);
      const file = await readAxFeedbackFile(store, REPO);
      expect(file.reports[0].recorded_at).toBe('2026-12-01T00:00:00Z');
      expect(file.reports[0].project).toBeUndefined();
      expect(file.reports[0].entries.every((e) => e.status === 'open')).toBe(true);
    });

    it('is idempotent: a second import adds nothing and creates no empty report', async () => {
      await importAxReports(store, REPO, [fr('a'), none()]);
      const res = await importAxReports(store, REPO, [fr('a'), none()]);
      expect(res).toEqual({ reportIds: [], entryIds: [], alreadyStored: 2 });
      expect((await readAxFeedbackFile(store, REPO)).reports).toHaveLength(2);
    });

    it('adds only the surplus on partial overlap', async () => {
      await importAxReports(store, REPO, [fr('a')]);
      const res = await importAxReports(store, REPO, [fr('a'), fr('b')]);
      expect(res.alreadyStored).toBe(1);
      expect(res.entryIds).toHaveLength(1);
    });

    it('imports identical items twice into an empty store and once more against a stored one', async () => {
      await importAxReports(store, REPO, [fr('a'), fr('a')]);
      expect((await readAxFeedbackFile(store, REPO)).reports.flatMap((r) => r.entries)).toHaveLength(2);
      const res = await importAxReports(store, REPO, [fr('a'), fr('a'), fr('a')]);
      expect(res.alreadyStored).toBe(2);
      expect(res.entryIds).toHaveLength(1);
    });

    it('matches stored no-friction reports', async () => {
      await appendAxReport(store, REPO, { agent: 'Developer', entries: [] });
      const date = new Date().toISOString().slice(0, 10);
      const res = await importAxReports(store, REPO, [none(date)]);
      expect(res.alreadyStored).toBe(1);
      expect(res.reportIds).toEqual([]);
    });

    it('regroups remaining items into chunks of 3', async () => {
      const res = await importAxReports(store, REPO, ['a', 'b', 'c', 'd'].map((e) => fr(e)));
      expect(res.reportIds).toHaveLength(2);
      const file = await readAxFeedbackFile(store, REPO);
      expect(file.reports.map((r) => r.entries.length)).toEqual([3, 1]);
    });

    it('throws and writes nothing for an unreadable store file', async () => {
      await mkdir(axFeedbackDir(store), { recursive: true });
      const path = axFeedbackPath(store, REPO);
      await writeFile(path, '{ not json');
      await expect(importAxReports(store, REPO, [fr('a')])).rejects.toBeInstanceOf(AxFeedbackFileInvalidError);
      expect(await readFile(path, 'utf8')).toBe('{ not json');
    });

    it('lands concurrent import and append', async () => {
      await Promise.all([
        importAxReports(store, REPO, [fr('a')]),
        appendAxReport(store, REPO, input('b')),
      ]);
      expect((await readAxFeedbackFile(store, REPO)).reports).toHaveLength(2);
    });

    it('re-imports a line whose entry was deleted between runs (accepted limit)', async () => {
      const first = await importAxReports(store, REPO, [fr('a'), fr('b')]);
      await deleteAxEntries(store, REPO, [first.entryIds[0]]);
      const res = await importAxReports(store, REPO, [fr('a'), fr('b')]);
      expect(res.alreadyStored).toBe(1);
      expect(res.entryIds).toHaveLength(1);
    });
  });
});
