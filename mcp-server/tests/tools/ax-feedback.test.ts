import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtemp, rm, readFile, writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { createHash } from 'crypto';
import { _internal } from '../../src/tools/ax-feedback.js';
import { AX_CATEGORIES } from '../../src/schema/ax-feedback.js';
import { TOOL_MODULES, registerAllTools } from '../../src/tools/registry.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { resolveProjectPath } from '../../src/utils/project-resolver.js';
import { setStoreContext } from '../../src/storage/store-context.js';
import { StoreRouter } from '../../src/storage/store-router.js';
import { MultiStoreManager } from '../../src/storage/multi-store-manager.js';

// Pass-through spy: handlers call resolveProjectPath through the module-local
// binding, so mocking the import (not `_internal`) is what intercepts calls.
vi.mock('../../src/utils/project-resolver.js', async () => {
  const actual = await vi.importActual<typeof import('../../src/utils/project-resolver.js')>(
    '../../src/utils/project-resolver.js',
  );
  return { ...actual, resolveProjectPath: vi.fn(actual.resolveProjectPath) };
});

const { addAxFeedback, listAxFeedback, updateAxFeedback, deleteAxFeedback, resolveAxTarget, resolveAxProject } = _internal;

type R = { content: { text: string }[]; isError?: boolean };
const json = (r: R) => JSON.parse(r.content[0].text);

