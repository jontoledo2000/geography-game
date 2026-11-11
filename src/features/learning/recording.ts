import { upsertSession, type UpsertChange } from '../../core/learning/merge.ts';
import {
  newSessionId,
  type AnswerTuple,
  type AnyMeta,
  type AnySession,
  type LessonAnswer,
  type LessonMeta,
  type ProgressDoc,
  type SessionMeta,
} from '../../core/learning/progress.ts';

type WithoutId<M> = M extends unknown ? Omit<M, 'i'> : never;

/**
 * Metadata of a session, created when it starts (in the event handler, never during a render).
 * The random id makes every start — restarts included — a distinct session.
 */
export function sessionMeta(input: Omit<SessionMeta, 'i'>, randomUint32: () => number): SessionMeta;
export function sessionMeta(input: Omit<LessonMeta, 'i'>, randomUint32: () => number): LessonMeta;
export function sessionMeta(input: WithoutId<AnyMeta>, randomUint32: () => number): AnyMeta {
  return { i: newSessionId(randomUint32), ...input } as AnyMeta;
}

/**
 * Records the full answer list of a session after each answer. Idempotent: repeating it, or a late
 * call with fewer answers, returns the same document. No session exists before its first answer.
 */
export function recordAnswers(
  doc: ProgressDoc,
  meta: SessionMeta,
  answers: readonly AnswerTuple[],
): { readonly doc: ProgressDoc; readonly change: UpsertChange };
export function recordAnswers(
  doc: ProgressDoc,
  meta: LessonMeta,
  answers: readonly LessonAnswer[],
): { readonly doc: ProgressDoc; readonly change: UpsertChange };
export function recordAnswers(
  doc: ProgressDoc,
  meta: AnyMeta,
  answers: readonly (AnswerTuple | LessonAnswer)[],
): { readonly doc: ProgressDoc; readonly change: UpsertChange } {
  if (answers.length === 0) return { doc, change: 'unchanged' };
  return upsertSession(doc, { ...meta, a: answers } as AnySession);
}

const T_MIN = Date.UTC(2017, 0, 1);
const T_MAX = Date.UTC(2100, 0, 1);

/** Why a session was refused: the device clock (outside 2017–2100) or anything else (a bug). */
export function refusalReason(meta: AnyMeta): 'clock' | 'invalid' {
  return meta.t < T_MIN || meta.t >= T_MAX ? 'clock' : 'invalid';
}
