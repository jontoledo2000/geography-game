import type { ReactNode } from 'react';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import './Home.css';

export function Home({
  notice,
  onToday,
  onExplore,
  onLocate,
  onPlace,
  onFlags,
  onCapitals,
}: {
  notice?: ReactNode;
  /** Back to Hoy (S6). */
  onToday?: () => void;
  onExplore: () => void;
  onLocate: () => void;
  onPlace: () => void;
  onFlags: () => void;
  onCapitals: () => void;
}) {
  const { t } = useI18n();
  return (
    <main className="home">
      <header className="home__header">
        <h1 className="home__title">{t.home.title}</h1>
        <p className="home__subtitle">{t.home.subtitle}</p>
      </header>
      {notice}
      {onToday && (
        <button type="button" className="button home__today" onClick={onToday}>
          {t.learning.today.title}
        </button>
      )}
      <nav className="home__modes">
        <button type="button" className="home__mode home__mode--primary" onClick={onLocate}>
          <span className="home__mode-name">{t.home.locate}</span>
          <span className="home__mode-hint">{t.home.locateHint}</span>
        </button>
        <button type="button" className="home__mode home__mode--primary" onClick={onPlace}>
          <span className="home__mode-name">{t.home.place}</span>
          <span className="home__mode-hint">{t.home.placeHint}</span>
        </button>
        <button type="button" className="home__mode home__mode--primary" onClick={onFlags}>
          <span className="home__mode-name">{t.home.flags}</span>
          <span className="home__mode-hint">{t.home.flagsHint}</span>
        </button>
        <button type="button" className="home__mode home__mode--primary" onClick={onCapitals}>
          <span className="home__mode-name">{t.home.capitals}</span>
          <span className="home__mode-hint">{t.home.capitalsHint}</span>
        </button>
        <button type="button" className="home__mode" onClick={onExplore}>
          <span className="home__mode-name">{t.home.explore}</span>
          <span className="home__mode-hint">{t.home.exploreHint}</span>
        </button>
      </nav>
    </main>
  );
}
