import { localDay } from '../../core/learning/day.ts';
import type { GroupList } from '../../core/learning/groups.ts';
import { itemKey, levelOf, type ItemState } from '../../core/learning/mastery.ts';
import { isLessonSession, type ProgressDoc } from '../../core/learning/progress.ts';
import { SKILLS, type Skill } from '../../core/learning/skills.ts';
import { pathNodes, type ContinentPath, type PathProgress } from '../../core/lesson/path.ts';
import type { LessonOutcome } from './flow.ts';

/**
 * The end of a stage (S7 Expedición): what a finished session celebrates, if anything. Pure.
 *
 * - a passed unit challenge: the unit, completed, or gold when all of it is already mastered;
 * - a passed section exam: the section, completed, or gold when every unit is;
 * - any other session (never a failed one) after which a completed unit turns gold: that unit, gold (gold is
 *   recognised when it is really reached, not only at a challenge).
 *
 * The rules that complete and gild units are the path's own (core/lesson/path.ts): this only
 * compares the path's state before and after the session.
 */
export interface Celebration {
  readonly kind: 'unit' | 'section';
  /** Unit (didactic group) id, or section id. */
  readonly id: string;
  /** 1-based section number. */
  readonly section: number;
  /** 1-based position of the unit in its section; null for a section. */
  readonly stage: number | null;
  readonly level: 'completed' | 'gold';
  readonly countries: number;
  /** Right at the first try in the challenge or exam; null when another session gilded it. */
  readonly firstTry: { readonly right: number; readonly total: number } | null;
  /** Distinct local days with a session of the stage's own nodes. */
  readonly days: number;
  /** Items (country × skill) of the stage already mastered, out of `items`. */
  readonly mastered: number;
  readonly items: number;
}

export interface CelebrationInput {
  readonly outcome: LessonOutcome;
  /** The path before the session and after it. */
  readonly before: PathProgress;
  readonly after: PathProgress;
  readonly path: ContinentPath;
  readonly groups: GroupList;
  /** Progress including the session. */
  readonly doc: ProgressDoc;
  readonly items: ReadonlyMap<string, ItemState>;
  readonly pools: Readonly<Record<Skill, readonly string[]>>;
}

export function celebrationOf(input: CelebrationInput): Celebration | null {
  const { outcome, before, after, path } = input;
  if (outcome.kind === 'passed') {
    const firstTry = { right: outcome.result.firstTry, total: outcome.result.total };
    if (outcome.unitId) {
      const level = after.units.get(outcome.unitId) === 'gold' ? 'gold' : 'completed';
      return stage(input, 'unit', outcome.unitId, level, firstTry);
    }
    const section = path.sections.find((s) => s.id === outcome.sectionId);
    if (!section) return null;
    const gold = section.unitIds.every((id) => after.units.get(id) === 'gold');
    return stage(input, 'section', section.id, gold ? 'gold' : 'completed', firstTry);
  }
  // A failed challenge or exam keeps its own screen (its score and what to practise).
  if (outcome.kind === 'failed') return null;
  for (const unitId of path.sections.flatMap((s) => s.unitIds)) {
    if (before.units.get(unitId) !== 'gold' && after.units.get(unitId) === 'gold')
      return stage(input, 'unit', unitId, 'gold', null);
  }
  return null;
}

function stage(
  input: CelebrationInput,
  kind: Celebration['kind'],
  id: string,
  level: Celebration['level'],
  firstTry: Celebration['firstTry'],
): Celebration | null {
  const { path, groups, doc, items, pools } = input;
  const sectionIndex = path.sections.findIndex((s) =>
    kind === 'section' ? s.id === id : s.unitIds.includes(id),
  );
  const section = path.sections[sectionIndex];
  if (!section) return null;
  const unitIds = kind === 'section' ? section.unitIds : [id];
  const countryIds = unitIds.flatMap(
    (u) => groups.groups.find((g) => g.id === u)?.countryIds ?? [],
  );
  const nodeIds = new Set(
    pathNodes(path)
      .filter((n) => (kind === 'section' ? n.sectionId === id : n.unitId === id))
      .map((n) => n.id),
  );
  const days = new Set(
    doc.sessions
      .filter((s) => isLessonSession(s) && nodeIds.has(s.n))
      .map((s) => localDay(s.t, s.z)),
  );
  let mastered = 0;
  let total = 0;
  for (const skill of SKILLS) {
    for (const country of countryIds) {
      if (!pools[skill].includes(country)) continue;
      total += 1;
      if (levelOf(items.get(itemKey(country, skill)), skill) === 'mastered') mastered += 1;
    }
  }
  return {
    kind,
    id,
    section: sectionIndex + 1,
    stage: kind === 'section' ? null : section.unitIds.indexOf(id) + 1,
    level,
    countries: countryIds.length,
    firstTry,
    days: days.size,
    mastered,
    items: total,
  };
}

/**
 * Where each stamp says it was stamped: the mean of the capitals of its countries (Natural Earth
 * coordinates, rounded), fixed data because the app has no latitudes at run time.
 */
export const STAMP_PLACES: Readonly<
  Record<string, { readonly lat: number; readonly lon: number }>
> = {
  anchors: { lat: 47.0407, lon: 4.8844 },
  atlantic: { lat: 48.9803, lon: -0.0024 },
  central: { lat: 48.8513, lon: 15.9032 },
  s1: { lat: 48.3258, lon: 7.4893 },
};

/** `47°02′N 4°53′E`: degrees and whole minutes, with the hemispheres. */
export function formatCoordinate(lat: number, lon: number): string {
  const part = (value: number, positive: string, negative: string) => {
    const total = Math.round(Math.abs(value) * 60);
    const minutes = String(total % 60).padStart(2, '0');
    return `${Math.floor(total / 60)}°${minutes}′${value >= 0 ? positive : negative}`;
  };
  return `${part(lat, 'N', 'S')} ${part(lon, 'E', 'W')}`;
}
