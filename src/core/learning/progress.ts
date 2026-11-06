import type { ModeId } from './skills.ts';

/**
 * The progress document: an append-only log of game sessions and their answers (the source of
 * truth; mastery is derived from it). Format and limits: spec §11.4.
 *
 * Migration policy: `schema` is an integer. A document with a higher schema than this code knows
 * is never written (read-only) and never imported. The first real migration (v1 → v2) will be a
 * pure function here, written when schema 2 exists.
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

export type SessionContext = 'guided' | 'review' | 'free' | 'daily' | 'daily-practice';
export type SessionOrigin = 'welcome' | 'today' | 'play' | 'link';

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

export interface ProgressDoc {
  readonly schema: 1;
  readonly sessions: readonly SessionRecord[];
}

export const CURRENT_SCHEMA = 1;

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
const MODES: readonly string[] = ['locate', 'place', 'flags', 'capitals'];
const CONTEXTS: readonly string[] = ['guided', 'review', 'free', 'daily', 'daily-practice'];
const ORIGINS: readonly string[] = ['welcome', 'today', 'play', 'link'];
const SESSION_KEYS: readonly string[] = ['i', 't', 'z', 'm', 'g', 's', 'v', 'x', 'o', 'a'];

/** 14 base-36 chars from two random uint32 (~64 bits): unique without any shared counter. */
export function newSessionId(randomUint32: () => number): string {
  const part = () => (randomUint32() >>> 0).toString(36).padStart(7, '0');
  return part() + part();
}

export function emptyProgress(): ProgressDoc {
  return { schema: 1, sessions: [] };
}

function sameMeta(a: SessionMeta, b: SessionMeta): boolean {
  return (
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

const answerKey = (x: AnswerTuple) => JSON.stringify(x);

/** True when every answer of `short` is, in order, the start of `long`. */
function isPrefix(short: readonly AnswerTuple[], long: readonly AnswerTuple[]): boolean {
  return short.length <= long.length && short.every((x, n) => answerKey(x) === answerKey(long[n]!));
}

export type Combined =
  | { readonly kind: 'same' | 'extended'; readonly record: SessionRecord }
  | { readonly kind: 'conflict' };

/** How two versions of one session relate. Symmetric. */
export function combineSessions(a: SessionRecord, b: SessionRecord): Combined {
  if (!sameMeta(a, b)) return { kind: 'conflict' };
  if (a.a.length === b.a.length) {
    return isPrefix(a.a, b.a) ? { kind: 'same', record: a } : { kind: 'conflict' };
  }
  const [short, long] = a.a.length < b.a.length ? [a, b] : [b, a];
  return isPrefix(short.a, long.a) ? { kind: 'extended', record: long } : { kind: 'conflict' };
}

export type UpsertChange = 'inserted' | 'extended' | 'unchanged' | 'conflict';

/**
 * Records a session: inserts it, or replaces it by the longer compatible version. Repeating a call,
 * or a late call with fewer answers, changes nothing (same `doc` object returned).
 */
export function upsertSession(
  doc: ProgressDoc,
  record: SessionRecord,
): { readonly doc: ProgressDoc; readonly change: UpsertChange } {
  const index = doc.sessions.findIndex((s) => s.i === record.i);
  if (index < 0)
    return { doc: { ...doc, sessions: [...doc.sessions, record] }, change: 'inserted' };
  const current = doc.sessions[index]!;
  const combined = combineSessions(current, record);
  if (combined.kind === 'conflict') return { doc, change: 'conflict' };
  if (combined.record === current || combined.kind === 'same') return { doc, change: 'unchanged' };
  const sessions = doc.sessions.map((s, n) => (n === index ? combined.record : s));
  return { doc: { ...doc, sessions }, change: 'extended' };
}

export type ParseResult =
  | { readonly kind: 'ok'; readonly doc: ProgressDoc }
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
    if (!Array.isArray(wrong) || wrong.length === 0) return false;
    if (wrong.length > PROGRESS_LIMITS.maxWrongPerAnswer) return false;
    if (!wrong.every((w) => matches(w, WRONG))) return false;
  }
  return v.length === 3 || direction === 0 || direction === 1;
}

function isSession(v: unknown): v is SessionRecord {
  if (!isObject(v)) return false;
  const keys = Object.keys(v);
  if (keys.length !== SESSION_KEYS.length || !keys.every((k) => SESSION_KEYS.includes(k))) {
    return false;
  }
  return (
    matches(v.i, ID) &&
    isInt(v.t, T_MIN, T_MAX) &&
    isInt(v.z, -840, 840) &&
    typeof v.m === 'string' &&
    MODES.includes(v.m) &&
    matches(v.g, SET_ID) &&
    matches(v.s, SEED) &&
    isInt(v.v, 1, 1000) &&
    typeof v.x === 'string' &&
    CONTEXTS.includes(v.x) &&
    typeof v.o === 'string' &&
    ORIGINS.includes(v.o) &&
    Array.isArray(v.a) &&
    v.a.length <= PROGRESS_LIMITS.maxAnswersPerSession &&
    v.a.every(isAnswer)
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
  const ids = new Set<string>();
  for (const s of sessions) {
    if (!isSession(s)) return { kind: 'invalid', reason: 'session' };
    if (ids.has(s.i)) return { kind: 'invalid', reason: 'duplicated-id' };
    ids.add(s.i);
  }
  return { kind: 'ok', doc: { schema: 1, sessions: sessions as SessionRecord[] } };
}

export function serializeProgress(doc: ProgressDoc): string {
  return JSON.stringify(doc);
}
