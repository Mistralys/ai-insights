import { lstat, readFile, rename, unlink } from 'fs/promises';
import type { Stats } from 'fs';
import { isAbsolute, join } from 'path';
import { AX_SINK_MAX_BYTES } from '../schema/ax-feedback.js';

/** Repo-relative path of the transient AX feedback sink written by standalone agents. */
export const AX_SINK_RELATIVE_PATH = 'docs/agents/ax-feedback.jsonl';

/** Repo-relative path the sink is renamed to while it is being imported. */
export const AX_SINK_SET_ASIDE_RELATIVE_PATH = `${AX_SINK_RELATIVE_PATH}.importing`;

export type AxSinkClaim =
  | { state: 'none' }
  | { state: 'claimed' | 'resumed'; text: string; more_pending: boolean };

function isMissing(err: unknown): boolean {
  return (err as NodeJS.ErrnoException)?.code === 'ENOENT';
}

/** lstat that maps a missing path to null. */
async function lstatOrNull(path: string): Promise<Stats | null> {
  try {
    return await lstat(path);
  } catch (err) {
    if (isMissing(err)) return null;
    throw err;
  }
}

/** Refuse anything that is not a plain, size-capped regular file (symlinks included). */
function assertSafeFile(stats: Stats, label: string): void {
  if (!stats.isFile() || stats.isSymbolicLink()) {
    throw new Error(`AX sink ${label} is not a regular file; refusing to import it.`);
  }
  if (stats.size > AX_SINK_MAX_BYTES) {
    throw new Error(
      `AX sink ${label} is ${stats.size} bytes, exceeding the ${AX_SINK_MAX_BYTES} byte limit; refusing to import it.`,
    );
  }
}

async function assertRepoRoot(repoRoot: string): Promise<void> {
  if (typeof repoRoot !== 'string' || !isAbsolute(repoRoot)) {
    throw new Error('repoRoot must be an absolute path.');
  }
  const stats = await lstatOrNull(repoRoot);
  if (!stats || !stats.isDirectory()) {
    throw new Error(`repoRoot does not exist or is not a directory: ${repoRoot}`);
  }
}

/**
 * Claim the AX sink for import by renaming it aside, or resume a set-aside left
 * by an interrupted import. The set-aside is never renamed over. The paths are
 * server constants resolved under `repoRoot`; nothing is taken from the caller.
 */
export async function claimAxSink(repoRoot: string): Promise<AxSinkClaim> {
  await assertRepoRoot(repoRoot);
  const sinkPath = join(repoRoot, AX_SINK_RELATIVE_PATH);
  const asidePath = join(repoRoot, AX_SINK_SET_ASIDE_RELATIVE_PATH);

  const asideStats = await lstatOrNull(asidePath);
  const sinkStats = await lstatOrNull(sinkPath);

  if (asideStats) {
    assertSafeFile(asideStats, 'set-aside');
    const text = await readFile(asidePath, 'utf8');
    return { state: 'resumed', text, more_pending: sinkStats !== null };
  }

  if (!sinkStats) return { state: 'none' };

  assertSafeFile(sinkStats, 'file');
  await rename(sinkPath, asidePath);
  const text = await readFile(asidePath, 'utf8');
  return { state: 'claimed', text, more_pending: false };
}

/** Remove the set-aside after a successful import. Idempotent. */
export async function releaseAxSink(repoRoot: string): Promise<void> {
  await assertRepoRoot(repoRoot);
  try {
    await unlink(join(repoRoot, AX_SINK_SET_ASIDE_RELATIVE_PATH));
  } catch (err) {
    if (!isMissing(err)) throw err;
  }
}
