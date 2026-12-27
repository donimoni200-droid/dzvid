import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Star } from "lucide-react";

import { formatDZD, formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireBrandProfile } from "@/server/permissions";
import { getMediaUrl } from "@/server/storage";
import { DirectHireButton } from "@/components/creators/direct-hire-button";
import { InviteCreatorButton } from "@/components/briefs/applicant-actions";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("brandCreators");
  return { title: t("detailTitle") };
}

export default async function BrandCreatorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireBrandProfile();
  const locale = await getLocale();
  const { id } = await params;
  const t = await getTranslations("brandCreators");
  const tCommon = await getTranslations("common");

  const creator = await db.creatorProfile.findUnique({
    where: { id },
    include: {
      wilaya: { select: { nameFr: true, nameAr: true } },
      reviewsReceived: {
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { brandProfile: { select: { companyName: true } } },
      },
    },
  });
  if (!creator || creator.verificationStatus !== "VERIFIED") notFound();

  const portfolio = await db.portfolioItem.findMany({
    where: { creatorProfileId: creator.id },
    orderBy: { order: "asc" },
    take: 6,
  });
  const openBriefs = await db.brief.findMany({
    where: { status: "OPEN" },
    select: { id: true, title: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const media = await Promise.all(
    portfolio.map(async (item) => ({
      id: item.id,
      url: await getMediaUrl(item.videoKey),
    })),
  );
  const settings = await db.platformSetting.findUnique({ where: { id: "main" } });

  return (
    <div className="space-y-6">
      <div className="bg-card rounded-2xl border p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <Avatar className="size-16">
              <AvatarFallback className="bg-accent text-accent-foreground text-xl font-bold">
                {creator.displayName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-xl font-extrabold">{creator.displayName}</h1>
              <p className="text-muted-foreground text-sm">
                {locale === "ar" ? creator.wilaya.nameAr : creator.wilaya.nameFr} ·{" "}
                <Star className="text-cta inline size-3.5 fill-cta" />{" "}
                {creator.ratingAvg.toFixed(1)} ({creator.ratingCount}) ·{" "}
                {creator.completedOrders} {t("ordersDone")}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {creator.languages.map((l) => (
                  <Badge key={l} variant="secondary">
                    {tCommon(`creatorLanguages.${l}`)}
                  </Badge>
                ))}
                {creator.niches.map((n) => (
                  <Badge key={n} variant="secondary">
                    {tCommon(`niches.${n}`)}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <p className="text-primary text-lg font-extrabold">
              {formatDZD(creator.basePrice)}
              <span className="text-muted-foreground text-xs"> / {t("perVideo")}</span>
            </p>
            <DirectHireButton
              creatorProfileId={creator.id}
              minBudget={settings?.minBudgetPerVideo ?? 3000}
            />
          </div>
        </div>
        {creator.bio ? (
          <p className="text-muted-foreground mt-4 text-sm leading-relaxed">{creator.bio}</p>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="bg-card rounded-2xl border p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold">{t("portfolio")}</h2>
          {media.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">{t("noPortfolio")}</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {media.map((m) => (
                <video
                  key={m.id}
                  controls
                  preload="metadata"
                  src={m.url}
                  className="bg-muted aspect-[9/16] w-full rounded-xl object-contain"
                />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="bg-card rounded-2xl border p-5 shadow-sm">
            <h2 className="mb-3 text-base font-bold">{t("reviews")}</h2>
            {creator.reviewsReceived.length === 0 ? (
              <p className="text-muted-foreground py-4 text-center text-sm">{t("noReviews")}</p>
            ) : (
              <ul className="divide-y text-sm">
                {creator.reviewsReceived.map((r) => (
                  <li key={r.id} className="py-2.5">
                    <p className="font-semibold">
                      <span className="text-cta">{"★".repeat(r.rating)}</span>{" "}
                      <span className="text-muted-foreground text-xs">
                        {r.brandProfile.companyName} · {formatDate(r.createdAt, locale)}
                      </span>
                    </p>
                    {r.comment ? <p className="mt-1">{r.comment}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {openBriefs.length > 0 ? (
            <div className="bg-card rounded-2xl border p-5 shadow-sm">
              <h2 className="mb-3 text-base font-bold">{t("inviteToBrief")}</h2>
              <ul className="divide-y text-sm">
                {openBriefs.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-2 py-2.5">
                    <span className="truncate font-semibold">{b.title}</span>
                    <InviteCreatorButton
                      briefId={b.id}
                      creatorProfileId={creator.id}
                      creatorName={creator.displayName}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
