import { LOCALE_TAGS, type AppLocale } from "@/i18n/routing";

/**
 * Formats an amount in Algerian Dinar.
 * Money is ALWAYS an integer DZD amount (no cents) — see src/server/money.ts.
 * Example: 12500 -> "12 500 DA"
 */
export function formatDZD(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? "-" : "";
  const digits = Math.abs(rounded).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  return `${sign}${grouped} DA`;
}

export type FormatDateOptions = {
  withTime?: boolean;
};

/**
 * Formats a date in the Africa/Algiers timezone (Arabic month names for `ar`).
 */
export function formatDate(
  date: Date | string,
  locale: AppLocale | string,
  options: FormatDateOptions = {},
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const tag = LOCALE_TAGS[locale as AppLocale] ?? locale;
  const fmt = new Intl.DateTimeFormat(tag, {
    timeZone: "Africa/Algiers",
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(options.withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
  return fmt.format(d);
}

/** Whole days between now and a future date (negative if past). Used for deadline countdowns. */
export function daysUntil(target: Date | string): number {
  const t = typeof target === "string" ? new Date(target) : target;
  return Math.ceil((t.getTime() - Date.now()) / 86_400_000);
}
