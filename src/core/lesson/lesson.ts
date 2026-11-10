import type { LessonAnswer, Outcome } from '../learning/progress.ts';
import { answeredEntities, formatOf, plannedAnswers, type Exercise } from './exercise.ts';

/**
 * State of one lesson (design S6 Rutas §6.2): a queue of exercises with a single attempt each.
 * A failed tap or choice comes back at the end, flagged as a retry, until it is answered right.
 * Pure: the screen owns timers and passes the `step` it acts on, so a double tap or a late timer
 * can neither record an answer twice nor skip an exercise.
 */
export interface Reply {
  readonly entity: string;
  readonly outcome: Outcome;
  /** What was chosen instead (countries tapped, options picked). */
  readonly wrong: readonly string[];
}

export interface Queued {
  readonly exercise: Exercise;
  readonly retry: boolean;
}

export interface LessonState {
  readonly queue: readonly Queued[];
  /** false in challenges: a failed exercise does not come back. */
  readonly requeue: boolean;
  /** Answers planned when the lesson was built. */
  readonly planned: number;
  /** Increases with every exercise left behind; identifies the current one. */
  readonly step: number;
  readonly answers: readonly LessonAnswer[];
  readonly phase: 'active' | 'feedback' | 'finished';
  /** Whether the answer on screen was right (during `feedback`). */
  readonly lastCorrect: boolean | null;
}

export function createLesson(exercises: readonly Exercise[], requeue: boolean): LessonState {
  const planned = plannedAnswers(exercises);
  if (planned === 0) throw new Error('createLesson: no exercise to answer');
  return {
    queue: exercises.map((exercise) => ({ exercise, retry: false })),
    requeue,
    planned,
    step: 0,
    answers: [],
    phase: 'active',
    lastCorrect: null,
  };
}

export function currentExercise(s: LessonState): Queued | null {
  return s.phase === 'finished' ? null : (s.queue[0] ?? null);
}

/**
 * Records the answer(s) to the current exercise and shows them (`feedback`). Ignored unless the
 * lesson is waiting for that exercise's answer and the replies are exactly its entities, in order.
 */
export function replyTo(s: LessonState, step: number, replies: readonly Reply[]): LessonState {
  const current = currentExercise(s);
  if (s.phase !== 'active' || step !== s.step || !current) return s;
  const format = formatOf(current.exercise);
  const expected = answeredEntities(current.exercise);
  if (
    !format ||
    replies.length !== expected.length ||
    replies.some((r, n) => r.entity !== expected[n])
  ) {
    return s;
  }
  const retry = current.retry ? 1 : 0;
  const answers = replies.map((r): LessonAnswer => [
    r.entity,
    r.outcome,
    r.outcome !== 0 && r.wrong.length > 0 ? r.wrong : 0,
    format,
    retry,
  ]);
  return {
    ...s,
    answers: [...s.answers, ...answers],
    phase: 'feedback',
    lastCorrect: replies.every((r) => r.outcome === 0),
  };
}

/** Leaves the current exercise behind: after its feedback, or at once when it is a presentation. */
export function advance(s: LessonState, step: number): LessonState {
  const current = currentExercise(s);
  if (!current || step !== s.step) return s;
  const presentation = current.exercise.kind === 'present';
  if (s.phase !== 'feedback' && !(s.phase === 'active' && presentation)) return s;
  const single = current.exercise.kind === 'tap' || current.exercise.kind === 'choice';
  const again = s.requeue && single && s.lastCorrect === false;
  const queue = again
    ? [...s.queue.slice(1), { exercise: current.exercise, retry: true }]
    : s.queue.slice(1);
  return {
    ...s,
    queue,
    step: s.step + 1,
    lastCorrect: null,
    phase: queue.length === 0 ? 'finished' : 'active',
  };
}

/** Whether an answer closes its exercise for good (a failed tap or choice of a lesson does not). */
export function closesExercise(answer: LessonAnswer, requeue: boolean): boolean {
  const format = answer[3];
  return answer[1] === 0 || !requeue || format === 'mf' || format === 'mk' || format === 'pl';
}

/** For the progress bar: exercises closed for good out of the planned ones. */
export function lessonProgress(s: LessonState): {
  readonly closed: number;
  readonly planned: number;
} {
  return {
    closed: s.answers.filter((a) => closesExercise(a, s.requeue)).length,
    planned: s.planned,
  };
}
