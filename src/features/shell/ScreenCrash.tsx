import { useI18n } from '../../i18n/I18nProvider.tsx';

export interface CrashActions {
  /** Leaves the broken screen (null at the top level: only reloading is possible). */
  readonly onHome: (() => void) | null;
  /** Opens the backup screen, always reachable so a user is never locked out of their data. */
  readonly onData: (() => void) | null;
  /** Progress is being stored: only then may the message say it is saved. */
  readonly saving: boolean | null;
}

/** What a screen shows instead of itself after an unexpected error (see ScreenBoundary). */
export function ScreenCrash({ onHome, onData, saving }: CrashActions) {
  const { t } = useI18n();
  const c = t.app.crash;
  const text = saving === null ? c.textUnknown : saving ? c.text : c.textNotSaving;
  return (
    <main className="learning crash" role="alert">
      <h1 className="learning__title">{c.title}</h1>
      <p className="learning__lead">{text}</p>
      <div className="learning__actions">
        {onHome && (
          <button type="button" className="button button--primary" onClick={onHome}>
            {c.home}
          </button>
        )}
        {onData && (
          <button type="button" className="button" onClick={onData}>
            {c.data}
          </button>
        )}
        <button type="button" className="button" onClick={() => location.reload()}>
          {c.reload}
        </button>
      </div>
    </main>
  );
}
