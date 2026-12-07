// Arabic is the main language of the store: it is listed first (so it leads the language
// switcher) and is the fallback whenever a visitor has not picked a language yet.
export const locales = ["ar", "fr", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";
export const rtlLocales: readonly Locale[] = ["ar"];

// Remembers the visitor's chosen language so URLs without a locale prefix keep it.
export const localeCookie = "biozah-locale";

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}

export const localeNames: Record<Locale, string> = {
  ar: "العربية",
  fr: "Français",
  en: "English",
};
