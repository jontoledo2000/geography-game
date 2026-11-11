import type { ReactNode } from 'react';
import { useI18n } from '../../i18n/I18nProvider.tsx';
import './Learning.css';

/** First opening (no progress, no game link): play at once, or test what you already know. */
export function Welcome({
  onStart,
  onExpert,
  onRestore,
  notice,
  skills,
}: {
  onStart: () => void;
  onExpert: () => void;
  /** Open the backup screen (a new or wiped browser restores without playing first). */
  onRestore: () => void;
  notice?: ReactNode;
  /** The skill chips: a new user can practise one skill without starting the path. */
  skills?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <main className="learning learning--welcome">
      <h1 className="learning__title">{t.learning.welcome.title}</h1>
      <p className="learning__lead">{t.learning.welcome.tagline}</p>
      {notice}
      <div className="learning__actions">
        <button type="button" className="button button--primary" onClick={onStart}>
          {t.learning.welcome.start}
        </button>
        <button type="button" className="learning__link" onClick={onExpert}>
          {t.learning.welcome.expert}
        </button>
        <button type="button" className="learning__link" onClick={onRestore}>
          {t.learning.welcome.restore}
        </button>
      </div>
      {skills}
    </main>
  );
}
