import { useI18n } from '../../i18n/I18nProvider.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import './Shell.css';

export type Tab = 'learn' | 'arcade' | 'profile';
const TABS: readonly Tab[] = ['learn', 'arcade', 'profile'];
const ICON: Readonly<Record<Tab, IconName>> = {
  learn: 'compass',
  arcade: 'arcade',
  profile: 'passport',
};

/** Main sections of the app: bottom bar on phones, side rail on wide screens. */
export function TabBar({ current, onChange }: { current: Tab; onChange: (tab: Tab) => void }) {
  const { t } = useI18n();
  return (
    <nav className="tabs" aria-label={t.routes.tabs.label}>
      {TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          className={tab === current ? 'tabs__tab tabs__tab--current' : 'tabs__tab'}
          aria-current={tab === current ? 'page' : undefined}
          onClick={() => onChange(tab)}
        >
          <span className="tabs__icon">
            <Icon name={ICON[tab]} size={22} />
          </span>
          {t.routes.tabs[tab]}
        </button>
      ))}
    </nav>
  );
}
