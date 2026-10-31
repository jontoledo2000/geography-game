/**
 * Visual check of the dataset: writes reports/europe.preview.svg with every country coloured by
 * status and labelled with its id, label points, and the initial view. Versioned, so a missing
 * country or an odd shape shows up when reviewing the diff or opening the file.
 *
 *   npm run data:preview
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { polygonsToSvgPath } from '../src/core/geo/svgPath.ts';
import type { MapDataset } from '../src/core/geo/types.ts';
import { DEFAULT_GAME_SET } from '../src/data/gameSets.ts';

const FILL = {
  sovereign: '#cfe3c1',
  partially_recognized: '#f4c38b',
  territory: '#f1e08f',
  context: '#e2e0da',
} as const;

export function renderPreview(d: MapDataset): string {
  const active = new Set(DEFAULT_GAME_SET.countryIds);
  const shapes = d.countries
    .map((c) => {
      const fill = active.has(c.id) || c.status === 'territory' ? FILL[c.status] : FILL.context;
      return `<path id="${c.id}" d="${polygonsToSvgPath(c.polygons)}" fill="${fill}"/>`;
    })
    .join('\n');
  const labels = d.countries
    .map(
      (c) =>
        `<circle cx="${c.labelPoint[0]}" cy="${c.labelPoint[1]}" r="0.8"/>` +
        `<text x="${c.labelPoint[0]}" y="${c.labelPoint[1] - 1.5}">${c.id}</text>`,
    )
    .join('\n');
  const [x0, y0, x1, y1] = d.initialView;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.width} ${d.height}" width="2000" height="${Math.round((2000 * d.height) / d.width)}">
<title>${d.region} — ${d.source.name} ${d.source.version} — ${d.countries.length} shapes</title>
<rect width="${d.width}" height="${d.height}" fill="#dce9f2"/>
<g fill-rule="evenodd" stroke="#555" stroke-width="0.15" stroke-linejoin="round">
${shapes}
</g>
<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="none" stroke="#c0392b" stroke-width="0.6" stroke-dasharray="4 3"/>
<g fill="#b00020" font-family="sans-serif" font-size="4" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="0.6">
${labels}
</g>
</svg>
`;
}

export const previewUrl = new URL('./reports/europe.preview.svg', import.meta.url);

if (import.meta.main) {
  const dataset = JSON.parse(
    readFileSync(new URL('../src/data/europe.json', import.meta.url), 'utf8'),
  ) as MapDataset;
  writeFileSync(previewUrl, renderPreview(dataset));
  console.info(`Wrote ${previewUrl.pathname}`);
}
