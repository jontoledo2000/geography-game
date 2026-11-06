import type { ChoiceQuestion } from '../game/choice.ts';
import type { QuestionResult, SessionState } from '../game/session.ts';
import { itemKey, levelOf, type ItemState, type Level } from './mastery.ts';
import type { AnswerTuple, Outcome } from './progress.ts';
import type { Skill } from './skills.ts';

/** Game session results → answers of the progress log (spec §11.4). */

export function outcomeOf(r: QuestionResult): Outcome {
  if (r.outcome === 'revealed') return 2;
  return r.wrongAnswers.length > 0 ? 1 : 0;
}

/**
 * Closed results plus the current question once answered (before Continue): an answer is recorded
 * the moment it is given, so abandoning right after it keeps it.
 */
export function answeredResults(session: SessionState): readonly QuestionResult[] {
  return session.phase.kind === 'answered'
    ? [...session.results, session.phase.result]
    : session.results;
}

const wrongOf = (r: QuestionResult): readonly string[] | 0 =>
  r.wrongAnswers.length > 0 ? r.wrongAnswers : 0;

/** Locate: wrong answers are the countries tapped. */
export function answersFromLocate(session: SessionState): readonly AnswerTuple[] {
  return answeredResults(session).map((r) => [r.questionId, outcomeOf(r), wrongOf(r)]);
}

/** Place: wrong answers are drop ids (`drop-n`), not entities, so none are stored. */
export function answersFromPlace(session: SessionState): readonly AnswerTuple[] {
  return answeredResults(session).map((r) => [r.questionId, outcomeOf(r), 0]);
}

/** Flags/Capitals: direction 0 towards the country, 1 from it; wrong answers are option ids. */
export function answersFromChoice(
  questions: readonly ChoiceQuestion[],
  session: SessionState,
): readonly AnswerTuple[] {
  return answeredResults(session).map((r, n) => {
    const direction = questions[n]!.kind.endsWith('-to-country') ? 0 : 1;
    return [r.questionId, outcomeOf(r), wrongOf(r), direction];
  });
}

export interface LevelChange {
  readonly entity: string;
  readonly skill: Skill;
  readonly from: Level;
  readonly to: Level;
}

/** Entities of `entities` (in that order, once each) whose level changed. */
export function levelChanges(
  before: ReadonlyMap<string, ItemState>,
  after: ReadonlyMap<string, ItemState>,
  entities: readonly string[],
  skill: Skill,
): readonly LevelChange[] {
  const out: LevelChange[] = [];
  for (const entity of new Set(entities)) {
    const key = itemKey(entity, skill);
    const from = levelOf(before.get(key), skill);
    const to = levelOf(after.get(key), skill);
    if (from !== to) out.push({ entity, skill, from, to });
  }
  return out;
}

/** The first wrong answer of every missed question (e.g. LUX confused with BEL). */
export function confusions(
  answers: readonly AnswerTuple[],
): readonly { readonly entity: string; readonly wrong: string }[] {
  return answers.flatMap(([entity, outcome, wrong]) =>
    outcome !== 0 && wrong !== 0 ? [{ entity, wrong: wrong[0]! }] : [],
  );
}
