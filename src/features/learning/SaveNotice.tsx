import { useI18n } from '../../i18n/I18nProvider.tsx';
import { saveNotices, type SaveFlags } from './saveNotices.ts';

/** Save problems and soft warnings about progress storage (nothing when all is well). */
export function SaveNotice({ flags }: { readonly flags: SaveFlags }) {
  const { t } = useI18n();
  const notices = saveNotices(flags, t.learning.save);
  if (notices.length === 0) return null;
  return (
    <div className="save-notice" role="status">
      {notices.map((text) => (
        <p key={text} className="save-notice__text">
          {text}
        </p>
      ))}
    </div>
  );
}
