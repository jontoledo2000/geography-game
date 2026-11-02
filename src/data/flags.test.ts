import { describe, expect, it } from 'vitest';
import flagsFile from './flags.json';
import { GAME_SETS } from './gameSets.ts';

// The SVG files as shipped (public/flags), read as text.
const svgs = import.meta.glob('/public/flags/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
// Every file in the folder (to prove nothing else is shipped), as text.
const everything = import.meta.glob('/public/flags/*', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const others = Object.keys(everything).filter((p) => !p.endsWith('.svg'));
const copying = everything['/public/flags/COPYING'] ?? '';

const flags = flagsFile.flags as Readonly<
  Record<string, { readonly file: string; readonly sha256: string; readonly ratio: number }>
>;
const gameSetIds = [...new Set(GAME_SETS.flatMap((s) => s.countryIds))].sort();
/** Published file name: the first 16 hex digits of its hash, never the country (no hint). */
const neutralName = (id: string) => `${flags[id]!.sha256.slice(0, 16)}.svg`;
const svgOf = (id: string) => svgs[`/public/flags/${neutralName(id)}`]!;

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Width / height of the root <svg> (viewBox first, then width/height). */
function ratioOf(svg: string): number {
  const root = svg.match(/<svg\b[^>]*>/)![0];
  const vb = root.match(/viewBox="\s*([-\d.e]+)[\s,]+([-\d.e]+)[\s,]+([-\d.e]+)[\s,]+([-\d.e]+)/);
  if (vb) return Number(vb[3]) / Number(vb[4]);
  const w = parseFloat(root.match(/\bwidth="([\d.]+)/)![1]!);
  const h = parseFloat(root.match(/\bheight="([\d.]+)/)![1]!);
  return w / h;
}

describe('shipped flags', () => {
  it('ships exactly one SVG per game-set country, plus COPYING and nothing else', () => {
    expect(Object.keys(flags).sort()).toEqual(gameSetIds);
    const shipped = Object.keys(svgs)
      .map((p) => p.split('/').pop())
      .sort();
    expect(shipped).toEqual(gameSetIds.map(neutralName).sort());
    expect(others).toEqual(['/public/flags/COPYING']);
  });

  it('records the pinned source and keeps its attribution', () => {
    expect(flagsFile.source.commit).toBe('c7f54514b5094f124e53c5e58c776c857f757a04');
    const text = copying;
    expect(text).toMatch(/Wikipedia/);
    expect(text).toMatch(/Public Domain/i);
    expect(text).toMatch(/region-flags/);
  });

  it.each(gameSetIds)('%s is a safe SVG', (id) => {
    const svg = svgOf(id);
    expect(svg).toMatch(/<svg\b/);
    expect(svg).not.toMatch(/<script\b/i);
    expect(svg).not.toMatch(/<foreignObject\b/i);
    expect(svg).not.toMatch(/<image\b/i);
    expect(svg).not.toMatch(/\son[a-z]+\s*=/i);
    for (const m of svg.matchAll(/(?:xlink:)?href\s*=\s*["']([^"']*)["']/g)) {
      expect(m[1], `${id} href`).toMatch(/^#/);
    }
    expect(svg).not.toMatch(/url\(\s*['"]?(?!#)/);
  });

  it.each(gameSetIds)('%s matches its recorded hash and ratio', async (id) => {
    expect(await sha256(svgOf(id))).toBe(flags[id]!.sha256);
    expect(flags[id]!.ratio).toBeCloseTo(ratioOf(svgOf(id)), 6);
    expect(flags[id]!.file).toBe(`flags/${neutralName(id)}`);
  });

  it('keeps the official proportions', () => {
    expect(flags.CHE!.ratio).toBeCloseTo(1, 2);
    expect(flags.DEU!.ratio).toBeCloseTo(5 / 3, 2);
    expect(flags.GBR!.ratio).toBeCloseTo(2, 2);
    expect(flags.BEL!.ratio).toBeCloseTo(15 / 13, 2);
    expect(flags.DNK!.ratio).toBeCloseTo(37 / 28, 2);
  });

  it('has no two identical flags', () => {
    const hashes = Object.values(flags).map((f) => f.sha256);
    expect(new Set(hashes).size).toBe(hashes.length);
  });
});
