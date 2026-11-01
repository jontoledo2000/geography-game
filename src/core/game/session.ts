/**
 * Generic game session: questions (country ids), attempts, score, transitions and summary.
 * It does not know what a correct answer is: each game mode evaluates and reports `correct`.
 */
export interface SessionRules {
  readonly maxAttempts: number;
  /** Points for a correct answer on attempt n (index n - 1). */
  readonly pointsByAttempt: readonly number[];
}

export interface QuestionResult {
  readonly questionId: string;
  /** Wrong answers in the order given, without repeats. */
  readonly wrongAnswers: readonly string[];
  readonly outcome: 'correct' | 'revealed';
  readonly points: number;
}

export type SessionPhase =
  | { readonly kind: 'asking' }
  | { readonly kind: 'answered'; readonly result: QuestionResult }
  | { readonly kind: 'finished' };

export interface SessionState {
  readonly seed: number;
  readonly questions: readonly string[];
  readonly index: number;
  /** Discarded answers of the current question. */
  readonly wrongAnswers: readonly string[];
  readonly results: readonly QuestionResult[];
  readonly score: number;
  readonly phase: SessionPhase;
}

export type AnswerOutcome = 'correct' | 'wrong' | 'revealed' | 'repeated' | 'ignored';

export interface SessionSummary {
  readonly score: number;
  readonly maxScore: number;
  readonly total: number;
  /** Questions answered correctly on any attempt. */
  readonly correct: number;
  readonly firstTry: number;
  readonly revealed: number;
  /** correct / total. */
  readonly accuracy: number;
  /** Questions with at least one wrong answer (including revealed ones). */
  readonly mistakes: readonly QuestionResult[];
}

export function createSession(questions: readonly string[], seed: number): SessionState {
  if (questions.length === 0) throw new Error('createSession: no questions');
  if (new Set(questions).size !== questions.length) {
    throw new Error('createSession: duplicated questions');
  }
  return {
    seed,
    questions,
    index: 0,
    wrongAnswers: [],
    results: [],
    score: 0,
    phase: { kind: 'asking' },
  };
}

export function submitAnswer(
  s: SessionState,
  answerId: string,
  correct: boolean,
  rules: SessionRules,
): { state: SessionState; outcome: AnswerOutcome } {
  if (s.phase.kind !== 'asking') return { state: s, outcome: 'ignored' };
  if (!correct && s.wrongAnswers.includes(answerId)) return { state: s, outcome: 'repeated' };

  const questionId = s.questions[s.index]!;
  if (correct) {
    const points = rules.pointsByAttempt[s.wrongAnswers.length] ?? 0;
    const result: QuestionResult = {
      questionId,
      wrongAnswers: s.wrongAnswers,
      outcome: 'correct',
      points,
    };
    return {
      state: { ...s, score: s.score + points, phase: { kind: 'answered', result } },
      outcome: 'correct',
    };
  }
  const wrongAnswers = [...s.wrongAnswers, answerId];
  if (wrongAnswers.length < rules.maxAttempts) {
    return { state: { ...s, wrongAnswers }, outcome: 'wrong' };
  }
  const result: QuestionResult = { questionId, wrongAnswers, outcome: 'revealed', points: 0 };
  return {
    state: { ...s, wrongAnswers, phase: { kind: 'answered', result } },
    outcome: 'revealed',
  };
}

/**
 * Closes the answered question and moves on (or finishes). Only acts when the session is in
 * 'answered' on `expectedIndex`, so a late timer or a double tap can never skip a question.
 */
export function nextQuestion(s: SessionState, expectedIndex: number): SessionState {
  if (s.phase.kind !== 'answered' || s.index !== expectedIndex) return s;
  const results = [...s.results, s.phase.result];
  if (s.index + 1 >= s.questions.length) {
    return { ...s, results, wrongAnswers: [], phase: { kind: 'finished' } };
  }
  return { ...s, results, index: s.index + 1, wrongAnswers: [], phase: { kind: 'asking' } };
}

export function summarize(s: SessionState, rules: SessionRules): SessionSummary {
  const total = s.questions.length;
  const correct = s.results.filter((r) => r.outcome === 'correct').length;
  return {
    score: s.score,
    maxScore: total * (rules.pointsByAttempt[0] ?? 0),
    total,
    correct,
    firstTry: s.results.filter((r) => r.outcome === 'correct' && r.wrongAnswers.length === 0)
      .length,
    revealed: s.results.filter((r) => r.outcome === 'revealed').length,
    accuracy: correct / total,
    mistakes: s.results.filter((r) => r.wrongAnswers.length > 0),
  };
}
