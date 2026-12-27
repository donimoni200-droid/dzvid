import { defineRouting } from "next-intl/routing";

/**
 * Locales: `ar` (default, RTL), `fr`, `en`.
 * Locale is ALWAYS in the URL prefix: /ar/..., /fr/..., /en/...
 */
export const routing = defineRouting({
  locales: ["ar", "fr", "en"],
  defaultLocale: "ar",
  localePrefix: "always",
});

export type AppLocale = (typeof routing.locales)[number];

export const RTL_LOCALES: AppLocale[] = ["ar"];

export function localeDir(locale: string): "rtl" | "ltr" {
  return RTL_LOCALES.includes(locale as AppLocale) ? "rtl" : "ltr";
}

/** ICU locale tags used for dates/numbers (Algeria uses Western digits). */
export const LOCALE_TAGS: Record<AppLocale, string> = {
  ar: "ar-DZ",
  fr: "fr-DZ",
  en: "en-GB",
};
