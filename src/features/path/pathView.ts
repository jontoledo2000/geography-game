import { levelChanges, type LevelChange } from '../../core/learning/answers.ts';
import { FORMATS } from '../../core/learning/formats.ts';
import { itemKey, type ItemState, type Level } from '../../core/learning/mastery.ts';
import type { LessonAnswer } from '../../core/learning/progress.ts';
import { SKILLS, type Skill } from '../../core/learning/skills.ts';
import {
  LESSON_RULES,
  type ContinentPath,
  type PathProgress,
  type UnitState,
} from '../../core/lesson/path.ts';
import type { AtlasSummary } from '../learning/levels.ts';

/** What the path, its end screens and the profile show. Pure. */

export interface ChallengeResult {
  readonly passed: boolean;
  /** Answers right at the first try. */
  readonly firstTry: number;
  readonly needed: number;
  readonly total: number;
  /** What was missed, once per country and skill, in the order it was asked. */
  readonly failed: readonly { readonly entity: string; readonly skill: Skill }[];
}

/** Same rule as the path (core/lesson/path.ts): every planned answer given, 80 % right at once. */
export function challengeResult(
  answers: readonly LessonAnswer[],
  planned: number,
): ChallengeResult {
  const needed = Math.ceil(LESSON_RULES.passRatio * planned);
  const firstTry = answers.filter((a) => a[1] === 0 && a[4] === 0).length;
  const failed: { entity: string; skill: Skill }[] = [];
  const seen = new Set<string>();
  for (const [entity, outcome, , format] of answers) {
    const skill = FORMATS[format].skill;
    const key = itemKey(entity, skill);
    if (outcome === 0 || seen.has(key)) continue;
    seen.add(key);
    failed.push({ entity, skill });
  }
  return {
    passed: answers.length >= planned && firstTry >= needed,
    firstTry,
    needed,
    total: planned,
    failed,
  };
}

/** Level changes of a lesson in every skill (a lesson asks about several). */
export function allLevelChanges(
  before: ReadonlyMap<string, ItemState>,
  after: ReadonlyMap<string, ItemState>,
  entities: readonly string[],
): readonly LevelChange[] {
  return SKILLS.flatMap((skill) => levelChanges(before, after, entities, skill));
}

export interface Stamp {
  readonly id: string;
  readonly kind: 'unit' | 'section';
  readonly state: 'pending' | 'earned' | 'gold';
}

const stampOf = (state: UnitState | undefined): Stamp['state'] =>
  state === 'gold' ? 'gold' : state === 'completed' ? 'earned' : 'pending';

/** The passport: one stamp per unit and one per section (earned when all its units are). */
export function stamps(path: ContinentPath, progress: PathProgress): readonly Stamp[] {
  return path.sections.flatMap((section): Stamp[] => {
    const units = section.unitIds.map((id): Stamp => ({
      id,
      kind: 'unit',
      state: stampOf(progress.units.get(id)),
    }));
    const state = units.every((u) => u.state === 'gold')
      ? 'gold'
      : units.every((u) => u.state !== 'pending')
        ? 'earned'
        : 'pending';
    return [...units, { id: section.id, kind: 'section', state }];
  });
}

/** Countries seen (any level but new) and mastered, for a skill chip or a practice header. */
export function skillCounts(summary: AtlasSummary): {
  readonly seen: number;
  readonly mastered: number;
  readonly total: number;
} {
  const count = (level: Level) => summary.counts[level];
  return {
    seen: count('learning') + count('known') + count('mastered'),
    mastered: count('mastered'),
    total: summary.total,
  };
}

/** The confusion repeated most in a session (first asked on a tie), e.g. LUX taken for BEL. */
export function topConfusion(
  answers: readonly LessonAnswer[],
): { readonly entity: string; readonly wrong: string } | null {
  const counts = new Map<string, { entity: string; wrong: string; n: number }>();
  for (const [entity, outcome, wrong] of answers) {
    // Only country for country: a wrong capital option (cap:…, city:…) is no confusion to name.
    if (outcome === 0 || wrong === 0 || !/^[A-Z]{3}$/.test(wrong[0] ?? '')) continue;
    const key = `${entity}>${wrong[0]}`;
    const c = counts.get(key) ?? { entity, wrong: wrong[0]!, n: 0 };
    c.n += 1;
    counts.set(key, c);
  }
  let best: { entity: string; wrong: string; n: number } | null = null;
  for (const c of counts.values()) if (!best || c.n > best.n) best = c;
  return best && { entity: best.entity, wrong: best.wrong };
}
