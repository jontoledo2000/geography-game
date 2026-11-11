import type { Skill } from '../../core/learning/skills.ts';
import type { LessonAnswer, LessonMeta } from '../../core/learning/progress.ts';
import { formatSeed } from '../../core/seed.ts';
import { LESSON_RULES, type PathNode } from '../../core/lesson/path.ts';
import { EUROPE_PATH } from '../../data/paths.ts';
import { sessionMeta } from '../learning/recording.ts';
import { challengeResult, type ChallengeResult } from './pathView.ts';

/** How the path's sessions are started and how they end. Pure; App.tsx only routes. */

export type LessonContext = 'lesson' | 'challenge' | 'fix' | 'practice';

/** Node id of a skill practice (it is not on the path: it never completes a node). */
export const practiceNodeId = (skill: Skill) => `${EUROPE_PATH.id}.practice.${skill}`;

export const contextOfNode = (node: PathNode): LessonContext =>
  node.kind === 'challenge' || node.kind === 'exam' ? 'challenge' : 'lesson';

export function lessonMeta(
  input: {
    readonly nodeId: string;
    readonly context: LessonContext;
    readonly origin: 'path' | 'welcome' | 'skill';
    readonly seed: number;
    readonly planned: number;
    readonly now: number;
    readonly offset: number;
  },
  randomUint32: () => number,
): LessonMeta {
  return sessionMeta(
    {
      t: input.now,
      z: input.offset,
      m: 'mixed',
      g: EUROPE_PATH.setId,
      s: formatSeed(input.seed),
      v: LESSON_RULES.version,
      x: input.context,
      o: input.origin,
      n: input.nodeId,
      q: input.planned,
    },
    randomUint32,
  );
}

export type LessonOutcome =
  | { readonly kind: 'lesson' }
  | {
      readonly kind: 'passed';
      /** null for a section exam (it completes every unit of the section). */
      readonly unitId: string | null;
      readonly sectionId: string;
      readonly result: ChallengeResult;
    }
  | { readonly kind: 'failed'; readonly result: ChallengeResult };

/** Which end screen a finished session gets: only challenges and exams can pass or fail. */
export function lessonOutcome(
  node: PathNode | null,
  context: LessonContext,
  answers: readonly LessonAnswer[],
  planned: number,
): LessonOutcome {
  if (!node || context !== 'challenge') return { kind: 'lesson' };
  const result = challengeResult(answers, planned);
  return result.passed
    ? { kind: 'passed', unitId: node.unitId, sectionId: node.sectionId, result }
    : { kind: 'failed', result };
}
