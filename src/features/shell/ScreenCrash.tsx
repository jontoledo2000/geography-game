import { useI18n } from '../../i18n/I18nProvider.tsx';

/** What a screen shows instead of itself after an unexpected error (see ScreenBoundary). */
export function ScreenCrash({ onHome }: { readonly onHome: (() => void) | null }) {
  const { t } = useI18n();
  const c = t.app.crash;
  return (
    <main className="learning crash" role="alert">
      <h1 className="learning__title">{c.title}</h1>
      <p className="learning__lead">{c.text}</p>
      <div className="learning__actions">
        {onHome && (
          <button type="button" className="button button--primary" onClick={onHome}>
            {c.home}
          </button>
        )}
        <button type="button" className="button" onClick={() => location.reload()}>
          {c.reload}
        </button>
      </div>
    </main>
  );
}
