"use client";

import { useEffect } from "react";
import Link from "next/link";
import { localeHtmlLang, localeLabels, locales, t, type Locale } from "@/lib/i18n";

export function LanguageSwitcher({ current }: { current: Locale }) {
  // <html lang> lives on the root layout, so keep the document language honest per route.
  useEffect(() => {
    document.documentElement.lang = localeHtmlLang[current];
  }, [current]);

  return (
    <nav aria-label={t.languageLabel[current]} className="flex shrink-0 items-center gap-px sm:gap-1">
      {locales.map((locale) => {
        const active = locale === current;

        return (
          <Link
            key={locale}
            href={`/${locale}`}
            hrefLang={localeHtmlLang[locale]}
            aria-current={active ? "true" : undefined}
            className={`flex min-h-9 min-w-[26px] items-center justify-center rounded-full px-1 text-xs font-black uppercase tracking-wider transition-colors min-[360px]:min-w-[30px] min-[360px]:text-[13px] sm:min-h-9 sm:min-w-11 sm:px-3 sm:text-sm ${
              active
                ? "bg-brand text-ink"
                : "border border-line text-muted hover:border-brand/60 hover:text-white"
            }`}
          >
            {locale}
            <span className="sr-only"> — {localeLabels[locale]}</span>
          </Link>
        );
      })}
    </nav>
  );
}
