"use client";

import { Compass } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

/**
 * Translated 404 page.
 * Note: a client component (rather than an async server component) because
 * Next.js renders this boundary without `params` during internal renders.
 * The locale comes from NextIntlClientProvider in the [locale] layout.
 */
export default function NotFoundPage() {
  const t = useTranslations("notFound");

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 py-20 text-center">
      <span className="bg-accent text-accent-foreground flex size-16 items-center justify-center rounded-2xl">
        <Compass className="size-8" aria-hidden />
      </span>
      <h1 className="text-3xl font-extrabold">{t("title")}</h1>
      <p className="text-muted-foreground max-w-md leading-relaxed">
        {t("description")}
      </p>
      <Button variant="cta" size="lg" asChild className="mt-2">
        <Link href="/">{t("backHome")}</Link>
      </Button>
    </div>
  );
}
