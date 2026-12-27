import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Calendar, Package2, Video } from "lucide-react";

import { formatDZD, formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireCreatorProfile } from "@/server/permissions";
import { ApplyForm } from "@/components/briefs/apply-form";
import { Badge } from "@/components/ui/badge";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("creatorBriefs");
  return { title: t("detailTitle") };
}

export default async function CreatorBriefDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { creator } = await requireCreatorProfile();
  const locale = await getLocale();
  const { id } = await params;
  const t = await getTranslations("creatorBriefs");
  const tCommon = await getTranslations("common");

  const brief = await db.brief.findUnique({
    where: { id },
    include: {
      brandProfile: { select: { companyName: true, description: true } },
    },
  });
  if (!brief || brief.status !== "OPEN") notFound();

  const application = await db.application.findUnique({
    where: {
      briefId_creatorProfileId: { briefId: brief.id, creatorProfileId: creator.id },
    },
  });

  return (
    <div className="space-y-6">
      <div className="bg-card rounded-2xl border p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold">{brief.title}</h1>
            <p className="text-muted-foreground text-sm">
              {brief.brandProfile.companyName} · {formatDate(brief.createdAt, locale)}
            </p>
          </div>
          <span className="text-primary text-2xl font-extrabold">
            {formatDZD(brief.budgetPerVideo)}
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge variant="secondary">
            <Video className="size-3.5" /> {brief.videoCount} × {brief.durationSeconds}s
          </Badge>
          <Badge variant="secondary">{tCommon(`aspectRatios.${brief.aspectRatio}`)}</Badge>
          <Badge variant="secondary">
            <Calendar className="size-3.5" /> {t("deadlineDays", { days: brief.deadlineDays })}
          </Badge>
          {brief.shipsProduct ? (
            <Badge variant="secondary">
              <Package2 className="size-3.5" /> {t("shipsProduct")}
            </Badge>
          ) : null}
          {brief.languages.map((l) => (
            <Badge key={l} variant="secondary">
              {tCommon(`creatorLanguages.${l}`)}
            </Badge>
          ))}
          {brief.niches.map((n) => (
            <Badge key={n} variant="secondary">
              {tCommon(`niches.${n}`)}
            </Badge>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <section className="bg-card rounded-2xl border p-6 shadow-sm">
            <h2 className="mb-2 font-bold">{t("productSection")}</h2>
            <p className="font-semibold">{brief.productName}</p>
            <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
              {brief.productDescription}
            </p>
          </section>
          <section className="bg-card rounded-2xl border p-6 shadow-sm">
            <h2 className="mb-2 font-bold">{t("deliverablesSection")}</h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {brief.deliverables}
            </p>
          </section>
        </div>

        <div>
          {application ? (
            <div className="bg-card rounded-2xl border p-6 shadow-sm">
              <h2 className="mb-2 font-bold">{t("alreadyApplied")}</h2>
              <p className="text-muted-foreground text-sm">
                {formatDZD(application.proposedPrice)} ·{" "}
                {formatDate(application.createdAt, locale)}
              </p>
            </div>
          ) : (
            <div className="bg-card rounded-2xl border p-6 shadow-sm">
              <h2 className="mb-4 font-bold">{t("applyTitle")}</h2>
              <ApplyForm briefId={brief.id} suggestedPrice={brief.budgetPerVideo} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
