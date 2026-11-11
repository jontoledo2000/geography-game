import { describe, expect, it } from 'vitest';
import { plannedAnswers, type Exercise } from './exercise.ts';
import {
  pendingAnswers,
  advance,
  createLesson,
  currentExercise,
  lessonProgress,
  replyTo,
  type LessonState,
  type Reply,
} from './lesson.ts';

const present: Exercise = { kind: 'present', entities: ['ESP', 'FRA'], show: 'location' };
const tap = (entity: string, format: 'th' | 'tf' | 'fm' | 'km' = 'tf'): Exercise => ({
  kind: 'tap',
  entity,
  candidates: format === 'th' ? ['ESP', 'FRA'] : null,
  format,
});
const choice: Exercise = {
  kind: 'choice',
  entity: 'ITA',
  format: 'fc',
  options: ['ITA', 'FRA', 'ESP', 'DEU'],
  correctId: 'ITA',
};
const match: Exercise = { kind: 'match', entities: ['ESP', 'FRA', 'ITA'], format: 'mf' };
const place: Exercise = { kind: 'place', entities: ['ESP', 'FRA'] };

const right = (entity: string): Reply => ({ entity, outcome: 0, wrong: [] });
const wrong = (entity: string, tapped = 'DEU'): Reply => ({ entity, outcome: 2, wrong: [tapped] });

/** Replies to the current exercise and moves on. */
function answer(s: LessonState, ...replies: Reply[]): LessonState {
  const replied = replyTo(s, s.step, replies);
  return advance(replied, replied.step);
}

describe('plannedAnswers', () => {
  it('present 0, tap and choice 1, match and place one per entity', () => {
    expect(plannedAnswers([present, tap('ESP'), choice, match, place])).toBe(1 + 1 + 3 + 2);
  });
});

