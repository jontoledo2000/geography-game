import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { countryName, gameSetName, getMessages, type Locale } from './i18n.ts';
import type { Messages } from './messages.es.ts';

export interface I18n {
  readonly locale: Locale;
  readonly t: Messages;
  readonly countryName: (id: string) => string;
  readonly gameSetName: (setId: string) => string;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const value = useMemo<I18n>(
    () => ({
      locale,
      t: getMessages(locale),
      countryName: (id) => countryName(locale, id),
      gameSetName: (setId) => gameSetName(locale, setId),
    }),
    [locale],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n outside I18nProvider');
  return value;
}
