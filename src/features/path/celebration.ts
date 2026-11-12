import { localDay } from '../../core/learning/day.ts';
import type { GroupList } from '../../core/learning/groups.ts';
import { itemKey, levelOf, type ItemState } from '../../core/learning/mastery.ts';
import { isLessonSession, type ProgressDoc } from '../../core/learning/progress.ts';
import { SKILLS, type Skill } from '../../core/learning/skills.ts';
import { pathNodes, type ContinentPath } from '../../core/lesson/path.ts';
import { stampKey, type Achievement } from './achievements.ts';
import type { LessonOutcome } from './flow.ts';

/**
 * The end of a stage (S7 Expedición): what a finished session celebrates, if anything. Pure.
 *
 * - a passed unit challenge: the unit, completed, or gold when all of it is already mastered;
 * - a passed section exam: the section, completed, or gold when every unit is;
 * - any other session of the path (never a failed one) that gilds a unit: that unit, gold;
 * - the other golds of the same session go beside it (`also`).
 *
 * What is new comes from `achievements` (stamps above what was already celebrated); the rules that
 * complete and gild units are the path's own (core/lesson/path.ts).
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
  /** Other achievements of the same session, shown beside it (golds only). */
  readonly also: readonly Achievement[];
}

export interface CelebrationInput {
  readonly outcome: LessonOutcome;
  /** What the session achieved for the first time (achievements.ts), in passport order. */
  readonly achievements: readonly Achievement[];
  readonly path: ContinentPath;
  readonly groups: GroupList;
  /** Progress including the session. */
  readonly doc: ProgressDoc;
  readonly items: ReadonlyMap<string, ItemState>;
  readonly pools: Readonly<Record<Skill, readonly string[]>>;
}

export function celebrationOf(input: CelebrationInput): Celebration | null {
  const { outcome, achievements } = input;
  // A failed challenge or exam keeps its own screen (its score and what to practise).
  if (outcome.kind === 'failed' || achievements.length === 0) return null;
  // The stage the session passed, when it is new; otherwise a section, otherwise the first.
  const passedKey =
    outcome.kind === 'passed'
      ? outcome.unitId
        ? stampKey({ kind: 'unit', id: outcome.unitId })
        : stampKey({ kind: 'section', id: outcome.sectionId })
      : null;
  const hero =
    achievements.find((a) => stampKey(a) === passedKey) ??
    achievements.find((a) => a.kind === 'section') ??
    achievements[0]!;
  const firstTry =
    outcome.kind === 'passed' && stampKey(hero) === passedKey
      ? { right: outcome.result.firstTry, total: outcome.result.total }
      : null;
  // Beside it, everything else it recognises, except the units a section stamp just completed:
  // those are stamped on its page already (their golds are still listed).
  const inSection =
    hero.kind === 'section'
      ? new Set(input.path.sections.find((s) => s.id === hero.id)?.unitIds ?? [])
      : new Set<string>();
  const also = achievements.filter(
    (a) => a !== hero && !(a.level === 'earned' && a.kind === 'unit' && inSection.has(a.id)),
  );
  const c = stage(
    input,
    hero.kind,
    hero.id,
    hero.level === 'gold' ? 'gold' : 'completed',
    firstTry,
  );
  return c && { ...c, also };
}

function stage(
  input: CelebrationInput,
  kind: Celebration['kind'],
  id: string,
  level: Celebration['level'],
  firstTry: Celebration['firstTry'],
): Omit<Celebration, 'also'> | null {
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
