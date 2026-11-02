import type { CuratedGroup } from './curated.ts';

/**
 * Countries whose capitals are often mixed up, curated by hand and documented in
 * docs/geo/capitales.md. Used as the "similar" distractor bucket in the Capitals mode.
 */
export const CAPITAL_CONFUSION_GROUPS: readonly CuratedGroup[] = [
  { name: 'Bratislava y Liubliana', ids: ['SVK', 'SVN'] },
  { name: 'Bálticos', ids: ['EST', 'LVA', 'LTU'] },
  { name: 'Bucarest, Budapest y Belgrado', ids: ['ROU', 'HUN', 'SRB'] },
  { name: 'Praga y Bratislava', ids: ['CZE', 'SVK'] },
  { name: 'Balcanes occidentales', ids: ['HRV', 'BIH', 'SRB', 'MNE'] },
  { name: 'Skopie y Sofía', ids: ['MKD', 'BGR'] },
  { name: 'Cáucaso', ids: ['GEO', 'ARM', 'AZE'] },
  { name: 'Viena y Budapest', ids: ['AUT', 'HUN'] },
  { name: 'Chisináu y Bucarest', ids: ['MDA', 'ROU'] },
  { name: 'Benelux', ids: ['BEL', 'LUX', 'NLD'] },
  { name: 'Nórdicos', ids: ['NOR', 'SWE', 'DNK', 'FIN', 'ISL'] },
];
