import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });
  return { title: t("privacyTitle"), description: t("privacyDescription") };
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("privacy");
  const sections = t.raw("sections") as { heading: string; body: string }[];

  return (
    <section className="py-12 md:py-16">
      <div className="mx-auto w-full max-w-3xl px-4">
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
          {t("title")}
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          {t("updatedAt", { date: t("updatedDate") })}
        </p>
        <div className="mt-10 space-y-8">
          {sections.map((section, index) => (
            <article key={index} className="space-y-2">
              <h2 className="text-lg font-bold">
                {index + 1}. {section.heading}
              </h2>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {section.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
