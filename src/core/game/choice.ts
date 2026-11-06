import { createRng, sampleWithoutReplacement, type Rng } from '../random.ts';
import { createSession, type SessionRules, type SessionState } from './session.ts';

/**
 * Multiple-choice questions shared by the Flags and Capitals modes. The question and every
 * option are plain ids (a country, a capital, a decoy city); what they look like is the UI's
 * business. Each category plugs in its own DistractorSource per question kind.
 */
export type ChoiceKind =
  'flag-to-country' | 'country-to-flag' | 'capital-to-country' | 'country-to-capital';

export interface ChoiceQuestion {
  /** What is asked about; also this question's id in the session. */
  readonly countryId: string;
  readonly kind: ChoiceKind;
  /** Shuffled option ids; exactly one equals `correctId`. */
  readonly options: readonly string[];
  readonly correctId: string;
}

export interface ChoiceRules extends SessionRules {
  /** Bumped when a change would make an existing seed produce a different game. */
  readonly version: number;
  readonly questionsPerGame: number;
  readonly optionsPerQuestion: number;
  /** Delay before moving on after a correct answer. */
  readonly autoAdvanceMs: number;
}

/** What a category provides for one kind of question. */
export interface DistractorSource {
  /** The option that stands for this country in this kind of question (the right answer). */
  optionId(countryId: string): string;
  /** Options that look or sound like the answer (similar flags, confusable capitals, decoys). */
  similar(countryId: string): readonly string[];
  /** Options of the nearest countries. */
  nearby(countryId: string): readonly string[];
  /** Every valid option (the random bucket). */
  readonly pool: readonly string[];
  /** Two options that would look the same on screen (same text, same image). */
  sameLook(a: string, b: string): boolean;
  /** Options that must never appear in a question about this country. */
  forbidden?(countryId: string): readonly string[];
}

export interface ChoiceGame {
  readonly session: SessionState;
  readonly questions: readonly ChoiceQuestion[];
}

const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng.next() * items.length)]!;

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * "Balanced" distractors: the n-th distractor comes from bucket min(n, 2) of
 * [similar, nearby, random], falling back to the following buckets when one has no usable option.
 * A future difficulty would only change which bucket each distractor starts from.
 */
function distractors(countryId: string, src: DistractorSource, count: number, rng: Rng): string[] {
  const correct = src.optionId(countryId);
  const forbidden = new Set(src.forbidden?.(countryId) ?? []);
  const chosen = [correct];
  const usable = (o: string) =>
    !chosen.includes(o) && !forbidden.has(o) && !chosen.some((c) => src.sameLook(c, o));
  const buckets = [src.similar(countryId), src.nearby(countryId), src.pool];
  for (let n = 0; n < count; n++) {
    let option: string | undefined;
    for (let b = Math.min(n, buckets.length - 1); b < buckets.length && !option; b++) {
      const candidates = buckets[b]!.filter(usable);
      if (candidates.length > 0) option = pick(candidates, rng);
    }
    if (!option) throw new Error(`createChoiceGame: not enough options for ${countryId}`);
    chosen.push(option);
  }
  return chosen.slice(1);
}

/**
 * Creates a game. Random draws happen in a fixed order, so a seed always gives the same game:
 * 1) the questions (sample of `countryIds`); 2) for each question in order: its kind (only when
 * several are allowed), one distractor per bucket, then the shuffle of its options.
 * Changing this order changes existing seeds: bump the rules' `version`.
 */
export function createChoiceGame(
  countryIds: readonly string[],
  kinds: readonly ChoiceKind[],
  sourceFor: (kind: ChoiceKind) => DistractorSource,
  seed: number,
  rules: ChoiceRules,
): ChoiceGame {
  if (kinds.length === 0) throw new Error('createChoiceGame: no question kinds');
  if (countryIds.length < rules.questionsPerGame) {
    throw new Error(
      `createChoiceGame: ${countryIds.length} countries, ${rules.questionsPerGame} needed`,
    );
  }
  const rng = createRng(seed);
  const asked = sampleWithoutReplacement(countryIds, rules.questionsPerGame, rng);
  return {
    session: createSession(asked, seed),
    questions: buildQuestions(asked, kinds, sourceFor, rng, rules),
  };
}

/**
 * A game over an explicit, ordered list of countries (guided sessions and reviews). Same draws as
 * createChoiceGame after its sampling step: kind, distractors and shuffle per question.
 */
export function createChoiceGameFor(
  asked: readonly string[],
  kinds: readonly ChoiceKind[],
  sourceFor: (kind: ChoiceKind) => DistractorSource,
  seed: number,
  rules: ChoiceRules,
): ChoiceGame {
  if (kinds.length === 0) throw new Error('createChoiceGameFor: no question kinds');
  if (asked.length === 0) throw new Error('createChoiceGameFor: no questions');
  const questions = buildQuestions(asked, kinds, sourceFor, createRng(seed), rules);
  return { session: createSession(asked, seed), questions };
}

function buildQuestions(
  asked: readonly string[],
  kinds: readonly ChoiceKind[],
  sourceFor: (kind: ChoiceKind) => DistractorSource,
  rng: Rng,
  rules: ChoiceRules,
): ChoiceQuestion[] {
  return asked.map((countryId): ChoiceQuestion => {
    const kind = kinds.length > 1 ? pick(kinds, rng) : kinds[0]!;
    const src = sourceFor(kind);
    const correctId = src.optionId(countryId);
    const options = shuffle(
      [correctId, ...distractors(countryId, src, rules.optionsPerQuestion - 1, rng)],
      rng,
    );
    return { countryId, kind, options, correctId };
  });
}

export function isCorrectChoice(question: ChoiceQuestion, optionId: string): boolean {
  return optionId === question.correctId;
}

/** Which way the questions go: towards the country, from the country, or both mixed. */
export type Direction = 'mix' | 'to-country' | 'from-country';
