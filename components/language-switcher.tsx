"use client";

import { usePathname } from "next/navigation";
import { isLocale, locales, localeNames, type Locale } from "@/lib/i18n/config";

export function LanguageSwitcher() {
  const pathname = usePathname() ?? "/";
  const segments = pathname.split("/");
  const current = isLocale(segments[1]) ? segments[1] : undefined;

  function switchTo(locale: Locale) {
    if (locale === current) return;
    // The proxy saves this choice in a cookie when the new URL loads, so later links
    // without a locale prefix keep the language.

    const next = [...segments];
    if (current) next[1] = locale;
    else next.splice(1, 0, locale);
    const target = next.join("/").replace(/\/$/, "") || `/${locale}`;

    // A full page load (rather than a client-side push) guarantees the <html lang/dir>,
    // fonts, and every server-rendered string switch together, including RTL layout.
    window.location.assign(target + window.location.search + window.location.hash);
  }

  return (
    <div className="language-switcher">
      {locales.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          className={locale === current ? "language-option active" : "language-option"}
          aria-pressed={locale === current}
          onClick={() => switchTo(locale)}
        >
          {localeNames[locale]}
        </button>
      ))}
    </div>
  );
}
