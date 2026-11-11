import { isFormat, type Format } from './formats.ts';
import type { ModeId } from './skills.ts';

/**
 * The progress document: an append-only log of game sessions and their answers (the source of
 * truth; mastery is derived from it). Format and limits: spec §11.4.
 *
 * Migration policy: `schema` is an integer. A document with a higher schema than this code knows
 * is never written (read-only) and never imported. Schema 1 → 2 (S6 Rutas) is additive: reading a
 * schema 1 document is the whole migration; the store keeps its original text aside
 * (`geo-app:progress:v1-backup`) before the first schema 2 write.
 *
 * Formats, contexts, origins and the lesson fields are closed lists: a value this code does not
 * know makes the document invalid, not "newer". So any new format, context or origin needs a
 * schema bump, or an older build would set the user's progress aside as unreadable.
 */

/** 0: right at the first attempt · 1: right at a later attempt · 2: never right (revealed). */
export type Outcome = 0 | 1 | 2;

/** [entity, outcome, wrong answers or 0, direction (Flags/Capitals: 0 towards the country, 1 from it)]. */
export type AnswerTuple = readonly [
  entity: string,
  outcome: Outcome,
  wrong: readonly string[] | 0,
  direction?: 0 | 1,
];

/**
 * Schema 2 (S6 Rutas §5): `practice` (skill practices: classic modes or mixed sessions) and the
 * lesson contexts `lesson`, `challenge` and `fix` (mixed sessions only).
 */
export type SessionContext =
  | 'guided'
  | 'review'
  | 'free'
  | 'daily'
  | 'daily-practice'
  | 'practice'
  | 'lesson'
  | 'challenge'
  | 'fix';
/** Schema 2 adds `skill` (a skill practice) and `path` (a node of the learning path). */
export type SessionOrigin = 'welcome' | 'today' | 'play' | 'link' | 'skill' | 'path';

/** An answer of a lesson: its exercise format, and 1 when it repeats an exercise failed before. */
export type LessonAnswer = readonly [
  entity: string,
  outcome: Outcome,
  wrong: readonly string[] | 0,
  format: Format,
  retry: 0 | 1,
];

export interface SessionMeta {
  /** Random id (see newSessionId); a conflict copy adds `-c<hash>`. */
  readonly i: string;
  /** Start, ms UTC. */
  readonly t: number;
  /** `getTimezoneOffset()` at the start: fixes the local day of every answer. */
  readonly z: number;
  readonly m: ModeId;
  /** GameSet id, or `group:<id>` for guided sessions. */
  readonly g: string;
  /** Seed in base 36. */
  readonly s: string;
  /** Rules version of the mode. */
  readonly v: number;
  readonly x: SessionContext;
  readonly o: SessionOrigin;
}

export interface SessionRecord extends SessionMeta {
  readonly a: readonly AnswerTuple[];
}

/** A lesson of the learning path: exercises of several formats (schema 2). */
export interface LessonMeta extends Omit<SessionMeta, 'm'> {
  readonly m: 'mixed';
  /** Path node, e.g. `eu.anchors.1`. */
  readonly n: string;
  /** Answers planned when the lesson was built (repeats of failed exercises excluded). */
  readonly q: number;
}

export interface LessonSession extends LessonMeta {
  readonly a: readonly LessonAnswer[];
}

export type AnyMeta = SessionMeta | LessonMeta;
export type AnySession = SessionRecord | LessonSession;

export function isLessonSession<T extends AnyMeta>(s: T): s is Extract<T, { readonly m: 'mixed' }> {
  return s.m === 'mixed';
}

export interface ProgressDoc {
  readonly schema: 2;
  readonly sessions: readonly AnySession[];
}

export const CURRENT_SCHEMA = 2;

export const PROGRESS_LIMITS = {
  maxChars: 5_000_000,
  maxSessions: 100_000,
  maxAnswersPerSession: 500,
  maxWrongPerAnswer: 10,
} as const;

