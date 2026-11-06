import type { ReactNode } from 'react';
import type { Recommendation } from '../../core/learning/today.ts';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import { recommendationCopy } from './copy.ts';
import './Learning.css';

export interface TodayProps {
  readonly recommendation: Recommendation;
  readonly notice?: ReactNode;
  readonly onPlay: () => void;
  readonly onAtlas: () => void;
  readonly onFreePlay: () => void;
  readonly onData?: () => void;
}

/** Hoy: one recommendation and one button. No counters, no list of pending tasks. */
export function Today({ recommendation, notice, onPlay, onAtlas, onFreePlay, onData }: TodayProps) {
  const { t } = useI18n();
  const copy = recommendationCopy(recommendation, t);
  return (
    <main className="learning">
      <h1 className="learning__title">{t.learning.today.title}</h1>
      {notice}
      <section className="learning__card">
        <h2 className="learning__card-title">{copy.title}</h2>
        <p className="learning__card-detail">{copy.detail}</p>
        <button type="button" className="button button--primary" onClick={onPlay}>
          {t.learning.today.play}
        </button>
      </section>
      <nav className="learning__actions">
        <button type="button" className="button" onClick={onAtlas}>
          {t.learning.today.atlas}
        </button>
        <button type="button" className="button" onClick={onFreePlay}>
          {t.learning.today.free}
        </button>
        {onData && (
          <button type="button" className="learning__link" onClick={onData}>
            {t.learning.today.data}
          </button>
        )}
      </nav>
    </main>
  );
}