describe('lesson state', () => {
  it('needs at least one planned answer', () => {
    expect(() => createLesson([present], true)).toThrow();
    expect(() => createLesson([], true)).toThrow();
  });

  it('a right answer closes the exercise; the lesson finishes when the queue is empty', () => {
    let s = createLesson([tap('ESP'), choice], true);
    expect(s.phase).toBe('active');
    s = replyTo(s, s.step, [right('ESP')]);
    expect([s.phase, s.lastCorrect]).toEqual(['feedback', true]);
    s = advance(s, s.step);
    expect(currentExercise(s)!.exercise).toBe(choice);
    s = answer(s, right('ITA'));
    expect(s.phase).toBe('finished');
    expect(currentExercise(s)).toBeNull();
    expect(s.answers).toEqual([
      ['ESP', 0, 0, 'tf', 0],
      ['ITA', 0, 0, 'fc', 0],
    ]);
  });

  it('a wrong tap is recorded with its wrong answers and comes back last, flagged as retry', () => {
    let s = createLesson([tap('ESP'), choice], true);
    s = answer(s, wrong('ESP', 'PRT'));
    expect(s.answers).toEqual([['ESP', 2, ['PRT'], 'tf', 0]]);
    expect(s.queue.map((q) => [q.exercise.kind, q.retry])).toEqual([
      ['choice', false],
      ['tap', true],
    ]);
    s = answer(s, right('ITA'));
    expect(s.phase).toBe('active');
    s = answer(s, right('ESP'));
    expect(s.phase).toBe('finished');
    expect(s.answers.at(-1)).toEqual(['ESP', 0, 0, 'tf', 1]);
  });

  it('a retry answered wrong is requeued again; answered right, it closes', () => {
    let s = createLesson([choice], true);
    s = answer(s, wrong('ITA', 'FRA'));
    s = answer(s, wrong('ITA', 'ESP'));
    expect(s.phase).toBe('active');
    s = answer(s, right('ITA'));
    expect(s.phase).toBe('finished');
    expect(s.answers.map((a) => [a[1], a[4]])).toEqual([
      [2, 0],
      [2, 1],
      [0, 1],
    ]);
  });

  it('with requeue = false (challenge) nothing comes back', () => {
    let s = createLesson([tap('ESP'), tap('FRA')], false);
    s = answer(s, wrong('ESP'));
    s = answer(s, right('FRA'));
    expect(s.phase).toBe('finished');
    expect(s.answers).toHaveLength(2);
  });

  it('flag → map and capital → map answers carry their own format', () => {
    let s = createLesson([tap('ESP', 'fm'), tap('FRA', 'km')], true);
    s = answer(s, right('ESP'));
    s = answer(s, right('FRA'));
    expect(s.answers.map((a) => a[3])).toEqual(['fm', 'km']);
  });

  it('match records one answer per entity and is never requeued', () => {
    let s = createLesson([match], true);
    s = answer(s, right('ESP'), wrong('FRA', 'ITA'), right('ITA'));
    expect(s.phase).toBe('finished');
    expect(s.answers).toEqual([
      ['ESP', 0, 0, 'mf', 0],
      ['FRA', 2, ['ITA'], 'mf', 0],
      ['ITA', 0, 0, 'mf', 0],
    ]);
  });

  it('place records one answer per entity with outcome 0, 1 or 2 and is never requeued', () => {
    let s = createLesson([place], true);
    s = answer(
      s,
      { entity: 'ESP', outcome: 1, wrong: [] },
      { entity: 'FRA', outcome: 2, wrong: [] },
    );
    expect(s.phase).toBe('finished');
    expect(s.answers).toEqual([
      ['ESP', 1, 0, 'pl', 0],
      ['FRA', 2, 0, 'pl', 0],
    ]);
  });

  it('present is passed with advance and records nothing', () => {
    let s = createLesson([present, tap('ESP')], true);
    expect(replyTo(s, s.step, [right('ESP')])).toBe(s);
    s = advance(s, s.step);
    expect(currentExercise(s)!.exercise.kind).toBe('tap');
    expect(s.answers).toEqual([]);
  });

  it('a stale step changes nothing: double tap, late timer', () => {
    const s0 = createLesson([tap('ESP'), tap('FRA')], true);
    const s1 = replyTo(s0, s0.step, [right('ESP')]);
    expect(replyTo(s1, s1.step, [right('ESP')])).toBe(s1);
    const s2 = advance(s1, s1.step);
    expect(advance(s2, s1.step)).toBe(s2);
    expect(replyTo(s2, s1.step, [right('FRA')])).toBe(s2);
    expect(s2.answers).toHaveLength(1);
  });

  it('advance does nothing while an exercise is waiting for its answer', () => {
    const s = createLesson([tap('ESP')], true);
    expect(advance(s, s.step)).toBe(s);
  });

  it('refuses replies that do not belong to the exercise', () => {
    const s = createLesson([tap('ESP'), match], true);
    expect(replyTo(s, s.step, [right('FRA')])).toBe(s);
    expect(replyTo(s, s.step, [])).toBe(s);
    const m = advance(replyTo(s, s.step, [right('ESP')]), s.step);
    expect(replyTo(m, m.step, [right('ESP'), right('FRA')])).toBe(m);
  });

  it('a right answer never carries wrong answers', () => {
    let s = createLesson([tap('ESP')], true);
    s = replyTo(s, s.step, [{ entity: 'ESP', outcome: 0, wrong: ['FRA'] }]);
    expect(s.answers[0]).toEqual(['ESP', 0, 0, 'tf', 0]);
  });

  it('closed answers reach planned exactly when the lesson finishes', () => {
    let s = createLesson([present, tap('ESP'), choice, match, place], true);
    expect(lessonProgress(s)).toEqual({ closed: 0, planned: 7 });
    s = advance(s, s.step);
    s = answer(s, wrong('ESP'));
    expect(lessonProgress(s)).toEqual({ closed: 0, planned: 7 });
    s = answer(s, right('ITA'));
    s = answer(s, right('ESP'), wrong('FRA'), right('ITA'));
    s = answer(s, right('ESP'), { entity: 'FRA', outcome: 2, wrong: [] });
    expect(lessonProgress(s)).toEqual({ closed: 6, planned: 7 });
    expect(s.phase).toBe('active');
    s = answer(s, right('ESP'));
    expect(lessonProgress(s)).toEqual({ closed: 7, planned: 7 });
    expect(s.phase).toBe('finished');
  });
});

describe('review B-2: partial answers of a place block', () => {
  const place: Exercise = { kind: 'place', entities: ['ESP', 'FRA', 'ITA'] };
  it('the pieces placed so far give the answers the block will record, as a prefix', () => {
    const s = createLesson([place], true);
    const partial = pendingAnswers(s, 0, [{ entity: 'ESP', outcome: 0, wrong: [] }]);
    expect(partial).toEqual([['ESP', 0, 0, 'pl', 0]]);
    const done = replyTo(s, 0, [
      { entity: 'ESP', outcome: 0, wrong: [] },
      { entity: 'FRA', outcome: 1, wrong: [] },
      { entity: 'ITA', outcome: 0, wrong: [] },
    ]);
    expect(done.answers.slice(0, 1)).toEqual(partial);
  });
  it('nothing for another step, a reply out of order or a finished exercise', () => {
    const s = createLesson([place], true);
    expect(pendingAnswers(s, 1, [{ entity: 'ESP', outcome: 0, wrong: [] }])).toEqual([]);
    expect(pendingAnswers(s, 0, [{ entity: 'FRA', outcome: 0, wrong: [] }])).toEqual([]);
  });
});
