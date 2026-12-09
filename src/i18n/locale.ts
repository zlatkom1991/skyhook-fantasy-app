import { getLocales } from 'expo-localization';

import en from './messages/en.json';
import sr from './messages/sr.json';

export const LOCALES = ['en', 'sr'] as const;
export type Locale = (typeof LOCALES)[number];

export const MESSAGES: Record<Locale, typeof en> = { en, sr };

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/** The device's language, when the app has it; English otherwise. */
export function deviceLocale(): Locale {
  for (const locale of getLocales()) {
    if (isLocale(locale.languageCode)) return locale.languageCode;
    // Serbian's neighbours read it fine.
    if (['hr', 'bs', 'sh', 'me', 'cnr'].includes(locale.languageCode ?? '')) return 'sr';
  }
  return 'en';
}
