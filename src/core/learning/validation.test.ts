import { describe, expect, it } from 'vitest';
import { EUROPE_GROUPS } from '../../data/didacticGroups.ts';
import type {
  AnswerTuple,
  LessonAnswer,
  LessonSession,
  ProgressDoc,
  SessionRecord,
} from './progress.ts';
import { validationSummary } from './validation.ts';

const BASE = Date.UTC(2026, 10, 7, 10);
let n = 0;
const at = (
  day: number,
  over: Partial<SessionRecord>,
  a: readonly AnswerTuple[],
): SessionRecord => ({
  i: `v${String(++n).padStart(6, '0')}`,
  t: BASE + day * 86_400_000 + n,
  z: 0,
  m: 'locate',
  g: 'europe-extended',
  s: '1',
  v: 1,
  x: 'free',
  o: 'play',
  a,
  ...over,
});
const doc = (...sessions: SessionRecord[]): ProgressDoc => ({ schema: 2, sessions });
const ids = (xs: string[], o: 0 | 1 | 2 = 0): AnswerTuple[] => xs.map((x) => [x, o, 0]);

describe('validationSummary', () => {
  it('start: the first session, its origin and whether it was completed', () => {
    const d = doc(
      at(
        0,
        { x: 'guided', g: 'group:anchors', o: 'welcome' },
        ids(['ESP', 'FRA', 'ITA', 'DEU', 'GBR']),
      ),
    );
    expect(validationSummary(d, EUROPE_GROUPS).start).toEqual({
      firstContext: 'guided',
      firstOrigin: 'welcome',
      firstAnswers: 5,
      firstCompleted: true,
    });
  });

  it('start: an abandoned first session is not completed', () => {
    const d = doc(at(0, { x: 'free', o: 'welcome' }, ids(['ESP', 'FRA'])));
    expect(validationSummary(d, EUROPE_GROUPS).start?.firstCompleted).toBe(false);
  });

  it('learning: first re-ask on a later day, right at the first attempt', () => {
    const d = doc(
      at(0, { x: 'guided', g: 'group:anchors' }, ids(['ESP', 'FRA', 'ITA'])),
      at(0, {}, ids(['ESP'])), // same day: not a re-ask
      at(1, { x: 'review' }, [
        ['ESP', 0, 0],
        ['FRA', 2, ['BEL']],
      ]),
      at(3, {}, ids(['FRA'])), // second re-ask: ignored
    );
    expect(validationSummary(d, EUROPE_GROUPS).learning).toEqual({ measured: 2, firstTry: 1 });
  });

  it('return: distinct days and sessions by origin, kept apart from learning', () => {
    const d = doc(
      at(0, { o: 'welcome' }, ids(['ESP'])),
      at(0, { o: 'today' }, ids(['FRA'])),
      at(2, { o: 'play' }, ids(['ITA'])),
      at(2, { o: 'link' }, ids(['DEU'])),
    );
    expect(validationSummary(d, EUROPE_GROUPS).returning).toEqual({
      days: 2,
      answers: 4,
      byOrigin: { welcome: 1, today: 1, play: 1, link: 1, skill: 0, path: 0 },
    });
  });

  it('an empty document gives empty sections', () => {
    expect(validationSummary(doc(), EUROPE_GROUPS)).toEqual({
      start: null,
      learning: { measured: 0, firstTry: 0 },
      returning: {
        days: 0,
        answers: 0,
        byOrigin: { welcome: 0, today: 0, play: 0, link: 0, skill: 0, path: 0 },
      },
      path: { completedByDay: [], abandoned: 0, use: { learn: 0, practice: 0, arcade: 0 } },
    });
  });
});

describe('validationSummary: lesson sessions (S6 Rutas)', () => {
  const lesson = (
    day: number,
    n: string,
    q: number,
    a: readonly LessonAnswer[],
    over: Partial<LessonSession> = {},
  ): LessonSession => ({
    ...(at(day, {}, []) as unknown as LessonSession),
    m: 'mixed',
    x: 'lesson',
    o: 'path',
    n,
    q,
    a,
    ...over,
  });
  const ok = (e: string, f: LessonAnswer[3] = 'tf'): LessonAnswer => [e, 0, 0, f, 0];
  const docOf = (...s: (SessionRecord | LessonSession)[]): ProgressDoc => ({
    schema: 2,
    sessions: s,
  });

  it('a first lesson is completed when its closing answers reach q, not 10', () => {
    const s = validationSummary(
      docOf(lesson(0, 'eu.anchors.1', 2, [ok('ESP'), ok('FRA')])),
      EUROPE_GROUPS,
    );
    expect(s.start).toMatchObject({
      firstContext: 'lesson',
      firstOrigin: 'path',
      firstCompleted: true,
    });
    const half = validationSummary(docOf(lesson(0, 'eu.anchors.1', 3, [ok('ESP')])), EUROPE_GROUPS);
    expect(half.start?.firstCompleted).toBe(false);
  });

  it('path: nodes completed per day, abandoned lessons, and use of Aprender / Prácticas / Arcade', () => {
    const s = validationSummary(
      docOf(
        lesson(0, 'eu.anchors.1', 1, [ok('ESP')]),
        lesson(0, 'eu.anchors.2', 2, [ok('ESP', 'fc')]),
        lesson(1, 'eu.anchors.2', 1, [ok('ESP', 'fc')]),
        lesson(1, 'eu.practice.flag', 1, [ok('FRA', 'fc')], { x: 'practice', o: 'skill' }),
        at(1, { x: 'practice', o: 'skill', m: 'place' }, ids(['ITA'])),
        at(2, {}, ids(['DEU'])),
      ),
      EUROPE_GROUPS,
    );
    expect(s.path.completedByDay).toEqual([1, 1]);
    expect(s.path.abandoned).toBe(1);
    expect(s.path.use).toEqual({ learn: 3, practice: 2, arcade: 1 });
  });

  it('learning: independent lesson answers on a later day count; assisted ones never do', () => {
    const s = validationSummary(
      docOf(
        lesson(0, 'eu.anchors.1', 2, [ok('ESP', 'th'), ok('ESP')]),
        lesson(1, 'eu.anchors.2', 1, [['ESP', 1, ['FRA'], 'tf', 0]]),
        lesson(1, 'eu.anchors.2', 1, [ok('FRA', 'th')]),
        lesson(2, 'eu.anchors.3', 1, [ok('FRA', 'tf')]),
      ),
      EUROPE_GROUPS,
    );
    // ESP: seen day 0, re-asked day 1 (wrong). FRA: only assisted on day 1, so day 2 is not a re-ask.
    expect(s.learning).toEqual({ measured: 1, firstTry: 0 });
  });
});
