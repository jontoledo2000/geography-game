import type { CuratedGroup } from './curated.ts';

/**
 * Flags that look alike, curated by hand (no automatic detection) and documented in
 * docs/geo/banderas.md. Used as the "similar" distractor bucket in the Flags mode: similar flags
 * may appear together on purpose — telling them apart is part of learning them.
 */
export const FLAG_SIMILARITY_GROUPS: readonly CuratedGroup[] = [
  { name: 'Cruz nórdica', ids: ['DNK', 'NOR', 'ISL', 'SWE', 'FIN'] },
  { name: 'Tricolor vertical', ids: ['FRA', 'ITA', 'IRL', 'BEL', 'ROU', 'MDA', 'AND'] },
  { name: 'Tricolor paneslava', ids: ['RUS', 'SVK', 'SVN', 'SRB', 'HRV'] },
  {
    name: 'Franjas horizontales',
    ids: ['NLD', 'LUX', 'DEU', 'AUT', 'LVA', 'HUN', 'BGR', 'LTU', 'EST', 'ARM'],
  },
  { name: 'Bicolor horizontal', ids: ['POL', 'MCO', 'UKR'] },
  { name: 'Fondo rojo con emblema', ids: ['ALB', 'MNE', 'MKD', 'TUR', 'GEO'] },
  { name: 'Emblema central', ids: ['CYP', 'XKX', 'KAZ', 'AZE', 'BIH'] },
];
