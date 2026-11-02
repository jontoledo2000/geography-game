import { useState, type ReactNode } from 'react';
import { formatSeed } from '../../core/seed.ts';
import { GAME_SETS } from '../../data/gameSets.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import type { LaunchNotice } from './launch.ts';
import './Game.css';

export interface GameSetupProps {
  readonly title: string;
  /** One paragraph each: the mode's rules and notes. */
  readonly ruleTexts: readonly string[];
  readonly setId: string;
  /** From a shared link; null starts a random game. */
  readonly seed: number | null;
  readonly notices: readonly LaunchNotice[];
  readonly onStart: (setId: string, seed: number | null) => void;
  readonly onBack: () => void;
  /** Mode-specific settings, shown under the set selector (e.g. the question direction). */
  readonly children?: ReactNode;
  /** Questions available in a set for this mode (default: all of its countries). */
  readonly countOf?: (setId: string) => number;
}

export function GameSetup({
  title,
  ruleTexts,
  setId,
  seed,
  notices,
  onStart,
  onBack,
  countOf,
  children,
}: GameSetupProps) {
  const { t, gameSetName } = useI18n();
  const [chosen, setChosen] = useState(setId);
  const noticeText: Record<LaunchNotice, string> = {
    'invalid-seed': t.game.invalidSeed,
    'unknown-set': t.game.unknownSet,
    'unknown-direction': t.game.unknownDirection,
  };

  return (
    <main className="game-setup">
      <h1 className="game-setup__title">{title}</h1>
      {notices.map((n) => (
        <p key={n} className="game-setup__notice" role="status">
          {noticeText[n]}
        </p>
      ))}
      <label className="game-setup__field">
        <span>{t.game.setLabel}</span>
        <select value={chosen} onChange={(e) => setChosen(e.target.value)}>
          {GAME_SETS.map((s) => (
            <option key={s.id} value={s.id}>
              {gameSetName(s.id)} ({countOf ? countOf(s.id) : s.countryIds.length})
            </option>
          ))}
        </select>
      </label>
      {children}
      {ruleTexts.map((text) => (
        <p key={text} className="game-setup__text">
          {text}
        </p>
      ))}
      {seed !== null && <p className="game-setup__seed">{t.game.seedLabel(formatSeed(seed))}</p>}
      <div className="game-setup__actions">
        <button
          type="button"
          className="button button--primary"
          onClick={() => onStart(chosen, seed)}
        >
          {t.game.start}
        </button>
        <button type="button" className="button" onClick={onBack}>
          {t.app.back}
        </button>
      </div>
    </main>
  );
}
