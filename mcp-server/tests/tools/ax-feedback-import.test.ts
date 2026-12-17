import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readFile, writeFile, mkdir, access, symlink } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import { _internal } from '../../src/tools/ax-feedback.js';
import { AX_SINK_MAX_BYTES } from '../../src/schema/ax-feedback.js';
import { StoreRouter } from '../../src/storage/store-router.js';
import { MultiStoreManager } from '../../src/storage/multi-store-manager.js';
import { setStoreContext } from '../../src/storage/store-context.js';

const { importAxFeedback, addAxFeedback, listAxFeedback } = _internal;

type R = { content: { text: string }[]; isError?: boolean };
const json = (r: R) => JSON.parse(r.content[0].text);
const exists = (p: string) => access(p).then(() => true, () => false);

describe('ledger_import_ax_feedback', () => {
  let store: string;
  let root: string;
  let repoRoot: string;
  const sink = () => join(repoRoot, 'docs', 'agents', 'ax-feedback.jsonl');
  const aside = () => `${sink()}.importing`;
  const line = (o: Record<string, unknown>) => JSON.stringify({ agent: 'Developer', date: '2026-12-10', ...o });
  const friction = (evidence = 'it hurt', extra: Record<string, unknown> = {}) =>
    line({ category: 'tooling', severity: 'medium', evidence, ...extra });
  const imp = (extra: Record<string, unknown> = {}) =>
    importAxFeedback({ cwd_path: repoRoot, ...extra } as any, store) as Promise<R>;
  const list = async () => json(await listAxFeedback({ repository_name: 'my-repo' } as any, store) as R);

  beforeEach(async () => {
    store = await mkdtemp(join(tmpdir(), 'ax-imp-store-'));
    root = await mkdtemp(join(tmpdir(), 'ax-imp-ws-'));
    repoRoot = join(root, 'my-repo');
    await mkdir(join(repoRoot, 'docs', 'agents', 'plans', '2026-12-16-some-plan'), { recursive: true });
  });
  afterEach(async () => {
    await rm(store, { recursive: true, force: true });
    await rm(root, { recursive: true, force: true });
  });

  it('imports a sink, removes the set-aside and sets no project', async () => {
    await writeFile(sink(), [
      friction('a'),
      friction('b', { category: 'weird-category' }),
      line({ category: 'none' }),
      'not json',
    ].join('\n') + '\n');
    const out = json(await imp());
    expect(out.repository).toBe('my-repo');
    expect(out.sink).toEqual({ state: 'claimed', lines_read: 4, more_pending: false });
    expect(out.imported.entries).toBe(2);
    expect(out.imported.reports).toBe(2);
    expect(out.imported.no_friction_reports).toBe(1);
    expect(out.normalized_categories).toBe(1);
    expect(out.skipped_total).toBe(1);
    expect(out.skipped[0]).toMatchObject({ line: 4, reason: 'not valid JSON', text: 'not json' });
    expect(out.set_aside_removed).toBe(true);
    expect(out.total_reports).toBe(2);
    expect(await exists(sink())).toBe(false);
    expect(await exists(aside())).toBe(false);
    const listed = await list();
    expect(listed.reports.every((r: any) => r.project === undefined)).toBe(true);
    expect(listed.reports.some((r: any) => r.recorded_at === '2026-12-10T00:00:00Z')).toBe(true);
  });

  it('reports state none when there is no sink', async () => {
    const out = json(await imp());
    expect(out.sink).toEqual({ state: 'none', lines_read: 0, more_pending: false });
    expect(out.imported.reports).toBe(0);
    expect(out.set_aside_removed).toBe(false);
    expect(out.total_reports).toBe(0);
  });

  it('counts imported no-friction reports', async () => {
    await writeFile(sink(), line({ category: 'none' }) + '\n');
    const out = json(await imp());
    expect(out.imported.no_friction_reports).toBe(1);
    expect(out.imported.entries).toBe(0);
  });

  it('errors on an unreadable store and leaves the sink untouched', async () => {
    const dir = join(store, '.ax-feedback');
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'my-repo.json'), '<<<<<<< conflict');
    await writeFile(sink(), friction() + '\n');
    const r = await imp();
    expect(r.isError).toBe(true);
    expect(await exists(sink())).toBe(true);
    expect(await exists(aside())).toBe(false);
  });

  it('removes an already-imported set-aside without adding anything', async () => {
    await writeFile(sink(), friction('same') + '\n');
    await imp();
    await writeFile(aside(), friction('same') + '\n');
    const out = json(await imp());
    expect(out.sink.state).toBe('resumed');
    expect(out.imported.entries).toBe(0);
    expect(out.already_imported).toBe(1);
    expect(out.set_aside_removed).toBe(true);
    expect(out.total_reports).toBe(1);
    expect(await exists(aside())).toBe(false);
  });

  it('reports more_pending when a fresh sink exists during a resume', async () => {
    await writeFile(aside(), friction('old') + '\n');
    await writeFile(sink(), friction('new') + '\n');
    const first = json(await imp());
    expect(first.sink).toMatchObject({ state: 'resumed', more_pending: true });
    expect(await exists(sink())).toBe(true);
    const second = json(await imp());
    expect(second.sink.state).toBe('claimed');
    expect(second.total_reports).toBe(2);
  });

  it('refuses an oversize sink without renaming it', async () => {
    await writeFile(sink(), 'x'.repeat(AX_SINK_MAX_BYTES + 1));
    const r = await imp();
    expect(r.isError).toBe(true);
    expect(await exists(sink())).toBe(true);
    expect(await exists(aside())).toBe(false);
  });

  it('refuses a non-regular sink and a symlinked sink without renaming', async () => {
    await mkdir(sink());
    expect((await imp()).isError).toBe(true);
    expect(await exists(aside())).toBe(false);
    await rm(sink(), { recursive: true });
    const target = join(root, 'target.jsonl');
    await writeFile(target, friction() + '\n');
    await symlink(target, sink());
    expect((await imp()).isError).toBe(true);
    expect(await exists(aside())).toBe(false);
  });

  it('caps skipped at 50 and reports the full count with truncated text', async () => {
    const lines = Array.from({ length: 60 }, (_, i) => `bad line ${i} ` + 'y'.repeat(400));
    await writeFile(sink(), lines.join('\n') + '\n');
    const out = json(await imp());
    expect(out.skipped).toHaveLength(50);
    expect(out.skipped_total).toBe(60);
    expect(out.skipped[0].line).toBe(1);
    expect(out.skipped[0].text.length).toBeLessThanOrEqual(300);
  });

  it('honours the repository_name override', async () => {
    await writeFile(sink(), friction() + '\n');
    const out = json(await imp({ repository_name: 'other-repo' }));
    expect(out.repository).toBe('other-repo');
    expect(await exists(join(store, '.ax-feedback', 'other-repo.json'))).toBe(true);
    expect(await exists(join(store, '.ax-feedback', 'my-repo.json'))).toBe(false);
  });

  it('lands both a concurrent import and append', async () => {
    await writeFile(sink(), [friction('a'), friction('b')].join('\n') + '\n');
    const [i, a] = await Promise.all([
      imp(),
      addAxFeedback({ repository_name: 'my-repo', agent: 'QA', entries: [{ category: 'tooling', severity: 'low', evidence: 'x' }] } as any, store) as Promise<R>,
    ]);
    expect(i.isError).toBeUndefined();
    expect(a.isError).toBeUndefined();
    const listed = await list();
    expect(listed.total_entries).toBe(3);
  });

  it('rejects an unregistered repository in multi-store mode', async () => {
    const router = new StoreRouter(
      { stores: [{ id: 's1', path: store }], default_store: 's1' } as any,
      { skipDirCreate: true },
    );
    setStoreContext(router, new MultiStoreManager(router));
    await writeFile(sink(), friction() + '\n');
    const r = await importAxFeedback({ cwd_path: repoRoot } as any) as R;
    expect(r.isError).toBe(true);
    expect(await exists(sink())).toBe(true);
    expect(await readFile(sink(), 'utf8')).toContain('it hurt');
  });
});
