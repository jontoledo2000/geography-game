/**
 * Corrections to CLDR country names, each with its source. Everything else comes from CLDR
 * unchanged (see names.ts). Keep this list short and justified.
 */
export const NAME_OVERRIDES: Readonly<Record<'es' | 'en', Readonly<Record<string, string>>>> = {
  es: {
    // CLDR: "Territorios Palestinos". The dataset marks PSE as a partially recognised state
    // (docs/geo/europa-territorios.md). The UN calls it "Estado de Palestina" (non-member observer
    // State since UNGA resolution 67/19, 2012); short form "Palestina".
    PSE: 'Palestina',
    // CLDR 48: "Islas Aland", without the Å of the official (Swedish) name "Åland", which CLDR
    // itself keeps in English ("Åland Islands"). Restored for consistency between locales.
    ALA: 'Islas Åland',
  },
  en: {
    // Same reason as es: UN short form of "State of Palestine".
    PSE: 'Palestine',
    // CLDR: "Bosnia & Herzegovina". ISO 3166-1 and the UN use "Bosnia and Herzegovina".
    BIH: 'Bosnia and Herzegovina',
  },
};
