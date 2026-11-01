import { useState } from 'react';
import { formatSeed } from '../../core/seed.ts';
import { GAME_SETS } from '../../data/gameSets.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import type { LaunchNotice } from './launch.ts';
import './Locate.css';

export interface LocateSetupProps {
  readonly setId: string;
  /** From a shared link; null starts a random game. */
  readonly seed: number | null;
  readonly notices: readonly LaunchNotice[];
  readonly onStart: (setId: string, seed: number | null) => void;
  readonly onBack: () => void;
}

export function LocateSetup({ setId, seed, notices, onStart, onBack }: LocateSetupProps) {
  const { t, gameSetName } = useI18n();
  const [chosen, setChosen] = useState(setId);
  const noticeText: Record<LaunchNotice, string> = {
    'invalid-seed': t.locate.invalidSeed,
    'unknown-set': t.locate.unknownSet,
  };

  return (
    <main className="locate-setup">
      <h1 className="locate-setup__title">{t.locate.title}</h1>
      {notices.map((n) => (
        <p key={n} className="locate-setup__notice" role="status">
          {noticeText[n]}
        </p>
      ))}
      <label className="locate-setup__field">
        <span>{t.locate.setLabel}</span>
        <select value={chosen} onChange={(e) => setChosen(e.target.value)}>
          {GAME_SETS.map((s) => (
            <option key={s.id} value={s.id}>
              {gameSetName(s.id)} ({s.countryIds.length})
            </option>
          ))}
        </select>
      </label>
      <p className="locate-setup__text">{t.locate.rules}</p>
      <p className="locate-setup__text">{t.locate.smallCountries}</p>
      {seed !== null && (
        <p className="locate-setup__seed">{t.locate.seedLabel(formatSeed(seed))}</p>
      )}
      <div className="locate-setup__actions">
        <button
          type="button"
          className="button button--primary"
          onClick={() => onStart(chosen, seed)}
        >
          {t.locate.start}
        </button>
        <button type="button" className="button" onClick={onBack}>
          {t.app.back}
        </button>
      </div>
    </main>
  );
}
