import { localDay } from './day.ts';
import type { GroupList } from './groups.ts';
import {
  isLessonSession,
  type AnySession,
  type ProgressDoc,
  type SessionContext,
  type SessionOrigin,
} from './progress.ts';
import { closes, completesNode } from '../lesson/path.ts';
import { FORMATS } from './formats.ts';
import { skillOfMode } from './skills.ts';

/**
 * Descriptive metrics of one exported progress file for the cut 1 user test (spec §12.3). The three
 * axes stay separate: activity is never presented as learning. With 5–6 people they are
 * qualitative, not evidence of retention at scale.
 */
export interface ValidationSummary {
  /** Axis 1 — starting: the first session ever (null without sessions). */
  readonly start: {
    readonly firstContext: SessionContext;
    readonly firstOrigin: SessionOrigin;
    readonly firstAnswers: number;
    readonly firstCompleted: boolean;
  } | null;
  /** Axis 2 — learning: items asked again on a later day; right at the first attempt then. */
  readonly learning: { readonly measured: number; readonly firstTry: number };
  /** Axis 3 — coming back: distinct local days with sessions, answers, sessions by origin. */
  readonly returning: {
    readonly days: number;
    readonly answers: number;
    readonly byOrigin: Readonly<Record<SessionOrigin, number>>;
  };
  /** The path (S6 Rutas): nodes first completed on each day with lessons, lessons left unfinished,
   * and sessions in Aprender (lessons, challenges, fixes), Prácticas and Arcade. */
  readonly path: {
    readonly completedByDay: readonly number[];
    readonly abandoned: number;
    readonly use: { readonly learn: number; readonly practice: number; readonly arcade: number };
  };
}

/** Questions a free game asks (Clásico 10). */
const FREE_QUESTIONS = 10;

function bySession(a: AnySession, b: AnySession): number {
  return a.t - b.t || (a.i < b.i ? -1 : a.i > b.i ? 1 : 0);
}

/** Whether a session was played to its end. */
function completed(s: AnySession, groups: GroupList): boolean {
  if (isLessonSession(s)) return s.a.filter((a) => closes(a, s.x)).length >= s.q;
  return s.a.length >= expectedAnswers(s, groups);
}

function expectedAnswers(s: AnySession, groups: GroupList): number {
  if (s.x === 'guided') {
    const group = groups.groups.find((g) => `group:${g.id}` === s.g);
    return group ? group.countryIds.length : s.a.length;
  }
  if (s.x === 'review') return s.a.length;
  return FREE_QUESTIONS;
}

export function validationSummary(doc: ProgressDoc, groups: GroupList): ValidationSummary {
  const sessions = [...doc.sessions].sort(bySession);
  const first = sessions[0];
  const start = first
    ? {
        firstContext: first.x,
        firstOrigin: first.o,
        firstAnswers: first.a.length,
        firstCompleted: completed(first, groups),
      }
    : null;

  const firstDay = new Map<string, number>();
  const reasked = new Set<string>();
  let measured = 0;
  let firstTry = 0;
  const days = new Set<number>();
  const byOrigin: Record<SessionOrigin, number> = {
    welcome: 0,
    today: 0,
    play: 0,
    link: 0,
    skill: 0,
    path: 0,
  };
  let answers = 0;
  const done = new Set<string>();
  const completedOn = new Map<number, number>();
  let abandoned = 0;
  const use = { learn: 0, practice: 0, arcade: 0 };
  for (const s of sessions) {
    const day = localDay(s.t, s.z);
    days.add(day);
    byOrigin[s.o] += 1;
    answers += s.a.length;
    if (s.x === 'practice') use.practice += 1;
    else if (isLessonSession(s)) use.learn += 1;
    else use.arcade += 1;
    if (isLessonSession(s) && s.x !== 'practice') {
      if (!completedOn.has(day)) completedOn.set(day, 0);
      if (!completed(s, groups)) abandoned += 1;
      if (completesNode(s) && !done.has(s.n)) {
        done.add(s.n);
        completedOn.set(day, completedOn.get(day)! + 1);
      }
    }
    // Lessons count only unaided answers: help is not recall (design §4).
    const asked = isLessonSession(s)
      ? s.a.flatMap(([entity, outcome, , format]) =>
          FORMATS[format].assisted ? [] : [[entity, outcome, FORMATS[format].skill] as const],
        )
      : s.a.map(([entity, outcome]) => [entity, outcome, skillOfMode(s.m)] as const);
    for (const [entity, outcome, skill] of asked) {
      const key = `${entity}|${skill}`;
      const seen = firstDay.get(key);
      if (seen === undefined) firstDay.set(key, day);
      else if (day > seen && !reasked.has(key)) {
        reasked.add(key);
        measured += 1;
        if (outcome === 0) firstTry += 1;
      }
    }
  }
  return {
    start,
    learning: { measured, firstTry },
    returning: { days: days.size, answers, byOrigin },
    path: {
      completedByDay: [...completedOn].sort((a, b) => a[0] - b[0]).map(([, n]) => n),
      abandoned,
      use,
    },
  };
}
