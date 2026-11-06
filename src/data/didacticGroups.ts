import type { GroupList } from '../core/learning/groups.ts';

/**
 * Didactic groups of europe-extended, in teaching order: anchors, then neighbours, microstates last.
 * Criteria and review: docs/geo/grupos-didacticos.md. Exact partition checked by tests.
 */
export const EUROPE_GROUPS: GroupList = {
  setId: 'europe-extended',
  groups: [
    { id: 'anchors', countryIds: ['ESP', 'FRA', 'ITA', 'DEU', 'GBR'] },
    { id: 'atlantic', countryIds: ['PRT', 'IRL', 'BEL', 'NLD', 'LUX'] },
    { id: 'central', countryIds: ['POL', 'CZE', 'SVK', 'AUT', 'CHE', 'HUN'] },
    { id: 'nordic', countryIds: ['NOR', 'SWE', 'FIN', 'DNK', 'ISL'] },
    { id: 'east', countryIds: ['RUS', 'UKR', 'BLR', 'ROU', 'MDA'] },
    { id: 'baltic', countryIds: ['EST', 'LVA', 'LTU'] },
    { id: 'west-balkans', countryIds: ['SVN', 'HRV', 'BIH', 'SRB', 'MNE'] },
    { id: 'south-balkans', countryIds: ['ALB', 'MKD', 'XKX', 'GRC', 'BGR', 'CYP'] },
    { id: 'microstates', countryIds: ['AND', 'MCO', 'SMR', 'VAT', 'LIE', 'MLT'] },
  ],
};