const ID = /^[0-9a-z]{6,32}(-c[0-9a-z]{1,8})?$/;
const ENTITY = /^(?:[A-Z]{3}|[a-z]{2,16}:[A-Za-z0-9_-]{1,40})$/;
const WRONG = /^[A-Za-z0-9:_-]{1,64}$/;
const SEED = /^[0-9a-z]{1,7}$/;
const SET_ID = /^[a-z0-9:_-]{1,64}$/;
const T_MIN = Date.UTC(2017, 0, 1);
const T_MAX = Date.UTC(2100, 0, 1);
const NODE = /^[a-z0-9.-]{1,40}$/;
const MODES: readonly string[] = ['locate', 'place', 'flags', 'capitals'];
/** What a schema 1 document may contain; schema 2 adds the second list of each pair. */
const V1_CONTEXTS: readonly string[] = ['guided', 'review', 'free', 'daily', 'daily-practice'];
const V1_ORIGINS: readonly string[] = ['welcome', 'today', 'play', 'link'];
const CLASSIC_CONTEXTS: readonly string[] = [...V1_CONTEXTS, 'practice'];
const CLASSIC_ORIGINS: readonly string[] = [...V1_ORIGINS, 'skill'];
const LESSON_CONTEXTS: readonly string[] = ['lesson', 'challenge', 'fix', 'practice'];
const LESSON_ORIGINS: readonly string[] = ['path', 'welcome', 'skill'];
const SESSION_KEYS: readonly string[] = ['i', 't', 'z', 'm', 'g', 's', 'v', 'x', 'o', 'a'];
const LESSON_KEYS: readonly string[] = [...SESSION_KEYS, 'n', 'q'];
const MAX_PLANNED = 500;

/** 14 base-36 chars from two random uint32 (~64 bits): unique without any shared counter. */
export function newSessionId(randomUint32: () => number): string {
  const part = () => {
    const n = randomUint32();
    if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) {
      throw new Error(
        `newSessionId: ${n} is not a uint32 (pass crypto.getRandomValues, not Math.random)`,
      );
    }
    return n.toString(36).padStart(7, '0');
  };
  return part() + part();
}

/** The same session with its keys in the fixed order of SESSION_KEYS (stable serialization). */
export function normalizeSession<T extends AnySession>(r: T): T;
export function normalizeSession(r: AnySession): AnySession {
  const { i, t, z, g, s, v, x, o } = r;
  return isLessonSession(r)
    ? { i, t, z, m: r.m, g, s, v, x, o, n: r.n, q: r.q, a: r.a }
    : { i, t, z, m: r.m, g, s, v, x, o, a: r.a };
}

export function emptyProgress(): ProgressDoc {
  return { schema: 2, sessions: [] };
}

function sameMeta(a: AnyMeta, b: AnyMeta): boolean {
  const node = (m: AnyMeta) => (isLessonSession(m) ? `${m.n}#${m.q}` : '');
  return (
    node(a) === node(b) &&
    a.i === b.i &&
    a.t === b.t &&
    a.z === b.z &&
    a.m === b.m &&
    a.g === b.g &&
    a.s === b.s &&
    a.v === b.v &&
    a.x === b.x &&
    a.o === b.o
  );
}

type AnyAnswer = AnswerTuple | LessonAnswer;
const answerKey = (x: AnyAnswer) => JSON.stringify(x);

/** True when every answer of `short` is, in order, the start of `long`. */
function isPrefix(short: readonly AnyAnswer[], long: readonly AnyAnswer[]): boolean {
  return short.length <= long.length && short.every((x, n) => answerKey(x) === answerKey(long[n]!));
}

export type Combined =
  | { readonly kind: 'same' | 'extended'; readonly record: AnySession }
  | { readonly kind: 'conflict' };

/** How two versions of one session relate. Symmetric. */
export function combineSessions(a: AnySession, b: AnySession): Combined {
  if (!sameMeta(a, b)) return { kind: 'conflict' };
  if (a.a.length === b.a.length) {
    return isPrefix(a.a, b.a) ? { kind: 'same', record: a } : { kind: 'conflict' };
  }
  const [short, long] = a.a.length < b.a.length ? [a, b] : [b, a];
  return isPrefix(short.a, long.a) ? { kind: 'extended', record: long } : { kind: 'conflict' };
}

export type ParseResult =
  /** `from`: the schema the text was written in (1: a document older than this code's format). */
  | { readonly kind: 'ok'; readonly doc: ProgressDoc; readonly from: 1 | 2 }
  | { readonly kind: 'invalid'; readonly reason: string }
  | { readonly kind: 'newer'; readonly schema: number };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const matches = (v: unknown, re: RegExp): v is string => typeof v === 'string' && re.test(v);

function isAnswer(v: unknown): v is AnswerTuple {
  if (!Array.isArray(v) || v.length < 3 || v.length > 4) return false;
  const [entity, outcome, wrong, direction] = v as unknown[];
  if (!matches(entity, ENTITY)) return false;
  if (outcome !== 0 && outcome !== 1 && outcome !== 2) return false;
  if (wrong !== 0) {
    if (outcome === 0) return false;
    if (!Array.isArray(wrong) || wrong.length === 0) return false;
    if (wrong.length > PROGRESS_LIMITS.maxWrongPerAnswer) return false;
    if (!wrong.every((w) => matches(w, WRONG))) return false;
  }
  return v.length === 3 || direction === 0 || direction === 1;
}

