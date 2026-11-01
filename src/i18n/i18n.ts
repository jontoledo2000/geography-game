import namesEn from '../data/names.en.json';
import namesEs from '../data/names.es.json';
import { en } from './messages.en.ts';
import { es, type Messages } from './messages.es.ts';

/** UI locales. Spanish is the only one offered in S3; English is kept complete for later. */
export type Locale = 'es' | 'en';

const MESSAGES: Record<Locale, Messages> = { es, en };
const NAMES: Record<Locale, Readonly<Record<string, string>>> = {
  es: namesEs.names,
  en: namesEn.names,
};

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale];
}

/** Country name by language-independent id (src/data/names.<locale>.json, generated from CLDR). */
export function countryName(locale: Locale, id: string): string {
  const name = NAMES[locale][id];
  if (!name) throw new Error(`No ${locale} name for ${id}`);
  return name;
}

export function gameSetName(locale: Locale, setId: string): string {
  const name = MESSAGES[locale].gameSet[setId];
  if (!name) throw new Error(`No ${locale} name for GameSet ${setId}`);
  return name;
}
