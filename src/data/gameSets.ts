import type { GameSet } from '../core/game/gameSet.ts';

// Configurable sets; criteria and sources: docs/geo/europa-territorios.md.

/**
 * UN M49 "Europe" region (150): 43 UN member states + the Holy See (states only;
 * M49 territories excluded). Verified against unstats.un.org on 2026-10-31.
 */
const M49_EUROPE = [
  // Eastern Europe (151)
  'BLR', 'BGR', 'CZE', 'HUN', 'POL', 'MDA', 'ROU', 'RUS', 'SVK', 'UKR',
  // Northern Europe (154)
  'DNK', 'EST', 'FIN', 'ISL', 'IRL', 'LVA', 'LTU', 'NOR', 'SWE', 'GBR',
  // Southern Europe (039)
  'ALB', 'AND', 'BIH', 'HRV', 'GRC', 'VAT', 'ITA', 'MLT', 'MNE', 'MKD', 'PRT', 'SMR', 'SRB', 'SVN', 'ESP',
  // Western Europe (155)
  'AUT', 'BEL', 'FRA', 'DEU', 'LIE', 'LUX', 'MCO', 'NLD', 'CHE',
] as const; // prettier-ignore

export const europeM49: GameSet = {
  id: 'europe-m49',
  name: 'Europe (UN M49)',
  region: 'europe',
  criteria: 'UN M49 region 150 "Europe": 43 UN member states + Holy See.',
  countryIds: M49_EUROPE,
};

export const europeExtended: GameSet = {
  id: 'europe-extended',
  name: 'Europe',
  region: 'europe',
  criteria:
    'europe-m49 + Cyprus (EU and Council of Europe member; M49 Western Asia) + Kosovo (partially recognized).',
  countryIds: [...M49_EUROPE, 'CYP', 'XKX'],
};

export const europeWithTranscontinental: GameSet = {
  id: 'europe-with-transcontinental',
  name: 'Europe + transcontinental',
  region: 'europe',
  criteria: 'europe-extended + Turkey, Georgia, Armenia, Azerbaijan, Kazakhstan.',
  countryIds: [...europeExtended.countryIds, 'TUR', 'GEO', 'ARM', 'AZE', 'KAZ'],
};

/** Default set for the explorer and future game modes (decision 2026-10-31). The others stay selectable. */
export const DEFAULT_GAME_SET = europeExtended;

export const GAME_SETS: readonly GameSet[] = [
  europeM49,
  europeExtended,
  europeWithTranscontinental,
];
