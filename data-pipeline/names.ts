/**
 * Country names per locale, generated once and versioned (src/data/names.<locale>.json), so the
 * app never depends on the browser's CLDR version.
 *
 *   npm run data:names
 *
 * id → ISO 3166-1 alpha-2 from Natural Earth (ISO_A2_EH of the shape's first source feature),
 * then Intl.DisplayNames of this Node build (CLDR version recorded in the output), then the
 * documented corrections in names.overrides.ts.
 */
import { readFile, writeFile } from 'node:fs/promises';
import type { FeatureCollection } from 'geojson';
import type { MapDataset } from '../src/core/geo/types.ts';
import { fetchSource } from './fetch.ts';
import { NAME_OVERRIDES } from './names.overrides.ts';

export const NAME_LOCALES = ['es', 'en'] as const;
export type NameLocale = (typeof NAME_LOCALES)[number];

export interface NamesFile {
  readonly locale: NameLocale;
  readonly source: string;
  readonly overrides: readonly string[];
  readonly names: Readonly<Record<string, string>>;
}

export function alpha2ById(
  dataset: Pick<MapDataset, 'countries'>,
  source: FeatureCollection,
): Map<string, string> {
  const byAdm0 = new Map(
    source.features.map((f) => [String(f.properties?.ADM0_A3), String(f.properties?.ISO_A2_EH)]),
  );
  const result = new Map<string, string>();
  for (const c of dataset.countries) {
    const a2 = c.sourceIds.map((s) => byAdm0.get(s)).find((v) => v && /^[A-Z]{2}$/.test(v));
    if (!a2) throw new Error(`[names] no ISO alpha-2 for ${c.id}`);
    result.set(c.id, a2);
  }
  return result;
}

export function namesFor(locale: NameLocale, alpha2: ReadonlyMap<string, string>): NamesFile {
  const display = new Intl.DisplayNames([locale], { type: 'region', fallback: 'none' });
  const overrides = NAME_OVERRIDES[locale];
  const names: Record<string, string> = {};
  for (const id of [...alpha2.keys()].sort()) {
    const name = overrides[id] ?? display.of(alpha2.get(id)!);
    if (!name) throw new Error(`[names] no ${locale} name for ${id}`);
    names[id] = name;
  }
  return {
    locale,
    source: `CLDR ${process.versions.cldr} via Node ${process.versions.node} Intl.DisplayNames`,
    overrides: Object.keys(overrides).sort(),
    names,
  };
}

if (import.meta.main) {
  const dataset = JSON.parse(
    await readFile(new URL('../src/data/europe.json', import.meta.url), 'utf8'),
  ) as MapDataset;
  const source = JSON.parse(await readFile(await fetchSource(), 'utf8')) as FeatureCollection;
  const alpha2 = alpha2ById(dataset, source);
  for (const locale of NAME_LOCALES) {
    const out = new URL(`../src/data/names.${locale}.json`, import.meta.url);
    await writeFile(out, JSON.stringify(namesFor(locale, alpha2), null, 2) + '\n');
    console.info(`[names] wrote ${out.pathname}`);
  }
}
