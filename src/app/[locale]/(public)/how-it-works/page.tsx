import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  BadgeCheck,
  Banknote,
  Camera,
  ClipboardList,
  CreditCard,
  Download,
  MessageSquareText,
  Scale,
  Star,
  Upload,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { LucideIcon } from "lucide-react";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });
  return { title: t("howTitle"), description: t("howDescription") };
}

export default async function HowItWorksPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("howPage");
  const brandSteps = t.raw("brandSteps") as { title: string; description: string; icon: string }[];
  const creatorSteps = t.raw("creatorSteps") as { title: string; description: string; icon: string }[];

  const icons: Record<string, LucideIcon> = {
    clipboard: ClipboardList,
    messages: MessageSquareText,
    card: CreditCard,
    download: Download,
    camera: Camera,
    upload: Upload,
    star: Star,
    wallet: Banknote,
  };

  function StepIcon({ name, className }: { name: string; className?: string }) {
    const Icon = icons[name] ?? BadgeCheck;
    return <Icon className={className} aria-hidden />;
  }

  return (
    <>
      <section className="from-primary/10 border-b bg-gradient-to-b to-transparent py-12 md:py-16">
        <div className="mx-auto w-full max-w-6xl px-4 text-center">
          <h1 className="text-3xl font-extrabold tracking-tight md:text-5xl">
            {t("title")}
          </h1>
          <p className="text-muted-foreground mx-auto mt-4 max-w-2xl leading-relaxed">
            {t("subtitle")}
          </p>
        </div>
      </section>

      <section className="py-12 md:py-16">
        <div className="mx-auto w-full max-w-6xl space-y-6 px-4">
          <Card className="rounded-2xl">
            <CardContent className="space-y-6">
              <h2 className="text-xl font-bold">{t("forBrands")}</h2>
              <ol className="space-y-6">
                {brandSteps.map((step, index) => (
                  <li key={index} className="flex gap-4">
                    <span className="bg-accent text-accent-foreground flex size-11 shrink-0 items-center justify-center rounded-xl">
                      <StepIcon name={step.icon} className="size-5" />
                    </span>
                    <div>
                      <h3 className="font-semibold">
                        {index + 1}. {step.title}
                      </h3>
                      <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardContent className="space-y-6">
              <h2 className="text-xl font-bold">{t("forCreators")}</h2>
              <ol className="space-y-6">
                {creatorSteps.map((step, index) => (
                  <li key={index} className="flex gap-4">
                    <span className="bg-accent text-accent-foreground flex size-11 shrink-0 items-center justify-center rounded-xl">
                      <StepIcon name={step.icon} className="size-5" />
                    </span>
                    <div>
                      <h3 className="font-semibold">
                        {index + 1}. {step.title}
                      </h3>
                      <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-primary/40 bg-accent/40">
            <CardContent className="space-y-4">
              <h2 className="flex items-center gap-2 text-xl font-bold">
                <Scale className="size-5 text-primary" aria-hidden />
                {t("safety.title")}
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                {t("safety.description")}
              </p>
              <ul className="space-y-3">
                {(
                  t.raw("safety.points") as { title: string; description: string }[]
                ).map((point, index) => (
                  <li key={index} className="flex gap-3">
                    <BadgeCheck className="text-primary mt-0.5 size-5 shrink-0" aria-hidden />
                    <div>
                      <p className="text-sm font-semibold">{point.title}</p>
                      <p className="text-muted-foreground text-sm leading-relaxed">
                        {point.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <div className="flex flex-col items-center gap-3 py-6 text-center sm:flex-row sm:justify-center">
            <Button variant="cta" size="lg" asChild>
              <Link href="/register">{t("ctaBrand")}</Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/register">{t("ctaCreator")}</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
