import { describe, expect, it } from 'vitest';
import {
  createChoiceGame,
  isCorrectChoice,
  type ChoiceKind,
  type ChoiceRules,
  type DistractorSource,
} from './choice.ts';
import { nextQuestion, submitAnswer, summarize } from './session.ts';

const RULES: ChoiceRules = {
  version: 1,
  questionsPerGame: 10,
  optionsPerQuestion: 4,
  maxAttempts: 2,
  pointsByAttempt: [100, 40],
  autoAdvanceMs: 1200,
};
const countries = Array.from({ length: 20 }, (_, i) => `C${String(i).padStart(2, '0')}`);
const FLAG: ChoiceKind = 'flag-to-country';
const CAP: ChoiceKind = 'country-to-capital';

/** Buckets are disjoint and recognisable by prefix: S (similar), N (nearby), P (pool). */
function source(overrides: Partial<DistractorSource> = {}): DistractorSource {
  return {
    optionId: (id) => `opt:${id}`,
    similar: (id) => [`S1:${id}`, `S2:${id}`],
    nearby: (id) => [`N1:${id}`, `N2:${id}`, `N3:${id}`],
    pool: Array.from({ length: 12 }, (_, i) => `P${i}`),
    sameLook: () => false,
    ...overrides,
  };
}
const bucketOf = (option: string) => option[0]!;

describe('createChoiceGame', () => {
  it('builds 10 questions with 4 distinct options and exactly one correct', () => {
    const { questions, session } = createChoiceGame(countries, [FLAG], () => source(), 7, RULES);
    expect(questions).toHaveLength(10);
    expect(session.questions).toEqual(questions.map((q) => q.countryId));
    for (const q of questions) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.correctId).toBe(`opt:${q.countryId}`);
      expect(q.options.filter((o) => o === q.correctId)).toHaveLength(1);
      expect(q.kind).toBe(FLAG);
    }
  });

  it('Balanced: one distractor from each bucket (similar, nearby, random)', () => {
    const { questions } = createChoiceGame(countries, [FLAG], () => source(), 3, RULES);
    for (const q of questions) {
      const buckets = q.options
        .filter((o) => o !== q.correctId)
        .map(bucketOf)
        .sort();
      expect(buckets).toEqual(['N', 'P', 'S']);
    }
  });

  it('falls back to the next bucket when one is empty', () => {
    const noSimilar = createChoiceGame(
      countries,
      [FLAG],
      () => source({ similar: () => [] }),
      3,
      RULES,
    );
    for (const q of noSimilar.questions) {
      const buckets = q.options
        .filter((o) => o !== q.correctId)
        .map(bucketOf)
        .sort();
      expect(buckets).toEqual(['N', 'N', 'P']);
    }
    const onlyPool = createChoiceGame(
      countries,
      [FLAG],
      () => source({ similar: () => [], nearby: () => [] }),
      3,
      RULES,
    );
    for (const q of onlyPool.questions) {
      expect(q.options.filter((o) => o !== q.correctId).map(bucketOf)).toEqual(['P', 'P', 'P']);
    }
  });

  it('never offers an option that looks like one already chosen, nor a forbidden one', () => {
    const { questions } = createChoiceGame(
      countries,
      [FLAG],
      () =>
        source({
          // S1 looks exactly like the answer; S2 is forbidden: the similar bucket is unusable.
          sameLook: (a, b) =>
            [a, b].some((x) => x.startsWith('opt:')) && [a, b].some((x) => x.startsWith('S1')),
          forbidden: (id) => [`S2:${id}`],
        }),
      5,
      RULES,
    );
    for (const q of questions) {
      expect(q.options.some((o) => o.startsWith('S'))).toBe(false);
      expect(
        q.options
          .filter((o) => o !== q.correctId)
          .map(bucketOf)
          .sort(),
      ).toEqual(['N', 'N', 'P']);
    }
  });

  it('never repeats the answer as a distractor even if a bucket contains it', () => {
    const { questions } = createChoiceGame(
      countries,
      [FLAG],
      () => source({ similar: (id) => [`opt:${id}`], pool: countries.map((c) => `opt:${c}`) }),
      9,
      RULES,
    );
    for (const q of questions) expect(new Set(q.options).size).toBe(4);
  });

  it('is reproducible: same seed → same questions, kinds and option order', () => {
    const a = createChoiceGame(countries, [FLAG, CAP], () => source(), 42, RULES);
    const b = createChoiceGame(countries, [FLAG, CAP], () => source(), 42, RULES);
    expect(b.questions).toEqual(a.questions);
    const c = createChoiceGame(countries, [FLAG, CAP], () => source(), 43, RULES);
    expect(c.questions).not.toEqual(a.questions);
  });

  it('uses the only kind given, and mixes kinds when given several', () => {
    const single = createChoiceGame(countries, [CAP], () => source(), 1, RULES);
    expect(new Set(single.questions.map((q) => q.kind))).toEqual(new Set([CAP]));
    const seen = new Set<ChoiceKind>();
    for (let seed = 1; seed <= 20; seed++) {
      for (const q of createChoiceGame(countries, [FLAG, CAP], () => source(), seed, RULES)
        .questions) {
        seen.add(q.kind);
      }
    }
    expect(seen).toEqual(new Set([FLAG, CAP]));
  });

  it('passes the kind to the source of each question', () => {
    const asked: ChoiceKind[] = [];
    createChoiceGame(
      countries,
      [FLAG, CAP],
      (kind) => {
        asked.push(kind);
        return source();
      },
      2,
      RULES,
    );
    expect(asked.length).toBeGreaterThan(0);
  });

  it('rejects too few countries or options', () => {
    expect(() => createChoiceGame(countries.slice(0, 9), [FLAG], () => source(), 1, RULES)).toThrow(
      /countries/,
    );
    expect(() =>
      createChoiceGame(
        countries,
        [FLAG],
        () => source({ similar: () => [], nearby: () => [], pool: ['P1', 'P2'] }),
        1,
        RULES,
      ),
    ).toThrow(/options/);
  });
});

describe('integration with the generic session', () => {
  const game = createChoiceGame(countries, [FLAG], () => source(), 11, RULES);
  const q = game.questions[0]!;
  const wrong = q.options.filter((o) => o !== q.correctId);

  it('first try scores 100', () => {
    const r = submitAnswer(game.session, q.correctId, isCorrectChoice(q, q.correctId), RULES);
    expect(r.outcome).toBe('correct');
    expect(r.state.score).toBe(100);
  });

  it('second try scores 40', () => {
    const s1 = submitAnswer(game.session, wrong[0]!, isCorrectChoice(q, wrong[0]!), RULES);
    expect(s1.outcome).toBe('wrong');
    const s2 = submitAnswer(s1.state, q.correctId, isCorrectChoice(q, q.correctId), RULES);
    expect(s2.state.score).toBe(40);
  });

  it('two failures reveal the answer with no points, and summarize counts it', () => {
    const s1 = submitAnswer(game.session, wrong[0]!, false, RULES).state;
    const s2 = submitAnswer(s1, wrong[1]!, false, RULES);
    expect(s2.outcome).toBe('revealed');
    const done = nextQuestion(s2.state, 0);
    const summary = summarize(done, RULES);
    expect(summary.maxScore).toBe(1000);
    expect(summary.revealed).toBe(1);
  });
});
