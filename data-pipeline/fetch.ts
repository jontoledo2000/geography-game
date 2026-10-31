import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { naturalEarthCountries10m, type PinnedSource } from './sources.ts';

export const CACHE_DIR = join(dirname(fileURLToPath(import.meta.url)), '.cache');

export function cachePath(source: PinnedSource): string {
  return join(CACHE_DIR, source.cacheFile);
}

function sha256(data: Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

function verify(source: PinnedSource, data: Uint8Array): void {
  const actual = sha256(data);
  if (!source.sha256) {
    console.warn(`[fetch] ${source.name}: not pinned yet. sha256 = ${actual}`);
    return;
  }
  if (actual !== source.sha256) {
    throw new Error(
      `[fetch] ${source.name}: sha256 mismatch (expected ${source.sha256}, got ${actual})`,
    );
  }
}

/** Downloads (or reuses the cached copy of) a pinned source and verifies its hash. */
export async function fetchSource(
  source: PinnedSource = naturalEarthCountries10m,
): Promise<string> {
  const path = cachePath(source);
  if (existsSync(path)) {
    verify(source, await readFile(path));
    console.log(`[fetch] cached: ${path}`);
    return path;
  }
  console.log(`[fetch] downloading ${source.url}`);
  const response = await fetch(source.url);
  if (!response.ok) throw new Error(`[fetch] HTTP ${response.status} for ${source.url}`);
  const data = new Uint8Array(await response.arrayBuffer());
  verify(source, data);
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(path, data);
  console.log(`[fetch] saved ${(data.byteLength / 1e6).toFixed(1)} MB to ${path}`);
  return path;
}

if (import.meta.main) {
  await fetchSource();
}
