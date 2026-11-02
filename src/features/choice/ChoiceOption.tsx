import type { OptionState } from './choiceGame.ts';
import { FlagImage } from './FlagImage.tsx';

export interface ChoiceOptionProps {
  /** 1-based position (also its key on desktop). */
  readonly position: number;
  readonly state: OptionState;
  readonly disabled: boolean;
  /** Text option, or a flag option (its accessible name never names the country). */
  readonly content: { readonly text: string } | { readonly flag: string; readonly label: string };
  readonly onChoose: () => void;
}

export function ChoiceOption({ position, state, disabled, content, onChoose }: ChoiceOptionProps) {
  const isFlag = 'flag' in content;
  return (
    <button
      type="button"
      className={`choice__option choice__option--${state}${isFlag ? ' choice__option--flag' : ''}`}
      disabled={disabled}
      aria-label={isFlag ? content.label : undefined}
      onClick={onChoose}
    >
      <span className="choice__key" aria-hidden="true">
        {position}
      </span>
      {isFlag ? (
        <FlagImage countryId={content.flag} alt="" />
      ) : (
        <span className="choice__text">{content.text}</span>
      )}
    </button>
  );
}