describe('tools/ax-feedback.ts', () => {
  let store: string;
  let repoRoot: string;
  const planPath = () => join(repoRoot, 'docs', 'agents', 'plans', '2026-12-16-some-plan');
  const entry = (evidence = 'it hurt', category = 'tooling', severity = 'medium') => ({ category, severity, evidence });

  beforeEach(async () => {
    store = await mkdtemp(join(tmpdir(), 'ax-tool-store-'));
    repoRoot = join(await mkdtemp(join(tmpdir(), 'ax-tool-ws-')), 'my-repo');
    await mkdir(planPath(), { recursive: true });
  });
  afterEach(async () => {
    await rm(store, { recursive: true, force: true });
    await rm(join(repoRoot, '..'), { recursive: true, force: true });
  });

  const add = (extra: Record<string, unknown> = {}) =>
    addAxFeedback({ repository_name: 'my-repo', agent: 'Developer', entries: [entry()], ...extra } as any, store) as Promise<R>;

  describe('add', () => {
    it('records a report and returns a compact acknowledgement', async () => {
      const r = await add({ project_path: planPath(), entries: [entry('a'), entry('b', 'context', 'high')] });
      expect(r.isError).toBeUndefined();
      const out = json(r);
      expect(out.entry_count).toBe(2);
      expect(out.entry_ids).toHaveLength(2);
      expect(out.total_reports).toBe(1);
      expect(out.report_id).toBeTruthy();
      expect(out.recorded_at).toBeTruthy();
      const listed = json(await listAxFeedback({ repository_name: 'my-repo' } as any, store) as R);
      expect(listed.reports[0].project).toBe('2026-12-16-some-plan');
      expect((await add()).isError).toBeUndefined();
      expect(json(await add()).total_reports).toBe(3);
    });

    it('accepts an empty entries array and no project reference', async () => {
      const out = json(await add({ entries: [] }));
      expect(out.entry_count).toBe(0);
      const listed = json(await listAxFeedback({ repository_name: 'my-repo' } as any, store) as R);
      expect(listed.reports[0].project).toBeUndefined();
      expect(listed.reports_without_friction).toBe(1);
    });

    it('does not fail when project detection fails for cwd_path', async () => {
      const r = await add({ repository_name: undefined, cwd_path: repoRoot });
      expect(r.isError).toBeUndefined();
    });

    it('rejects invalid input', async () => {
      const bad: Record<string, unknown>[] = [
        { entries: [entry('x', 'nope')] },
        { entries: [entry('x', 'tooling', 'urgent')] },
        { entries: [entry(), entry(), entry(), entry()] },
        { agent: '' },
        { agent: 'a'.repeat(101) },
        { entries: [entry('')] },
        { entries: [entry('e'.repeat(2001))] },
      ];
      for (const b of bad) {
        const r = await add(b);
        expect(r.isError).toBe(true);
      }
    });

    it('rejects a repository name that derives to unknown, and no reference at all', async () => {
      const r1 = await addAxFeedback({ project_path: '/not/a/plan', agent: 'D', entries: [] } as any, store) as R;
      expect(r1.isError).toBe(true);
      expect(r1.content[0].text).toContain('repository name');
      const r2 = await addAxFeedback({ agent: 'D', entries: [] } as any, store) as R;
      expect(r2.isError).toBe(true);
    });
  });

  describe('resolution', () => {
    it('applies precedence repository_name > project_path > cwd_path', async () => {
      const a = await resolveAxTarget({ repository_name: 'explicit', project_path: planPath(), cwd_path: '/x/other' }, store);
      expect(a.repoName).toBe('explicit');
      const b = await resolveAxTarget({ project_path: planPath(), cwd_path: '/x/other' }, store);
      expect(b.repoName).toBe('my-repo');
      expect(b).toEqual({ storePath: store, repoName: 'my-repo' });
      expect(await resolveAxProject({ project_path: planPath(), cwd_path: '/x/other' })).toBe('2026-12-16-some-plan');
      const c = await resolveAxTarget({ cwd_path: repoRoot }, store);
      expect(c.repoName).toBe('my-repo');
    });
  });

  describe('resolveAxProject', () => {
    it('returns undefined without throwing when nothing resolves', async () => {
      expect(await resolveAxProject({})).toBeUndefined();
      expect(await resolveAxProject({ repository_name: 'my-repo' })).toBeUndefined();
      expect(await resolveAxProject({ cwd_path: repoRoot })).toBeUndefined();
    });

    describe('with a real fixture ledger project', () => {
      let ledgerStore: string;
      afterEach(async () => {
        const legacyRouter = new StoreRouter(null);
        setStoreContext(legacyRouter, new MultiStoreManager(legacyRouter));
        await rm(ledgerStore, { recursive: true, force: true });
      });

      it('returns the slug of the ledger project containing cwd_path', async () => {
        ledgerStore = await mkdtemp(join(tmpdir(), 'ax-tool-ledger-'));
        const slug = '2026-12-16-some-plan';
        const projectDir = join(ledgerStore, 'my-repo', slug);
        await mkdir(projectDir, { recursive: true });
        const stamp = new Date().toISOString();
        await writeFile(join(projectDir, '.meta.json'), JSON.stringify({
          slug, plan_path: planPath(), status: 'IN_PROGRESS', date_created: stamp, last_updated: stamp,
        }));
        const router = new StoreRouter({ stores: [{ id: 'main', path: ledgerStore, label: 'Main' }], default_store: 'main' });
        setStoreContext(router, new MultiStoreManager(router));

        vi.mocked(resolveProjectPath).mockClear();
        expect(await resolveAxProject({ cwd_path: repoRoot })).toBe(slug);
        expect(resolveProjectPath).toHaveBeenLastCalledWith({ cwd_path: repoRoot });
      });
    });

    it('is not needed by update and delete called with a cwd_path', async () => {
      const ids = json(await add()).entry_ids;
      vi.mocked(resolveProjectPath).mockClear();
      const u = await updateAxFeedback({ cwd_path: repoRoot, entry_ids: ids, status: 'resolved' } as any, store) as R;
      expect(u.isError).toBeUndefined();
      expect(json(u).updated).toEqual(ids);
      const d = await deleteAxFeedback({ cwd_path: repoRoot, entry_ids: ids } as any, store) as R;
      expect(d.isError).toBeUndefined();
      expect(resolveProjectPath).not.toHaveBeenCalled();
    });
  });

  describe('duplicate_of', () => {
    const upd = (a: Record<string, unknown>) =>
      updateAxFeedback({ repository_name: 'my-repo', ...a } as any, store) as Promise<R>;

    it('rejects duplicate_of unless status is dismissed', async () => {
      const ids = json(await add({ entries: [entry('a'), entry('b')] })).entry_ids;
      for (const status of ['open', 'resolved']) {
        const r = await upd({ entry_ids: [ids[0]], status, duplicate_of: ids[1] });
        expect(r.isError).toBe(true);
        expect(r.content[0].text).toContain('dismissed');
      }
    });

    it('retires a batch under one survivor and reports re-pointed dependants', async () => {
      const ids = json(await add({ entries: [entry('a'), entry('b'), entry('c')] })).entry_ids;
      ids.push(json(await add({ entries: [entry('d')] })).entry_ids[0]);
      const first = json(await upd({ entry_ids: [ids[1]], status: 'dismissed', duplicate_of: ids[2] }));
      expect(first.duplicate_pointers_repointed).toBe(0);
      const out = json(await upd({ entry_ids: [ids[2], ids[3]], status: 'dismissed', duplicate_of: ids[0] }));
      expect(out.updated).toEqual([ids[2], ids[3]]);
      expect(out.duplicate_pointers_repointed).toBe(1);
      const listed = json(await listAxFeedback({ repository_name: 'my-repo' } as any, store) as R);
      const byId = Object.fromEntries(listed.reports.flatMap((r: any) => r.entries).map((e: any) => [e.id, e]));
      expect(byId[ids[1]].duplicate_of).toBe(ids[0]);
      expect(byId[ids[2]].duplicate_of).toBe(ids[0]);
      expect(byId[ids[3]].duplicate_of).toBe(ids[0]);
    });

    it('reports a clear error for a bad survivor and keeps content non-editable', async () => {
      const ids = json(await add({ entries: [entry('a'), entry('b')] })).entry_ids;
      const r = await upd({ entry_ids: [ids[0]], status: 'dismissed', duplicate_of: '33333333-3333-3333-3333-333333333333' });
      expect(r.isError).toBe(true);
      expect(r.content[0].text).toContain('survivor not found');
      await upd({ entry_ids: [ids[0]], status: 'dismissed', evidence: 'changed' });
      const listed = json(await listAxFeedback({ repository_name: 'my-repo' } as any, store) as R);
      expect(listed.reports[0].entries[0].evidence).toBe('a');
    });

    it('delete reports duplicate_pointers_cleared', async () => {
      const ids = json(await add({ entries: [entry('a'), entry('b')] })).entry_ids;
      await upd({ entry_ids: [ids[1]], status: 'dismissed', duplicate_of: ids[0] });
      const d = json(await deleteAxFeedback({ repository_name: 'my-repo', entry_ids: [ids[0]] } as any, store) as R);
      expect(d.duplicate_pointers_cleared).toBe(1);
    });
  });

  describe('byte-for-byte project isolation', () => {
    it('leaves project files untouched and works without a ledger project', async () => {
      const proj = join(store, 'my-repo', '2026-12-16-some-plan');
      await mkdir(proj, { recursive: true });
      const files = { 'project-ledger.json': '{"a":1}', '.meta.json': '{"b":2}', 'WP-001.json': '{"c":3}' };
      for (const [n, c] of Object.entries(files)) await writeFile(join(proj, n), c);
      const hash = async () => Promise.all(Object.keys(files).map(async (n) =>
        createHash('sha1').update(await readFile(join(proj, n))).digest('hex')));
      const before = await hash();
      const ids = json(await add({ project_path: planPath() })).entry_ids;
      await updateAxFeedback({ repository_name: 'my-repo', entry_ids: ids, status: 'resolved' } as any, store);
      await deleteAxFeedback({ repository_name: 'my-repo', entry_ids: ids } as any, store);
      expect(await hash()).toEqual(before);
    });
  });

  describe('list', () => {
    it('aggregates, filters by status and scope', async () => {
      const r1 = json(await add({ project_path: planPath(), entries: [entry('a', 'tooling', 'low'), entry('b', 'context', 'high')] }));
      await add({ agent: 'QA', entries: [] });
      await add({ agent: 'QA', entries: [entry('c', 'handoff', 'low')] });
      await updateAxFeedback({ repository_name: 'my-repo', entry_ids: [r1.entry_ids[0]], status: 'dismissed' } as any, store);

      const all = json(await listAxFeedback({ repository_name: 'my-repo' } as any, store) as R);
      expect(all.total_reports).toBe(3);
      expect(all.reports_without_friction).toBe(1);
      expect(all.total_entries).toBe(3);
      expect(Object.keys(all.by_category)).toEqual([...AX_CATEGORIES]);
      expect(all.by_category.tooling).toBe(1);
      expect(all.by_severity).toEqual({ low: 2, medium: 0, high: 1 });
      expect(all.by_status).toEqual({ open: 2, resolved: 0, dismissed: 1 });
      expect(all.by_agent.QA).toEqual({ reports: 2, entries: 1, without_friction: 1 });
      expect(all.reports.map((r: any) => r.agent)).toEqual(['Developer', 'QA', 'QA']);

      const open = json(await listAxFeedback({ repository_name: 'my-repo', status: 'open' } as any, store) as R);
      expect(open.total_reports).toBe(2);
      expect(open.reports_without_friction).toBe(0);
      expect(open.total_entries).toBe(2);
      const dis = json(await listAxFeedback({ repository_name: 'my-repo', status: 'dismissed' } as any, store) as R);
      expect(dis.total_entries).toBe(1);
      const res = json(await listAxFeedback({ repository_name: 'my-repo', status: 'resolved' } as any, store) as R);
      expect(res.total_reports).toBe(0);

      const proj = json(await listAxFeedback({ project_path: planPath(), scope: 'project' } as any, store) as R);
      expect(proj.total_reports).toBe(1);
      const noProj = await listAxFeedback({ repository_name: 'my-repo', scope: 'project' } as any, store) as R;
      expect(noProj.isError).toBe(true);
    });

    it('appends unknown stored values to aggregates', async () => {
      const dir = join(store, '.ax-feedback');
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, 'my-repo.json'), JSON.stringify({
        version: 1, last_updated: 'x', reports: [{
          id: '11111111-1111-1111-1111-111111111111', agent: 'A', recorded_at: 'x',
          entries: [{ id: '22222222-2222-2222-2222-222222222222', category: 'weird', severity: 'low', evidence: 'e', status: 'open' }],
        }],
      }));
      const out = json(await listAxFeedback({ repository_name: 'my-repo' } as any, store) as R);
      expect(out.by_category.weird).toBe(1);
      expect(out.by_category.tooling).toBe(0);
    });

    const L = (extra: Record<string, unknown> = {}) =>
      listAxFeedback({ repository_name: 'my-repo', ...extra } as any, store) as Promise<R>;
    const storeFile = () => join(store, '.ax-feedback', 'my-repo.json');

    describe('recurrence, views, filters, paging, sink', () => {
      let ids: string[];
      beforeEach(async () => {
        const a = json(await add({ project_path: planPath(), entries: [entry('a', 'tooling', 'low'), entry('b', 'context', 'high')] }));
        const b = json(await add({ agent: 'QA', entries: [entry('c', 'tooling', 'medium')] }));
        const c = json(await add({ agent: 'Reviewer', entries: [entry('d', 'tooling', 'low')] }));
        await add({ agent: 'QA', entries: [] });
        ids = [...a.entry_ids, ...b.entry_ids, ...c.entry_ids];
        // c and d duplicate a; QA and Reviewer are distinct from Developer.
        await updateAxFeedback({ repository_name: 'my-repo', entry_ids: [ids[2], ids[3]], status: 'dismissed', duplicate_of: ids[0] } as any, store);
      });

      it('counts recurrence on the unfiltered store, in both views', async () => {
        for (const view of ['reports', 'entries']) {
          const out = json(await L({ status: 'open', scope: 'project', project_path: planPath(), view }));
          const entries = view === 'entries' ? out.entries : out.reports.flatMap((r: any) => r.entries);
          const survivor = entries.find((e: any) => e.id === ids[0]);
          expect(survivor.duplicate_count).toBe(2);
          expect(survivor.duplicate_ids.sort()).toEqual([ids[2], ids[3]].sort());
          expect(survivor.distinct_agents).toBe(3);
          const lone = entries.find((e: any) => e.id === ids[1]);
          expect([lone.duplicate_count, lone.duplicate_ids, lone.distinct_agents]).toEqual([0, [], 1]);
        }
      });

      it('leaves the store untouched and derives nothing into it', async () => {
        const before = await readFile(storeFile(), 'utf8');
        await L({ view: 'entries' });
        await L({ limit: 1 });
        const after = await readFile(storeFile(), 'utf8');
        expect(after).toBe(before);
        expect(after).not.toContain('duplicate_count');
        expect(after).not.toContain('distinct_agents');
      });

      it('returns the flat entries view in store order and the default keys otherwise', async () => {
        const flat = json(await L({ view: 'entries' }));
        expect(flat.reports).toBeUndefined();
        expect(flat.entries.map((e: any) => e.id)).toEqual(ids);
        expect(flat.entries[0]).toMatchObject({ agent: 'Developer', project: '2026-12-16-some-plan' });
        expect(flat.entries[0].report_id).toBeTruthy();
        expect(flat.entries[0].recorded_at).toBeTruthy();
        expect(flat.entries[2].project).toBeUndefined();
        expect(flat.entries[2].agent_version).toBeUndefined();

        const def = json(await L());
        expect(def.view).toBe('reports');
        expect(def.entries).toBeUndefined();
        expect(Object.keys(def)).toEqual(expect.arrayContaining(['view', 'returned', 'next_offset', 'sink', 'reports']));
        expect(def.reports).toHaveLength(4);
        expect(def.returned).toBe(4);
        expect(def.next_offset).toBeNull();
        expect(def.sink).toBeNull();
        expect(def.sink_error).toBeUndefined();
      });

      it('narrows by each filter, ANDs across and ORs within, and aggregates the filtered set', async () => {
        const cat = json(await L({ category: ['context'] }));
        expect(cat.total_entries).toBe(1);
        expect(cat.total_reports).toBe(1);
        expect(cat.by_category.context).toBe(1);
        expect(json(await L({ category: ['context', 'tooling'] })).total_entries).toBe(4);
        expect(json(await L({ severity: ['low'] })).total_entries).toBe(2);
        const agent = json(await L({ agent: ['QA'] }));
        expect(agent.total_reports).toBe(2);
        expect(agent.reports_without_friction).toBe(1);
        expect(json(await L({ entry_ids: [ids[1], ids[3]] })).total_entries).toBe(2);
        expect(json(await L({ category: ['tooling'], severity: ['low'], agent: ['Developer'] })).total_entries).toBe(1);
        const combined = json(await L({ entry_ids: [ids[1], ids[3]], category: ['tooling'], view: 'entries' }));
        expect(combined.entries.map((e: any) => e.id)).toEqual([ids[3]]);
        expect(json(await L({ entry_ids: [ids[1], ids[3]], category: ['context', 'tooling'] })).total_entries).toBe(2);
        expect(json(await L({ category: ['other'] })).total_reports).toBe(0);
      });

      it('filters by the stored resolved_by field', async () => {
        const f = JSON.parse(await readFile(storeFile(), 'utf8'));
        f.reports[0].entries[1].resolved_by = 'Planner';
        await writeFile(storeFile(), JSON.stringify(f));
        const out = json(await L({ resolved_by: ['Planner'], view: 'entries' }));
        expect(out.entries.map((e: any) => e.id)).toEqual([ids[1]]);
        expect(json(await L({ resolved_by: ['Nobody'] })).total_entries).toBe(0);
      });

      it('pages reports and entries with stable aggregates', async () => {
        const full = json(await L());
        const p1 = json(await L({ limit: 3 }));
        expect(p1.reports).toHaveLength(3);
        expect(p1.returned).toBe(3);
        expect(p1.next_offset).toBe(3);
        const p2 = json(await L({ limit: 3, offset: 3 }));
        expect(p2.returned).toBe(1);
        expect(p2.next_offset).toBeNull();
        for (const k of ['total_reports', 'total_entries', 'by_category', 'by_severity', 'by_status', 'by_agent']) {
          expect(p1[k]).toEqual(full[k]);
        }
        const e1 = json(await L({ view: 'entries', limit: 2 }));
        expect(e1.entries.map((e: any) => e.id)).toEqual(ids.slice(0, 2));
        expect(e1.next_offset).toBe(2);
        const e2 = json(await L({ view: 'entries', limit: 2, offset: 2 }));
        expect(e2.next_offset).toBeNull();
        expect(e2.total_entries).toBe(4);
        expect((await L({ limit: 0 })).isError).toBe(true);
      });

      it('probes the sink read-only, echoing the root', async () => {
        await mkdir(join(repoRoot, 'docs', 'agents'), { recursive: true });
        await writeFile(join(repoRoot, 'docs', 'agents', 'ax-feedback.jsonl'), '{}\n');
        const out = json(await L({ cwd_path: repoRoot }));
        expect(out.sink).toEqual({ root: repoRoot, pending: true, set_aside: false });
        const sub = json(await L({ cwd_path: join(repoRoot, 'docs') }));
        expect(sub.sink.root).toBe(join(repoRoot, 'docs'));
        expect(sub.sink.pending).toBe(false);
        expect(await readFile(join(repoRoot, 'docs', 'agents', 'ax-feedback.jsonl'), 'utf8')).toBe('{}\n');
      });

      it('survives an unusable cwd_path with sink_error', async () => {
        const r = await L({ cwd_path: 'relative/path' });
        expect(r.isError).toBeUndefined();
        const out = json(r);
        expect(out.sink).toBeNull();
        expect(typeof out.sink_error).toBe('string');
      });
    });
  });

  describe('update', () => {
    it('stamps and clears resolution state and reports not_found', async () => {
      const ids = json(await add()).entry_ids;
      const ghost = '33333333-3333-3333-3333-333333333333';
      const u = json(await updateAxFeedback({ repository_name: 'my-repo', entry_ids: [...ids, ghost], status: 'resolved', resolution: 'plan X' } as any, store) as R);
      expect(u).toEqual({ updated: ids, not_found: [ghost], duplicate_pointers_repointed: 0 });
      let e = json(await listAxFeedback({ repository_name: 'my-repo' } as any, store) as R).reports[0].entries[0];
      expect(e.status).toBe('resolved');
      expect(e.resolution).toBe('plan X');
      expect(e.resolved_at).toBeTruthy();
      expect(e.evidence).toBe('it hurt');
      await updateAxFeedback({ repository_name: 'my-repo', entry_ids: ids, status: 'open' } as any, store);
      e = json(await listAxFeedback({ repository_name: 'my-repo' } as any, store) as R).reports[0].entries[0];
      expect(e.status).toBe('open');
      expect(e.resolution).toBeUndefined();
      expect(e.resolved_at).toBeUndefined();
    });

    it('stores resolved_by, round-trips it through list, and rejects open or non-slug values', async () => {
      const ids = json(await add()).entry_ids;
      const call = (a: Record<string, unknown>) =>
        updateAxFeedback({ repository_name: 'my-repo', entry_ids: ids, ...a } as any, store) as Promise<R>;
      expect((await call({ status: 'open', resolved_by: 'plan-x' })).isError).toBe(true);
      expect((await call({ status: 'resolved', resolved_by: 'docs/plans/plan-x' })).isError).toBe(true);
      expect((await call({ status: 'resolved', resolved_by: 'plan-x' })).isError).toBeUndefined();
      const e = json(await listAxFeedback({ repository_name: 'my-repo' } as any, store) as R).reports[0].entries[0];
      expect(e.resolved_by).toBe('plan-x');
    });

    it('validates status, resolution and id counts', async () => {
      const ids = json(await add()).entry_ids;
      const call = (a: Record<string, unknown>) =>
        updateAxFeedback({ repository_name: 'my-repo', ...a } as any, store) as Promise<R>;
      expect((await call({ entry_ids: ids })).isError).toBe(true);
      expect((await call({ entry_ids: ids, status: 'open', resolution: 'n' })).isError).toBe(true);
      expect((await call({ entry_ids: [], status: 'open' })).isError).toBe(true);
      const many = Array.from({ length: 51 }, (_, i) => `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`);
      expect((await call({ entry_ids: many, status: 'open' })).isError).toBe(true);
      expect((await call({ entry_ids: many.slice(0, 50), status: 'open' })).isError).toBeUndefined();
    });
  });

  describe('delete', () => {
    it('deletes in batches and removes emptied reports, keeping no-friction reports', async () => {
      const a = json(await add({ entries: [entry('a'), entry('b')] }));
      await add({ entries: [] });
      const ghost = '33333333-3333-3333-3333-333333333333';
      const d1 = json(await deleteAxFeedback({ repository_name: 'my-repo', entry_ids: [a.entry_ids[0], ghost] } as any, store) as R);
      expect(d1).toEqual({ deleted: [a.entry_ids[0]], not_found: [ghost], reports_removed: 0, duplicate_pointers_cleared: 0 });
      const d2 = json(await deleteAxFeedback({ repository_name: 'my-repo', entry_ids: [a.entry_ids[1]] } as any, store) as R);
      expect(d2.reports_removed).toBe(1);
      const listed = json(await listAxFeedback({ repository_name: 'my-repo' } as any, store) as R);
      expect(listed.total_reports).toBe(1);
      expect(listed.reports_without_friction).toBe(1);
      expect((await deleteAxFeedback({ repository_name: 'my-repo', entry_ids: [] } as any, store) as R).isError).toBe(true);
    });
  });

  describe('invalid store file', () => {
    it('makes every tool return isError naming the path and leaves the file alone', async () => {
      const dir = join(store, '.ax-feedback');
      await mkdir(dir, { recursive: true });
      const file = join(dir, 'my-repo.json');
      await writeFile(file, '<<<<<<< conflict');
      const id = '33333333-3333-3333-3333-333333333333';
      const results = [
        await add(),
        await listAxFeedback({ repository_name: 'my-repo' } as any, store) as R,
        await updateAxFeedback({ repository_name: 'my-repo', entry_ids: [id], status: 'open' } as any, store) as R,
        await deleteAxFeedback({ repository_name: 'my-repo', entry_ids: [id] } as any, store) as R,
      ];
      for (const r of results) {
        expect(r.isError).toBe(true);
        expect(r.content[0].text).toContain(file);
      }
      expect(await readFile(file, 'utf-8')).toBe('<<<<<<< conflict');
    });
  });

  describe('registration', () => {
    it('lists the module and registers all five tools', () => {
      expect(TOOL_MODULES.map((m) => m.id)).toContain('ax-feedback');
      const names = registerAllTools(new McpServer({ name: 't', version: '0' }));
      for (const n of ['add', 'list', 'update', 'delete', 'import']) expect(names).toContain(`ledger_${n}_ax_feedback`);
    });
  });
});
