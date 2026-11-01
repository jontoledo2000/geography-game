import { describe, expect, it } from 'vitest';
import {
  createSession,
  nextQuestion,
  submitAnswer,
  summarize,
  type SessionRules,
  type SessionState,
} from './session.ts';

const rules: SessionRules = { maxAttempts: 3, pointsByAttempt: [100, 60, 30] };
const fresh = () => createSession(['A', 'B', 'C'], 7);
const answer = (s: SessionState, id: string, correct: boolean) =>
  submitAnswer(s, id, correct, rules);

describe('createSession', () => {
  it('starts asking the first question with no score', () => {
    const s = fresh();
    expect(s).toMatchObject({ seed: 7, index: 0, score: 0, wrongAnswers: [], results: [] });
    expect(s.phase.kind).toBe('asking');
  });

  it('rejects empty or duplicated question lists', () => {
    expect(() => createSession([], 1)).toThrow();
    expect(() => createSession(['A', 'A'], 1)).toThrow();
  });
});

describe('submitAnswer', () => {
  it('scores 100 on the first attempt', () => {
    const r = answer(fresh(), 'A', true);
    expect(r.outcome).toBe('correct');
    expect(r.state.score).toBe(100);
    expect(r.state.phase).toEqual({
      kind: 'answered',
      result: { questionId: 'A', wrongAnswers: [], outcome: 'correct', points: 100 },
    });
  });

  it('scores 60 and 30 on the second and third attempts, keeping wrong answers in order', () => {
    const one = answer(answer(fresh(), 'X', false).state, 'A', true);
    expect(one.state.score).toBe(60);
    const w = answer(answer(fresh(), 'X', false).state, 'Y', false);
    expect(w.outcome).toBe('wrong');
    expect(w.state.wrongAnswers).toEqual(['X', 'Y']);
    const two = answer(w.state, 'A', true);
    expect(two.state.score).toBe(30);
  });

  it('reveals after the third wrong answer with 0 points', () => {
    let s = answer(fresh(), 'X', false).state;
    s = answer(s, 'Y', false).state;
    const r = answer(s, 'Z', false);
    expect(r.outcome).toBe('revealed');
    expect(r.state.score).toBe(0);
    expect(r.state.phase).toEqual({
      kind: 'answered',
      result: { questionId: 'A', wrongAnswers: ['X', 'Y', 'Z'], outcome: 'revealed', points: 0 },
    });
  });

  it('does not charge an attempt for repeating a discarded answer', () => {
    const s = answer(fresh(), 'X', false).state;
    const r = answer(s, 'X', false);
    expect(r.outcome).toBe('repeated');
    expect(r.state).toBe(s);
  });

  it('ignores answers outside the asking phase', () => {
    const answered = answer(fresh(), 'A', true).state;
    const r = answer(answered, 'B', true);
    expect(r.outcome).toBe('ignored');
    expect(r.state).toBe(answered);
  });
});

describe('nextQuestion', () => {
  it('moves to the next question and clears the discarded answers', () => {
    const answered = answer(answer(fresh(), 'X', false).state, 'A', true).state;
    const next = nextQuestion(answered, 0);
    expect(next.index).toBe(1);
    expect(next.phase.kind).toBe('asking');
    expect(next.wrongAnswers).toEqual([]);
    expect(next.results).toHaveLength(1);
  });

  it('is idempotent: a stale or repeated next does nothing', () => {
    const answered = answer(fresh(), 'A', true).state;
    const next = nextQuestion(answered, 0);
    expect(nextQuestion(next, 0)).toBe(next);
    const asking = fresh();
    expect(nextQuestion(asking, 0)).toBe(asking);
  });

  it('finishes after the last question', () => {
    let s = fresh();
    for (const [i, id] of ['A', 'B', 'C'].entries()) s = nextQuestion(answer(s, id, true).state, i);
    expect(s.phase.kind).toBe('finished');
    expect(nextQuestion(s, 2)).toBe(s);
    expect(answer(s, 'A', true).outcome).toBe('ignored');
  });
});

describe('summarize', () => {
  it('reports score, accuracy, first-try hits and mistakes', () => {
    let s = fresh();
    s = nextQuestion(answer(s, 'A', true).state, 0); // 100
    s = answer(answer(s, 'X', false).state, 'Y', false).state;
    s = nextQuestion(answer(s, 'B', true).state, 1); // 30
    s = answer(answer(answer(s, 'X', false).state, 'Y', false).state, 'Z', false).state;
    s = nextQuestion(s, 2); // revealed
    const sum = summarize(s, rules);
    expect(sum).toMatchObject({
      score: 130,
      maxScore: 300,
      total: 3,
      correct: 2,
      firstTry: 1,
      revealed: 1,
    });
    expect(sum.accuracy).toBeCloseTo(2 / 3);
    expect(sum.mistakes.map((m) => m.questionId)).toEqual(['B', 'C']);
  });
});
