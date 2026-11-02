/**
 * Capitals (and "decoy" cities) per country, generated once and versioned
 * (src/data/capitals.json) from Natural Earth populated places plus the documented corrections
 * in capitals.overrides.ts.
 *
 *   npm run data:capitals
 *
 * Capital: the place with FEATURECLA "Admin-0 capital" of the country (ADM0_A3). Region capitals
 * and "Admin-0 capital alt" (e.g. The Hague) are never the answer. Decoy: the most populous city
 * (POP_MIN, city proper) that is neither, if it has at least DECOY_MIN_POPULATION inhabitants.
 */
import { readFile, writeFile } from 'node:fs/promises';
import type { FeatureCollection } from 'geojson';
import { GAME_SETS } from '../src/data/gameSets.ts';
import {
  ADM0_ALIASES,
  CAPITAL_NOTES,
  CAPITAL_OVERRIDES,
  DECOY_MIN_POPULATION,
  DECOY_NAME_OVERRIDES,
} from './capitals.overrides.ts';
import { fetchSource } from './fetch.ts';
import { naturalEarthPopulatedPlaces10m as SOURCE } from './sources.ts';

export interface Place {
  readonly NAME: string;
  readonly NAME_ES: string | null;
  readonly NAME_EN: string | null;
  readonly FEATURECLA: string;
  readonly ADM0_A3: string;
  readonly POP_MIN: number;
  readonly WIKIDATAID: string | null;
}

interface Named {
  readonly es: string;
  readonly en: string;
  readonly wikidata: string;
}

export interface CapitalEntry extends Named {
  readonly note?: { readonly es: string; readonly en: string };
  readonly decoy?: Named;
}

/** Capitals and "capital alt" (The Hague): never a decoy. */
const isCapital = (p: Place) => p.FEATURECLA.startsWith('Admin-0 capital');

function named(p: Place, what: string): Named {
  if (!p.NAME_ES || !p.NAME_EN || !p.WIKIDATAID) {
    throw new Error(`[capitals] ${what} ${p.NAME}: missing NAME_ES, NAME_EN or WIKIDATAID`);
  }
  return { es: p.NAME_ES, en: p.NAME_EN, wikidata: p.WIKIDATAID };
}

export function buildCapitals(
  places: readonly Place[],
  ids: readonly string[],
): Record<string, CapitalEntry> {
  const byId = new Map<string, Place[]>();
  for (const p of places) {
    const id = ADM0_ALIASES[p.ADM0_A3] ?? p.ADM0_A3;
    byId.set(id, [...(byId.get(id) ?? []), p]);
  }
  const applied = new Set<string>();
  const appliedDecoys = new Set<string>();
  const out: Record<string, CapitalEntry> = {};
  for (const id of [...ids].sort()) {
    const own = byId.get(id) ?? [];
    const capitals = own.filter((p) => p.FEATURECLA === 'Admin-0 capital');
    if (capitals.length !== 1) {
      throw new Error(`[capitals] ${id}: expected one "Admin-0 capital", found ${capitals.length}`);
    }
    const capital = capitals[0]!;
    let entry = named(capital, `${id} capital`);
    const override = CAPITAL_OVERRIDES[id];
    if (override) {
      if (capital.NAME_EN !== override.sourceEn) {
        throw new Error(
          `[capitals] stale override for ${id}: source says ${capital.NAME_EN}, expected ${override.sourceEn}`,
        );
      }
      entry = { es: override.es, en: override.en, wikidata: entry.wikidata };
      applied.add(id);
    }
    const decoy = own
      .filter((p) => !isCapital(p) && p.POP_MIN >= DECOY_MIN_POPULATION)
      .sort((a, b) => b.POP_MIN - a.POP_MIN)[0];
    let decoyNamed = decoy ? named(decoy, `${id} decoy`) : undefined;
    const decoyName = DECOY_NAME_OVERRIDES[id];
    if (decoyName) {
      if (decoyNamed?.es !== decoyName.sourceEs) {
        throw new Error(
          `[capitals] stale decoy name override for ${id}: source says ${decoyNamed?.es}, expected ${decoyName.sourceEs}`,
        );
      }
      decoyNamed = { ...decoyNamed, es: decoyName.es };
      appliedDecoys.add(id);
    }
    const note = CAPITAL_NOTES[id];
    out[id] = {
      ...entry,
      ...(note ? { note } : {}),
      ...(decoyNamed ? { decoy: decoyNamed } : {}),
    };
  }
  for (const id of Object.keys(CAPITAL_OVERRIDES)) {
    if (!applied.has(id)) throw new Error(`[capitals] override for ${id} was not applied`);
  }
  for (const id of Object.keys(DECOY_NAME_OVERRIDES)) {
    if (!appliedDecoys.has(id)) throw new Error(`[capitals] decoy name for ${id} was not applied`);
  }
  for (const id of Object.keys(CAPITAL_NOTES)) {
    if (!out[id]) throw new Error(`[capitals] note for unknown country ${id}`);
  }
  return out;
}

if (import.meta.main) {
  const source = JSON.parse(await readFile(await fetchSource(SOURCE), 'utf8')) as FeatureCollection;
  const places = source.features.map((f) => f.properties as Place);
  const ids = [...new Set(GAME_SETS.flatMap((s) => s.countryIds))];
  const capitals = buildCapitals(places, ids);
  const file = {
    source: {
      name: SOURCE.name,
      version: SOURCE.version,
      sha256: SOURCE.sha256,
      license: SOURCE.license,
      corrections: 'data-pipeline/capitals.overrides.ts, docs/geo/capitales.md',
    },
    capitals,
  };
  const out = new URL('../src/data/capitals.json', import.meta.url);
  await writeFile(out, JSON.stringify(file, null, 2) + '\n');
  console.info(`[capitals] wrote ${Object.keys(capitals).length} countries to ${out.pathname}`);
}