function isLessonAnswer(v: unknown): v is LessonAnswer {
  if (!Array.isArray(v) || v.length !== 5) return false;
  const [entity, outcome, wrong, format, retry] = v as unknown[];
  return isAnswer([entity, outcome, wrong]) && isFormat(format) && (retry === 0 || retry === 1);
}

const hasKeys = (v: Record<string, unknown>, allowed: readonly string[]) => {
  const keys = Object.keys(v);
  return keys.length === allowed.length && keys.every((k) => allowed.includes(k));
};
const isOneOf = (v: unknown, list: readonly string[]) => typeof v === 'string' && list.includes(v);

function hasValidCore(v: Record<string, unknown>): boolean {
  return (
    matches(v.i, ID) &&
    isInt(v.t, T_MIN, T_MAX) &&
    isInt(v.z, -840, 840) &&
    matches(v.g, SET_ID) &&
    matches(v.s, SEED) &&
    isInt(v.v, 1, 1000) &&
    Array.isArray(v.a) &&
    v.a.length <= PROGRESS_LIMITS.maxAnswersPerSession
  );
}

/**
 * True when `v` is a session parseProgress accepts (writers must check before storing). With
 * `schema` 1, only what a schema 1 document may contain: the four modes with their old contexts.
 */
export function isValidSession(v: unknown, schema: 1 | 2 = 2): v is AnySession {
  if (!isObject(v) || !hasValidCore(v)) return false;
  const answers = v.a as unknown[];
  if (v.m === 'mixed') {
    return (
      schema === 2 &&
      hasKeys(v, LESSON_KEYS) &&
      isOneOf(v.x, LESSON_CONTEXTS) &&
      isOneOf(v.o, LESSON_ORIGINS) &&
      matches(v.n, NODE) &&
      isInt(v.q, 1, MAX_PLANNED) &&
      answers.every(isLessonAnswer) &&
      answers.filter((x) => (x as LessonAnswer)[4] === 0).length <= v.q
    );
  }
  return (
    hasKeys(v, SESSION_KEYS) &&
    isOneOf(v.m, MODES) &&
    isOneOf(v.x, schema === 1 ? V1_CONTEXTS : CLASSIC_CONTEXTS) &&
    isOneOf(v.o, schema === 1 ? V1_ORIGINS : CLASSIC_ORIGINS) &&
    answers.every(isAnswer) &&
    // Flags/Capitals answers carry their direction; Locate/Place answers have none.
    answers.every((x) => (x.length === 4) === (v.m === 'flags' || v.m === 'capitals'))
  );
}

/** Parses and validates a stored or imported document (never throws). */
export function parseProgress(raw: string): ParseResult {
  if (raw.length > PROGRESS_LIMITS.maxChars) return { kind: 'invalid', reason: 'too-large' };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { kind: 'invalid', reason: 'not-json' };
  }
  if (!isObject(value)) return { kind: 'invalid', reason: 'not-an-object' };
  const { schema } = value;
  if (typeof schema !== 'number' || !Number.isInteger(schema) || schema < 1) {
    return { kind: 'invalid', reason: 'schema' };
  }
  if (schema > CURRENT_SCHEMA) return { kind: 'newer', schema };
  const keys = Object.keys(value);
  if (keys.length !== 2 || !keys.includes('sessions')) return { kind: 'invalid', reason: 'keys' };
  const { sessions } = value;
  if (!Array.isArray(sessions) || sessions.length > PROGRESS_LIMITS.maxSessions) {
    return { kind: 'invalid', reason: 'sessions' };
  }
  // Reading schema 1 is the whole 1 → 2 migration: its sessions are valid schema 2 sessions as
  // they are. Nothing is dropped: a session this code cannot read makes the document invalid.
  const from = schema === 1 ? 1 : 2;
  const ids = new Set<string>();
  for (const s of sessions) {
    if (!isValidSession(s, from)) return { kind: 'invalid', reason: 'session' };
    if (ids.has(s.i)) return { kind: 'invalid', reason: 'duplicated-id' };
    ids.add(s.i);
  }
  return {
    kind: 'ok',
    from,
    doc: { schema: 2, sessions: (sessions as AnySession[]).map((s) => normalizeSession(s)) },
  };
}

export function serializeProgress(doc: ProgressDoc): string {
  return JSON.stringify(doc);
}
