import { capitalsById, CHOICE_LOCALES, flagsById, optionLabels } from '../../data/choiceData.ts';
import type { ChoiceQuestion } from '../../core/game/choice.ts';
import { getMessages, type Locale } from '../../i18n/i18n.ts';
import type { ChoiceFeedback } from './choiceGame.ts';

/** How Flags and Capitals options and prompts look: texts, flag files and capital notes. */

/** Text of an option (country, `cap:<id>` or `city:<wikidata>`) in the given language. */
export function optionLabel(optionId: string, locale: Locale): string {
  const label = optionLabels(optionId)[CHOICE_LOCALES.indexOf(locale)];
  if (!label) throw new Error(`No ${locale} label for option ${optionId}`);
  return label;
}

/** URL of a country's flag (shipped in public/flags, loaded on demand). */
export function flagSrc(countryId: string): string {
  const flag = flagsById[countryId];
  if (!flag) throw new Error(`No flag for ${countryId}`);
  return `${import.meta.env.BASE_URL}${flag.file}`;
}

/** Official width / height of a country's flag. */
export function flagRatio(countryId: string): number {
  const flag = flagsById[countryId];
  if (!flag) throw new Error(`No flag for ${countryId}`);
  return flag.ratio;
}

/**
 * A capital as named in "Y is the capital of which country?": when the capital has the country's
 * own name (Luxembourg, Monaco, San Marino) it reads "the city of Y", unless the name already
 * says it (Vatican City).
 */
export function capitalPromptLabel(countryId: string, locale: Locale): string {
  const capital = optionLabel(`cap:${countryId}`, locale);
  const sameName = capital === optionLabel(countryId, locale);
  return sameName && !/\b(ciudad|city)\b/i.test(capital)
    ? getMessages(locale).choice.cityOf(capital)
    : capital;
}

/** Clarification about a capital, shown only after answering (e.g. city-states). */
export function capitalNote(countryId: string, locale: Locale): string | undefined {
  return capitalsById[countryId]?.note?.[locale];
}

/**
 * What the feedback strip says. A revealed flag is named by its option number (drawn on every
 * option), never by colour alone, so it reads the same without colour vision or by voice.
 */
export function feedbackText(
  feedback: ChoiceFeedback,
  question: ChoiceQuestion,
  locale: Locale,
  /** false in guided sessions and reviews: no points, learning first. */
  scored = true,
): string {
  const m = getMessages(locale).choice.feedback;
  switch (feedback.kind) {
    case 'correct':
      return scored ? m.correct(feedback.points) : getMessages(locale).game.correctPlain;
    case 'wrong':
      return m.wrong(feedback.attemptsLeft);
    case 'revealed':
      return question.kind === 'country-to-flag'
        ? m.revealedFlag(question.options.indexOf(feedback.correctId) + 1)
        : m.revealed(optionLabel(feedback.correctId, locale));
  }
}
