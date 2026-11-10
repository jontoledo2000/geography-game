import {
  combineSessions,
  isValidSession,
  normalizeSession,
  type ProgressDoc,
  isLessonSession,
  type AnySession,
} from './progress.ts';

/**
 * Merging progress documents (import, other tabs). Spec §11.5:
 * - no answer of either side is ever dropped (a real conflict keeps both versions);
 * - idempotent, commutative and associative on the set of sessions, conflicts included: which
 *   version keeps the id depends only on content (never on argument or JSON key order);
 * - output sorted by (t, i), every session with its keys in a fixed order.
 */

/** 32-bit FNV-1a of the UTF-16 code units of `text`. */
export function fnv1a32(text: string): number {
  let h = 0x811c9dc5;
  for (let n = 0; n < text.length; n++) {
    h ^= text.charCodeAt(n);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const COPY_SUFFIX = /-c[0-9a-z]{1,8}$/;
const baseId = (id: string) => id.replace(COPY_SUFFIX, '');
const withId = (r: AnySession, i: string): AnySession => normalizeSession({ ...r, i });

/** Content of a version under its base id, independent of key order. */
const canonical = (r: AnySession) => {
  const fields: unknown[] = [baseId(r.i), r.t, r.z, r.m, r.g, r.s, r.v, r.x, r.o, r.a];
  // Classic sessions keep the exact text of schema 1: stored conflict-copy ids stay valid.
  if (isLessonSession(r)) fields.push(r.n, r.q);
  return JSON.stringify(fields);
};

/** Id of the conflict copy of a session version: base id + `-c` + hash of its content. */
export function conflictCopyId(record: AnySession): string {
  return `${baseId(record.i)}-c${fnv1a32(canonical(record)).toString(36)}`;
}

/**
 * Every version of one base id, reduced to the maximal ones (a version that is a prefix of another
 * disappears), sorted canonically. The first keeps the base id; the others become conflict copies.
 */
function resolveVersions(versions: readonly AnySession[]): AnySession[] {
  // Fast path: a single version that is not a conflict copy (the common case).
  if (versions.length === 1 && !COPY_SUFFIX.test(versions[0]!.i)) {
    return [normalizeSession(versions[0]!)];
  }
  const normal = versions.map((v) => withId(v, baseId(v.i)));
  const byLength = [...normal].sort((x, y) => y.a.length - x.a.length);
  const kept: AnySession[] = [];
  for (const v of byLength) {
    if (!kept.some((k) => combineSessions(k, v).kind !== 'conflict')) kept.push(v);
  }
  if (kept.length === 1) return kept;
  const sorted = kept
    .map((v) => ({ v, key: canonical(v) }))
    .sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
  return sorted.map(({ v }, n) => (n === 0 ? v : withId(v, conflictCopyId(v))));
}

function bySession(a: AnySession, b: AnySession): number {
  return a.t - b.t || (a.i < b.i ? -1 : a.i > b.i ? 1 : 0);
}

function mergeSessions(all: readonly AnySession[]): AnySession[] {
  const groups = new Map<string, AnySession[]>();
  for (const s of all) {
    const key = baseId(s.i);
    const group = groups.get(key);
    if (group) group.push(s);
    else groups.set(key, [s]);
  }
  return [...groups.values()].flatMap(resolveVersions).sort(bySession);
}

export interface MergeReport {
  readonly doc: ProgressDoc;
  /** Sessions of the result whose content was not in `a` and that do not extend one of `a`. */
  readonly added: number;
  /** Sessions of `a` that the result completes with more answers. */
  readonly extended: number;
  /** Conflict copies whose content was not in `a`. */
  readonly conflicts: readonly { readonly id: string; readonly copyId: string }[];
}

export function mergeProgress(a: ProgressDoc, b: ProgressDoc): MergeReport {
  const sessions = mergeSessions([...a.sessions, ...b.sessions]);
  const contentOfA = new Set(a.sessions.map(canonical));
  const byBaseOfA = new Map<string, AnySession[]>();
  for (const s of a.sessions) {
    const key = baseId(s.i);
    byBaseOfA.set(key, [...(byBaseOfA.get(key) ?? []), withId(s, key)]);
  }
  let added = 0;
  let extended = 0;
  const conflicts: { id: string; copyId: string }[] = [];
  for (const s of sessions) {
    if (contentOfA.has(canonical(s))) continue;
    const base = baseId(s.i);
    const asBase = withId(s, base);
    if (
      (byBaseOfA.get(base) ?? []).some((old) => combineSessions(old, asBase).kind === 'extended')
    ) {
      extended += 1;
      continue;
    }
    added += 1;
    if (COPY_SUFFIX.test(s.i)) conflicts.push({ id: base, copyId: s.i });
  }
  return { doc: { schema: 2, sessions }, added, extended, conflicts };
}

export type UpsertChange = 'inserted' | 'extended' | 'unchanged' | 'conflict' | 'rejected';

/**
 * Records a session (the app calls it after every answer with the full answer list): inserts it,
 * or replaces it by the longer compatible version. Repeating a call, or a late call with fewer
 * answers, changes nothing and returns the same `doc` object. A real conflict keeps both versions.
 * A record that parseProgress would reject (e.g. a device clock set to 2001) is never stored.
 */
export function upsertSession(
  doc: ProgressDoc,
  record: AnySession,
): { readonly doc: ProgressDoc; readonly change: UpsertChange } {
  if (!isValidSession(record)) return { doc, change: 'rejected' };
  const index = doc.sessions.findIndex((s) => s.i === record.i);
  if (index < 0) {
    return {
      doc: { ...doc, sessions: [...doc.sessions, normalizeSession(record)] },
      change: 'inserted',
    };
  }
  const current = doc.sessions[index]!;
  const combined = combineSessions(current, record);
  if (combined.kind === 'conflict') {
    return { doc: mergeProgress(doc, { schema: 2, sessions: [record] }).doc, change: 'conflict' };
  }
  if (combined.record === current || combined.kind === 'same') return { doc, change: 'unchanged' };
  const next = normalizeSession(combined.record);
  const sessions = doc.sessions.map((s, n) => (n === index ? next : s));
  return { doc: { ...doc, sessions }, change: 'extended' };
}
