import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, mkdir, rm, writeFile, readFile, symlink, lstat } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';
import {
  AX_SINK_RELATIVE_PATH,
  AX_SINK_SET_ASIDE_RELATIVE_PATH,
  claimAxSink,
  releaseAxSink,
} from '../../src/storage/ax-sink-file.js';
import { AX_SINK_MAX_BYTES } from '../../src/schema/ax-feedback.js';

async function exists(p: string): Promise<boolean> {
  try {
    await lstat(p);
    return true;
  } catch {
    return false;
  }
}

describe('ax-sink-file', () => {
  let root: string;
  let sink: string;
  let aside: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'ax-sink-'));
    await mkdir(join(root, 'docs/agents'), { recursive: true });
    sink = join(root, AX_SINK_RELATIVE_PATH);
    aside = join(root, AX_SINK_SET_ASIDE_RELATIVE_PATH);
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('exports the specified constants', () => {
    expect(AX_SINK_RELATIVE_PATH).toBe('docs/agents/ax-feedback.jsonl');
    expect(AX_SINK_SET_ASIDE_RELATIVE_PATH).toBe('docs/agents/ax-feedback.jsonl.importing');
  });

  it('rejects relative and missing roots', async () => {
    await expect(claimAxSink('relative/dir')).rejects.toThrow(/absolute/);
    await expect(claimAxSink(join(root, 'nope'))).rejects.toThrow(/does not exist/);
  });

  it('reports none when there is no sink', async () => {
    expect(await claimAxSink(root)).toEqual({ state: 'none' });
    expect(await exists(aside)).toBe(false);
  });

  it('claims a sink by renaming it aside', async () => {
    await writeFile(sink, 'line1\n');
    const result = await claimAxSink(root);
    expect(result).toEqual({ state: 'claimed', text: 'line1\n', more_pending: false });
    expect(await exists(sink)).toBe(false);
    expect(await readFile(aside, 'utf8')).toBe('line1\n');
  });

  it('resumes an existing set-aside without renaming over it', async () => {
    await writeFile(aside, 'old\n');
    const result = await claimAxSink(root);
    expect(result).toEqual({ state: 'resumed', text: 'old\n', more_pending: false });
    expect(await readFile(aside, 'utf8')).toBe('old\n');
  });

  it('reports more_pending when a fresh sink exists beside a set-aside', async () => {
    await writeFile(aside, 'old\n');
    await writeFile(sink, 'new\n');
    const result = await claimAxSink(root);
    expect(result).toMatchObject({ state: 'resumed', text: 'old\n', more_pending: true });
    expect(await readFile(sink, 'utf8')).toBe('new\n');
  });

  it('refuses an oversized sink and leaves it untouched', async () => {
    await writeFile(sink, 'x'.repeat(AX_SINK_MAX_BYTES + 1));
    await expect(claimAxSink(root)).rejects.toThrow(/limit/);
    expect(await exists(sink)).toBe(true);
    expect(await exists(aside)).toBe(false);
  });

  it('refuses an oversized set-aside', async () => {
    await writeFile(aside, 'x'.repeat(AX_SINK_MAX_BYTES + 1));
    await expect(claimAxSink(root)).rejects.toThrow(/limit/);
    expect(await exists(aside)).toBe(true);
  });

  it('refuses a non-regular sink (directory)', async () => {
    await mkdir(sink);
    await expect(claimAxSink(root)).rejects.toThrow(/regular file/);
    expect(await exists(aside)).toBe(false);
  });

  it('refuses a symlinked sink and set-aside', async () => {
    const target = join(root, 'target.txt');
    await writeFile(target, 'secret\n');
    try {
      await symlink(target, sink);
    } catch {
      return; // symlink creation not permitted on this platform
    }
    await expect(claimAxSink(root)).rejects.toThrow(/regular file/);
    expect((await lstat(sink)).isSymbolicLink()).toBe(true);
    expect(await exists(aside)).toBe(false);

    await rm(sink);
    await symlink(target, aside);
    await expect(claimAxSink(root)).rejects.toThrow(/regular file/);
    expect(await readFile(target, 'utf8')).toBe('secret\n');
  });

  it('releases the set-aside and is idempotent', async () => {
    await writeFile(aside, 'old\n');
    await releaseAxSink(root);
    expect(await exists(aside)).toBe(false);
    await expect(releaseAxSink(root)).resolves.toBeUndefined();
  });
});
