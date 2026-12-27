import { getTranslations } from "next-intl/server";
import { MapPin } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/shared/logo";
import { APP_NAME } from "@/lib/constants";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");

  return (
    <footer className="bg-muted/50 border-t">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 md:grid-cols-4">
        <div className="space-y-4 md:col-span-2">
          <Logo />
          <p className="text-muted-foreground max-w-sm text-sm leading-relaxed">
            {t("tagline")}
          </p>
          <p className="text-muted-foreground/80 inline-flex items-center gap-1.5 text-xs">
            <MapPin className="size-3.5" aria-hidden />
            {t("madeIn")}
          </p>
        </div>

        <div>
          <h3 className="mb-4 text-sm font-bold">{t("platform")}</h3>
          <ul className="space-y-3 text-sm">
            <li>
              <Link
                href="/how-it-works"
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {nav("howItWorks")}
              </Link>
            </li>
            <li>
              <Link
                href="/#pricing"
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {nav("pricing")}
              </Link>
            </li>
            <li>
              <Link
                href="/#faq"
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {nav("faq")}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="mb-4 text-sm font-bold">{t("legal")}</h3>
          <ul className="space-y-3 text-sm">
            <li>
              <Link
                href="/terms"
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {t("terms")}
              </Link>
            </li>
            <li>
              <Link
                href="/privacy"
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                {t("privacy")}
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t">
        <div className="text-muted-foreground mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs sm:flex-row">
          <p>
            {t("rights", {
              year: new Date().getFullYear(),
              name: APP_NAME,
            })}
          </p>
          <p>{t("paymentsNote")}</p>
        </div>
      </div>
    </footer>
  );
}
