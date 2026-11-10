import { describe, expect, it } from 'vitest';
import { EUROPE_GROUPS } from '../../data/didacticGroups.ts';
import type { AnswerTuple, ProgressDoc, SessionRecord } from './progress.ts';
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
    });
  });
});
