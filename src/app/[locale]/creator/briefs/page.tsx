import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Briefcase } from "lucide-react";

import { formatDZD } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireCreatorProfile } from "@/server/permissions";
import { EmptyState } from "@/components/shared/empty-state";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { NicheIcon } from "@/components/shared/niche-icon";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("creatorBriefs");
  return { title: t("title") };
}

export default async function CreatorBriefsPage({
  searchParams,
}: {
  searchParams: Promise<{ niche?: string; q?: string }>;
}) {
  const { creator } = await requireCreatorProfile();
  const t = await getTranslations("creatorBriefs");
  const tCommon = await getTranslations("common");
  const { niche, q } = await searchParams;
  void creator;

  const briefs = await db.brief.findMany({
    where: {
      status: "OPEN",
      ...(niche ? { niches: { has: niche as never } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { productName: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: { brandProfile: { select: { companyName: true } } },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm font-medium ${
      active ? "border-primary bg-accent text-accent-foreground" : "border-border text-muted-foreground"
    }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{t("title")}</h1>
        <form className="flex gap-2" action="/creator/briefs">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder={t("search")}
            className="border-input bg-background h-10 rounded-lg border px-3 text-sm"
          />
          <button
            type="submit"
            className="bg-primary text-primary-foreground rounded-lg px-4 text-sm font-semibold"
          >
            {t("searchBtn")}
          </button>
        </form>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/creator/briefs" className={chip(!niche)}>
          {t("allNiches")}
        </Link>
        {["BEAUTY", "FASHION", "TECH", "FOOD", "HEALTH", "SPORT", "KIDS", "CARS", "EDUCATION", "APPS"].map((n) => (
          <Link key={n} href={`/creator/briefs?niche=${n}`} className={chip(niche === n)}>
            {tCommon(`niches.${n}`)}
          </Link>
        ))}
      </div>

      {briefs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={t("empty")}
          description={t("emptyHint")}
          action={
            <Link
              href="/programs"
              className="bg-cta text-cta-foreground rounded-xl px-5 py-2.5 text-sm font-bold"
            >
              {t("browsePrograms")}
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {briefs.map((brief) => (
            <Link
              key={brief.id}
              href={`/creator/briefs/${brief.id}`}
              className="bg-card hover:border-primary/50 rounded-2xl border p-5 shadow-sm transition-colors"
            >
              <div className="mb-2 flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold">{brief.title}</p>
                  <p className="text-muted-foreground text-xs">
                    {brief.brandProfile.companyName} · {brief.productName}
                  </p>
                </div>
                <NicheIcon
                  niche={brief.niches[0] ?? "OTHER"}
                  className="text-primary mt-1 size-6 shrink-0"
                />
              </div>
              <p className="text-muted-foreground line-clamp-2 text-sm">
                {brief.productDescription}
              </p>
              <div className="mt-3 flex items-center justify-between">
                <div className="flex gap-1.5">
                  <Badge variant="secondary">
                    {tCommon(`aspectRatios.${brief.aspectRatio}`)}
                  </Badge>
                  <Badge variant="secondary">
                    {brief.videoCount} × {brief.durationSeconds}s
                  </Badge>
                </div>
                <span className="text-primary font-extrabold">
                  {formatDZD(brief.budgetPerVideo)}
                  <span className="text-muted-foreground text-xs font-medium">
                    {" "}
                    / {t("perVideo")}
                  </span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
