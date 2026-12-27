"use client";

import { useTranslations } from "next-intl";

/**
 * Resolves an ActionResult error into a display string: server errors are
 * i18n keys ("form.errors.email") and fall back to the raw string when the
 * key is missing (e.g. technical messages from the payment gateway).
 */
export function useI18nError() {
  const t = useTranslations();
  return (error: string): string => {
    try {
      return t(error);
    } catch {
      return error;
    }
  };
}
