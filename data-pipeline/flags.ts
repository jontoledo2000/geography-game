/**
 * Flags of the game-set countries, copied unmodified from fonttools/region-flags at a pinned
 * commit into public/flags/<hash>.svg — a neutral name: the first 16 hex digits of its SHA-256 — (with the source's COPYING), plus src/data/flags.json with
 * the hash and the official proportion (width / height) of each file.
 *
 *   npm run data:flags
 *
 * The files are not optimised: lossless clean-ups would save ~7 % at most (the weight is path
 * data) and anything more would change the drawing. See docs/geo/banderas.md.
 */
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import type { FeatureCollection } from 'geojson';
import type { MapDataset } from '../src/core/geo/types.ts';
import { GAME_SETS } from '../src/data/gameSets.ts';
import { fetchSource } from './fetch.ts';
import { alpha2ById } from './names.ts';
import { regionFlags as SOURCE } from './sources.ts';

/** Problems that make an SVG unsafe to ship (empty = fine). */
export function svgProblems(svg: string): string[] {
  const problems: string[] = [];
  if (!/<svg\b/.test(svg)) problems.push('no <svg> root');
  if (/<script\b/i.test(svg)) problems.push('<script>');
  if (/<foreignObject\b/i.test(svg)) problems.push('<foreignObject>');
  if (/<image\b/i.test(svg)) problems.push('<image>');
  if (/\son[a-z]+\s*=/i.test(svg)) problems.push('event handler attribute');
  for (const m of svg.matchAll(/(?:xlink:)?href\s*=\s*["']([^"']*)["']/g)) {
    if (!m[1]!.startsWith('#')) problems.push(`external href ${m[1]}`);
  }
  if (/url\(\s*['"]?(?!#)/.test(svg)) problems.push('external url()');
  return problems;
}

/** Width / height of the root <svg>: its viewBox, else its width and height. */
export function svgRatio(svg: string): number {
  const root = svg.match(/<svg\b[^>]*>/)?.[0];
  if (!root) throw new Error('no <svg> root');
  const vb = root.match(/viewBox="\s*([-\d.e]+)[\s,]+([-\d.e]+)[\s,]+([-\d.e]+)[\s,]+([-\d.e]+)/);
  if (vb) return Number(vb[3]) / Number(vb[4]);
  const w = parseFloat(root.match(/\bwidth="([\d.]+)/)?.[1] ?? '');
  const h = parseFloat(root.match(/\bheight="([\d.]+)/)?.[1] ?? '');
  if (!(w > 0 && h > 0)) throw new Error('no viewBox nor width/height');
  return w / h;
}

const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

async function download(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`[flags] HTTP ${response.status} for ${url}`);
  return response.text();
}

if (import.meta.main) {
  const dataset = JSON.parse(
    await readFile(new URL('../src/data/europe.json', import.meta.url), 'utf8'),
  ) as MapDataset;
  const countries = JSON.parse(await readFile(await fetchSource(), 'utf8')) as FeatureCollection;
  const alpha2 = alpha2ById(dataset, countries);
  const ids = [...new Set(GAME_SETS.flatMap((s) => s.countryIds))].sort();

  const dir = new URL('../public/flags/', import.meta.url);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });

  const flags: Record<string, { file: string; sha256: string; ratio: number }> = {};
  for (const id of ids) {
    const a2 = alpha2.get(id);
    if (!a2) throw new Error(`[flags] no alpha-2 for ${id}`);
    const svg = await download(`${SOURCE.baseUrl}/svg/${a2}.svg`);
    const problems = svgProblems(svg);
    if (problems.length > 0) throw new Error(`[flags] ${id} (${a2}): ${problems.join(', ')}`);
    // Neutral, content-addressed name: a file name must never give the answer away
    // ("which country is this flag?"), and the content is identified by its hash anyway.
    const hash = sha256(svg);
    const name = `${hash.slice(0, 16)}.svg`;
    await writeFile(new URL(name, dir), svg, 'utf8');
    flags[id] = { file: `flags/${name}`, sha256: hash, ratio: svgRatio(svg) };
  }
  const copying = await download(`${SOURCE.baseUrl}/COPYING`);
  await writeFile(
    new URL('COPYING', dir),
    `Flags from ${SOURCE.name} (${SOURCE.repository}), commit ${SOURCE.commit}.\n` +
      `License: ${SOURCE.license}\n\n--- COPYING of the source ---\n\n${copying}`,
    'utf8',
  );

  const file = {
    source: {
      name: SOURCE.name,
      repository: SOURCE.repository,
      commit: SOURCE.commit,
      license: SOURCE.license,
    },
    flags,
  };
  await writeFile(
    new URL('../src/data/flags.json', import.meta.url),
    JSON.stringify(file, null, 2) + '\n',
  );
  const files = await readdir(dir);
  console.info(`[flags] wrote ${files.length} files to public/flags (${ids.length} flags)`);
}
