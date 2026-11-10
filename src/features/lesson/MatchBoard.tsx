import { useEffect, useRef, useState } from 'react';
import type { Exercise } from '../../core/lesson/exercise.ts';
import type { Reply } from '../../core/lesson/lesson.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { optionLabel } from '../choice/display.ts';
import { FlagImage } from '../choice/FlagImage.tsx';
import { createMatch, matchDone, matchReplies, pickItem } from './matchState.ts';

export interface MatchBoardProps {
  readonly exercise: Extract<Exercise, { readonly kind: 'match' }>;
  readonly seed: number;
  /** The exercise is closed: nothing can be picked any more. */
  readonly locked: boolean;
  readonly onDone: (replies: readonly Reply[]) => void;
}

/** Pairs countries (left) with their flags or capitals (right). Works with taps and the keyboard. */
export function MatchBoard({ exercise, seed, locked, onDone }: MatchBoardProps) {
  const { t, locale, countryName } = useI18n();
  const m = t.routes.lesson;
  const [state, setState] = useState(() => createMatch(exercise.entities, seed));
  const flags = exercise.format === 'mf';

  const reported = useRef(false);
  useEffect(() => {
    if (reported.current || !matchDone(state)) return;
    reported.current = true;
    onDone(matchReplies(state));
  }, [state, onDone]);

  const item = (side: 'left' | 'right', id: string, position: number) => {
    const matched = state.matched.includes(id);
    const picked = state.picked?.side === side && state.picked.id === id;
    const wrong = state.lastWrong?.[side === 'left' ? 0 : 1] === id;
    const status = matched ? 'matched' : picked ? 'picked' : wrong ? 'wrong' : 'idle';
    return (
      <button
        key={id}
        type="button"
        className={`match__item match__item--${status}`}
        disabled={locked || matched}
        aria-pressed={picked}
        aria-label={side === 'right' && flags ? m.flagOption(position) : undefined}
        onClick={() => setState((s) => pickItem(s, side, id))}
      >
        {side === 'left' ? (
          countryName(id)
        ) : flags ? (
          <FlagImage countryId={id} alt="" />
        ) : (
          optionLabel(`cap:${id}`, locale)
        )}
      </button>
    );
  };

  return (
    <div className={flags ? 'match match--flags' : 'match'}>
      <div className="match__columns">
        <div className="match__column">{state.left.map((id, n) => item('left', id, n + 1))}</div>
        <div className="match__column">{state.right.map((id, n) => item('right', id, n + 1))}</div>
      </div>
      <p className="match__status" aria-live="polite">
        {state.lastWrong ? m.matchWrong : state.matched.length > 0 ? m.matchRight : ''}
      </p>
    </div>
  );
}
