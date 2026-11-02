import type { CapitalsData } from '../core/game/capitals.ts';
import type { FlagsData } from '../core/game/flags.ts';
import { CAPITAL_CONFUSION_GROUPS } from './capitalConfusions.ts';
import capitalsFile from './capitals.json';
import { groupmates } from './curated.ts';
import { FLAG_SIMILARITY_GROUPS } from './flagSimilarity.ts';
import flagsFile from './flags.json';
import namesEn from './names.en.json';
import namesEs from './names.es.json';

/** Locales in the order every label list uses. */
export const CHOICE_LOCALES = ['es', 'en'] as const;
export type ChoiceLocale = (typeof CHOICE_LOCALES)[number];

interface Named {
  readonly es: string;
  readonly en: string;
  readonly wikidata: string;
}
export interface CapitalEntry extends Named {
  readonly note?: { readonly es: string; readonly en: string };
  readonly decoy?: Named;
}
export interface FlagEntry {
  readonly file: string;
  readonly sha256: string;
  readonly ratio: number;
}

export const capitalsById = capitalsFile.capitals as Readonly<Record<string, CapitalEntry>>;
export const flagsById = flagsFile.flags as Readonly<Record<string, FlagEntry>>;
const es = namesEs.names as Readonly<Record<string, string>>;
const en = namesEn.names as Readonly<Record<string, string>>;

const countryNames = (id: string): readonly string[] => {
  const e = es[id];
  const n = en[id];
  return e && n ? [e, n] : [];
};

/** Decoy cities by option id (`city:<wikidata>`). */
const decoys = new Map<string, Named>(
  Object.values(capitalsById).flatMap((c) =>
    c.decoy ? [[`city:${c.decoy.wikidata}`, c.decoy] as const] : [],
  ),
);

/** Labels [es, en] of any Flags or Capitals option: country id, `cap:<id>` or `city:<wikidata>`. */
export function optionLabels(optionId: string): readonly string[] {
  if (optionId.startsWith('cap:')) {
    const c = capitalsById[optionId.slice(4)];
    return c ? [c.es, c.en] : [];
  }
  if (optionId.startsWith('city:')) {
    const d = decoys.get(optionId);
    return d ? [d.es, d.en] : [];
  }
  return countryNames(optionId);
}

export const flagsData: FlagsData = {
  flagHash: (id) => flagsById[id]?.sha256,
  similarOf: (id) => groupmates(FLAG_SIMILARITY_GROUPS, id),
  names: countryNames,
};

/** Never offered in questions about that country (D4: The Hague is not the Dutch capital). */
const FORBIDDEN_LABELS: Readonly<Record<string, readonly string[]>> = {
  NLD: ['La Haya', 'The Hague'],
};

export const capitalsData: CapitalsData = {
  hasCapital: (id) => capitalsById[id] !== undefined,
  decoyOf: (id) => {
    const d = capitalsById[id]?.decoy;
    return d ? `city:${d.wikidata}` : undefined;
  },
  confusionOf: (id) => groupmates(CAPITAL_CONFUSION_GROUPS, id),
  optionLabels,
  forbiddenLabels: (id) => FORBIDDEN_LABELS[id] ?? [],
};
