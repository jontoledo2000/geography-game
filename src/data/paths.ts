import type { ContinentPath } from '../core/lesson/path.ts';

/**
 * Learning path of Europe (S6 Rutas, first cut): section 1, "Europa esencial". Units are didactic
 * groups (src/data/didacticGroups.ts), in teaching order. Sections 2–4 come after the first cut is
 * validated; adding one is adding data here.
 */
export const EUROPE_PATH: ContinentPath = {
  id: 'eu',
  setId: 'europe-extended',
  sections: [{ id: 's1', unitIds: ['anchors', 'atlantic', 'central'] }],
};
