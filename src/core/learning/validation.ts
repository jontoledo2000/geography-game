import { localDay } from './day.ts';
import type { GroupList } from './groups.ts';
import {
  isLessonSession,
  type AnySession,
  type ProgressDoc,
  type SessionContext,
  type SessionOrigin,
} from './progress.ts';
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
}

/** Questions a free game asks (Clásico 10). */
const FREE_QUESTIONS = 10;

function bySession(a: AnySession, b: AnySession): number {
  return a.t - b.t || (a.i < b.i ? -1 : a.i > b.i ? 1 : 0);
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
        firstCompleted: first.a.length >= expectedAnswers(first, groups),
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
  for (const s of sessions) {
    const day = localDay(s.t, s.z);
    days.add(day);
    byOrigin[s.o] += 1;
    answers += s.a.length;
    if (isLessonSession(s)) continue;
    const skill = skillOfMode(s.m);
    for (const [entity, outcome] of s.a) {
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
  };
}
