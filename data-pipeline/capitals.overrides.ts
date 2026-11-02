/**
 * Documented differences from Natural Earth for src/data/capitals.json (see docs/geo/capitales.md).
 * Every correction states what the source says, so one that no longer matches its source (fixed
 * upstream, or another source version) makes the generation fail instead of silently overriding.
 */

/** Natural Earth ADM0_A3 codes that differ from our ids. */
export const ADM0_ALIASES: Readonly<Record<string, string>> = {
  // Kosovo: Natural Earth uses KOS; our id is XKX (docs/geo/europa-territorios.md).
  KOS: 'XKX',
};

export interface CapitalOverride {
  /** English name the source has (must match, or the override is stale). */
  readonly sourceEn: string;
  readonly es: string;
  readonly en: string;
  readonly reason: string;
  readonly reference: string;
}

export const CAPITAL_OVERRIDES: Readonly<Record<string, CapitalOverride>> = {
  KAZ: {
    sourceEn: 'Nur-Sultan',
    es: 'Astaná',
    en: 'Astana',
    reason:
      'Renamed back to Astana in September 2022; Natural Earth v5.1.2 still says Nur-Sultan. Same place (Wikidata Q1520).',
    reference: 'https://www.wikidata.org/wiki/Q1520',
  },
};

/** Shown after answering, never before: capitality that needs a clarification. */
export const CAPITAL_NOTES: Readonly<Record<string, { readonly es: string; readonly en: string }>> =
  {
    NLD: {
      es: 'Ámsterdam es la capital según la Constitución; el Gobierno y el Parlamento tienen su sede en La Haya.',
      en: 'Amsterdam is the capital under the Constitution; the Government and Parliament sit in The Hague.',
    },
    CHE: {
      es: 'Suiza no fija una capital en su Constitución: Berna es la ciudad federal y sede del Gobierno.',
      en: 'The Swiss Constitution names no capital: Bern is the federal city and seat of government.',
    },
    LUX: {
      es: 'La capital de Luxemburgo es la ciudad de Luxemburgo.',
      en: 'The capital of Luxembourg is Luxembourg City.',
    },
    MCO: {
      es: 'Mónaco es una ciudad-estado: país y capital coinciden.',
      en: 'Monaco is a city-state: country and capital coincide.',
    },
    SMR: {
      es: 'La capital de San Marino es la ciudad de San Marino.',
      en: 'The capital of San Marino is the City of San Marino.',
    },
    VAT: {
      es: 'El Vaticano es una ciudad-estado: Ciudad del Vaticano es el propio Estado.',
      en: 'The Vatican is a city-state: Vatican City is the state itself.',
    },
  };

/** Spanish names of decoy cities that differ from current usage (Fundéu / es.wikipedia). */
export const DECOY_NAME_OVERRIDES: Readonly<
  Record<string, { readonly sourceEs: string; readonly es: string; readonly reason: string }>
> = {
  KAZ: {
    sourceEs: 'Alma Ata',
    es: 'Almaty',
    reason:
      'Alma Ata is the Soviet-era name; the city has been Almaty since 1993 (Fundéu: «Almaty»).',
  },
  BIH: {
    sourceEs: 'Bania Luka',
    es: 'Banja Luka',
    reason:
      'Usual Spanish spelling is «Banja Luka» (es.wikipedia, press); «Bania Luka» is a transliteration.',
  },
};

/** A decoy must be a recognisable city: city-proper population (POP_MIN) of at least this. */
export const DECOY_MIN_POPULATION = 50_000;
