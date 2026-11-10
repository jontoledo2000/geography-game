import type { ChoiceQuestion } from '../../core/game/choice.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import type { OptionState } from './choiceGame.ts';
import { ChoiceOption } from './ChoiceOption.tsx';
import { optionLabel } from './display.ts';
import { FlagImage } from './FlagImage.tsx';

export interface ChoiceQuestionViewProps {
  readonly question: ChoiceQuestion;
  readonly stateOf: (optionId: string) => OptionState;
  /** The question is closed: no option can be chosen any more. */
  readonly answered: boolean;
  readonly onChoose: (optionId: string) => void;
}

/**
 * One multiple-choice question: the flag asked about (flag → country) and its options, as names
 * or as flags. Presentation only; used by the Flags and Capitals games and by lessons.
 */
export function ChoiceQuestionView({
  question,
  stateOf,
  answered,
  onChoose,
}: ChoiceQuestionViewProps) {
  const { t, locale } = useI18n();
  return (
    <>
      {question.kind === 'flag-to-country' && (
        <div className="choice__prompt-flag">
          {/* A new <img> per question: the previous flag never lingers while this one loads. */}
          <FlagImage
            key={question.countryId}
            countryId={question.countryId}
            alt={t.choice.flagAlt}
          />
        </div>
      )}
      <div
        className={
          question.kind === 'country-to-flag' ? 'choice__grid choice__grid--flags' : 'choice__grid'
        }
      >
        {question.options.map((optionId, i) => {
          const state = stateOf(optionId);
          return (
            <ChoiceOption
              key={optionId}
              position={i + 1}
              state={state}
              disabled={answered || state !== 'idle'}
              content={
                question.kind === 'country-to-flag'
                  ? { flag: optionId, label: t.choice.option(i + 1) }
                  : { text: optionLabel(optionId, locale) }
              }
              onChoose={() => onChoose(optionId)}
            />
          );
        })}
      </div>
    </>
  );
}
