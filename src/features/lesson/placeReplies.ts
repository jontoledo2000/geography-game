import { answeredResults, outcomeOf } from '../../core/learning/answers.ts';
import type { SessionState } from '../../core/game/session.ts';
import type { Reply } from '../../core/lesson/lesson.ts';

/**
 * The pieces of an embedded Place game as lesson replies, in the order they were asked: right at
 * the first drop (0), at a later one (1) or revealed (2). Drops are positions, not entities, so
 * there are no wrong answers to keep.
 */
export function placeReplies(session: SessionState): readonly Reply[] {
  return answeredResults(session).map((r) => ({
    entity: r.questionId,
    outcome: outcomeOf(r),
    wrong: [],
  }));
}
