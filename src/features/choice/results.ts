import type { ChoiceQuestion } from '../../core/game/choice.ts';
import type { SessionState } from '../../core/game/session.ts';
import { getMessages, type Locale } from '../../i18n/i18n.ts';
import { optionLabel } from './display.ts';

export interface ChoiceMistake {
  readonly question: ChoiceQuestion;
  /** Wrong options chosen, in order. */
  readonly chosen: readonly string[];
}

/** Questions answered with at least one wrong choice (including revealed ones). */
export function choiceMistakes(result: {
  readonly questions: readonly ChoiceQuestion[];
  readonly session: SessionState;
}): readonly ChoiceMistake[] {
  return result.session.results.flatMap((r, i) =>
    r.wrongAnswers.length > 0 ? [{ question: result.questions[i]!, chosen: r.wrongAnswers }] : [],
  );
}

/** «Bandera de Eslovaquia: elegiste Eslovenia», «Capital de Turquía: elegiste Estambul»… */
export function mistakeText(
  question: ChoiceQuestion,
  chosen: readonly string[],
  locale: Locale,
): string {
  const t = getMessages(locale);
  const label = (id: string) => optionLabel(id, locale);
  const names = chosen.map(label);
  const list =
    names.length > 1
      ? `${names.slice(0, -1).join(', ')} ${t.results.and} ${names.at(-1)}`
      : names[0]!;
  const country = label(question.countryId);
  const m = t.choice.mistakes;
  switch (question.kind) {
    case 'flag-to-country':
      return m.flagToCountry(country, list);
    case 'country-to-flag':
      return m.countryToFlag(country, chosen.length);
    case 'country-to-capital':
      return m.countryToCapital(country, list);
    case 'capital-to-country':
      return m.capitalToCountry(label(`cap:${question.countryId}`), country, list);
  }
}
