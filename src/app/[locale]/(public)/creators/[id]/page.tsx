import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Star } from "lucide-react";

import { formatDZD, formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { getMediaUrl } from "@/server/storage";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("creatorsDirectory");
  return { title: t("detailTitle") };
}

export default async function PublicCreatorProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const locale = await getLocale();
  const { id } = await params;
  const t = await getTranslations("creatorsDirectory");
  const tCommon = await getTranslations("common");

  const creator = await db.creatorProfile.findUnique({
    where: { id },
    include: {
      wilaya: { select: { nameFr: true, nameAr: true } },
      reviewsReceived: {
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { brandProfile: { select: { companyName: true } } },
      },
    },
  });
  if (!creator || creator.verificationStatus !== "VERIFIED") notFound();

  const portfolio = await db.portfolioItem.findMany({
    where: { creatorProfileId: creator.id },
    orderBy: { order: "asc" },
    take: 9,
  });
  const media = await Promise.all(
    portfolio.map(async (item) => ({
      id: item.id,
      title: item.title,
      url: await getMediaUrl(item.videoKey),
    })),
  );

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10">
      <div className="bg-card rounded-2xl border p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <Avatar className="size-20">
              <AvatarFallback className="bg-accent text-accent-foreground text-2xl font-bold">
                {creator.displayName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-2xl font-extrabold">{creator.displayName}</h1>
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
                {creator.contentTypes.map((ct) => (
                  <Badge key={ct} variant="secondary">
                    {tCommon(`contentTypes.${ct}`)}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
          <div className="text-end">
            <p className="text-primary text-2xl font-extrabold">
              {formatDZD(creator.basePrice)}
            </p>
            <p className="text-muted-foreground text-xs">{t("startingFrom")}</p>
            <Link
              href="/register"
              className="bg-cta text-cta-foreground mt-3 inline-block rounded-xl px-5 py-2.5 text-sm font-bold"
            >
              {t("workWithHer")}
            </Link>
          </div>
        </div>
        {creator.bio ? (
          <p className="text-muted-foreground mt-4 text-sm leading-relaxed">{creator.bio}</p>
        ) : null}
      </div>

      <section>
        <h2 className="mb-4 text-lg font-bold">{t("portfolio")}</h2>
        {media.length === 0 ? (
          <p className="text-muted-foreground py-8 text-center text-sm">{t("noPortfolio")}</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {media.map((m) => (
              <div key={m.id} className="bg-card overflow-hidden rounded-2xl border shadow-sm">
                <video
                  controls
                  preload="metadata"
                  src={m.url}
                  className="bg-muted aspect-[9/16] w-full object-contain"
                />
                {m.title ? (
                  <p className="truncate px-3 py-2 text-sm font-semibold">{m.title}</p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {creator.reviewsReceived.length > 0 ? (
        <section>
          <h2 className="mb-4 text-lg font-bold">{t("reviews")}</h2>
          <ul className="bg-card divide-y rounded-2xl border px-5 shadow-sm">
            {creator.reviewsReceived.map((r) => (
              <li key={r.id} className="py-3 text-sm">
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
        </section>
      ) : null}
    </div>
  );
}
