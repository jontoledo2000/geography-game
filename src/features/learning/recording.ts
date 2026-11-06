import { upsertSession, type UpsertChange } from '../../core/learning/merge.ts';
import {
  newSessionId,
  type AnswerTuple,
  type ProgressDoc,
  type SessionMeta,
} from '../../core/learning/progress.ts';

/**
 * Metadata of a game session, created when the game starts (in the event handler, never during a
 * render). The random id makes every start — restarts included — a distinct session.
 */
export function sessionMeta(
  input: Omit<SessionMeta, 'i'>,
  randomUint32: () => number,
): SessionMeta {
  return { i: newSessionId(randomUint32), ...input };
}

/**
 * Records the full answer list of a session after each answer. Idempotent: repeating it, or a late
 * call with fewer answers, returns the same document. No session exists before its first answer.
 */
export function recordAnswers(
  doc: ProgressDoc,
  meta: SessionMeta,
  answers: readonly AnswerTuple[],
): { readonly doc: ProgressDoc; readonly change: UpsertChange } {
  if (answers.length === 0) return { doc, change: 'unchanged' };
  return upsertSession(doc, { ...meta, a: answers });
}
