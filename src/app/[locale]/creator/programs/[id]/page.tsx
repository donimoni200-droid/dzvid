import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Copy, PackageOpen } from "lucide-react";

import { formatDZD, formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireCreatorProfile } from "@/server/permissions";
import { getMediaUrl } from "@/server/storage";
import { StatusBadge } from "@/components/shared/status-badge";
import { ProgramVideoSubmit } from "@/components/programs/program-video-submit";
import { RequestSampleButton } from "@/components/programs/sample-actions";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("creatorPrograms");
  return { title: t("detailTitle") };
}

export default async function CreatorProgramDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { creator } = await requireCreatorProfile();
  const locale = await getLocale();
  const { id } = await params;
  const t = await getTranslations("creatorPrograms");
  const tStatus = await getTranslations("statuses");

  const member = await db.programMember.findUnique({
    where: { programId_creatorProfileId: { programId: id, creatorProfileId: creator.id } },
  });
  if (!member) notFound();

  const program = await db.program.findUnique({
    where: { id },
    include: {
      brandProfile: { select: { companyName: true } },
      products: true,
      conversation: { select: { id: true } },
      sampleRequests: {
        where: { creatorProfileId: creator.id },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!program) notFound();

  const videos = await db.programVideo.findMany({
    where: { programId: id, creatorProfileId: creator.id },
    orderBy: { version: "desc" },
  });

  const sales = await db.programSale.findMany({
    where: { programId: id, creatorProfileId: creator.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { product: { select: { name: true } } },
  });

  const totalEarned = sales.reduce((acc, s) => acc + s.creatorNet, 0);
  const videoMedia = await Promise.all(
    videos.map(async (v) => ({
      ...v,
      previewUrl: v.previewKey ? await getMediaUrl(v.previewKey) : null,
      thumbnailUrl: v.thumbnailKey ? await getMediaUrl(v.thumbnailKey) : null,
    })),
  );

  const wilayas = await db.wilaya.findMany({
    orderBy: { id: "asc" },
    select: { id: true, nameAr: true, nameFr: true },
  });

  return (
    <div className="space-y-6">
      <div className="bg-card rounded-2xl border p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold">{program.title}</h1>
            <p className="text-muted-foreground text-sm">
              {program.brandProfile.companyName} ·{" "}
              {program.commissionType === "FLAT_PER_SALE"
                ? `${formatDZD(program.commissionValue)} / ${t("perSale")}`
                : `${program.commissionValue}% / ${t("perSale")}`}
            </p>
          </div>
          <div className="bg-accent text-accent-foreground rounded-2xl px-4 py-3 text-center">
            <p className="flex items-center gap-1.5 text-xs font-semibold">
              <Copy className="size-3.5" />
              {t("yourCode")}
            </p>
            <p dir="ltr" className="text-xl font-extrabold tracking-widest">
              {member.promoCode}
            </p>
          </div>
        </div>
        <p className="text-muted-foreground mt-4 whitespace-pre-line text-sm leading-relaxed">
          {program.guidelines}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          {program.status === "OPEN" ? (
            <div className="bg-card rounded-2xl border p-5 shadow-sm">
              <h2 className="mb-3 text-base font-bold">{t("submitVideo")}</h2>
              <ProgramVideoSubmit programId={program.id} nextVersion={videos[0] ? videos[0].version + 1 : 1} />
            </div>
          ) : null}

          <div className="bg-card rounded-2xl border p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold">{t("myVideos")}</h2>
              {program.offersSamples ? (
                <RequestSampleButton
                  programId={program.id}
                  wilayas={wilayas.map((w) => ({
                    id: w.id,
                    name: locale === "ar" ? w.nameAr : w.nameFr,
                  }))}
                />
              ) : null}
            </div>
            {videoMedia.length === 0 ? (
              <p className="text-muted-foreground py-4 text-center text-sm">{t("noVideos")}</p>
            ) : (
              <ul className="space-y-4">
                {videoMedia.map((v) => (
                  <li key={v.id} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">v{v.version}</span>
                      <StatusBadge status={v.status} label={tStatus(`programVideo.${v.status}`)} />
                    </div>
                    {v.processingStatus === "READY" && v.previewUrl ? (
                      <video
                        controls
                        preload="metadata"
                        poster={v.thumbnailUrl ?? undefined}
                        src={v.previewUrl}
                        className="bg-muted aspect-[9/16] max-h-96 w-full rounded-xl object-contain"
                      />
                    ) : (
                      <div className="bg-muted text-muted-foreground flex aspect-[9/16] max-h-96 items-center justify-center rounded-xl text-sm">
                        {tStatus(`processing.${v.processingStatus}`)}
                      </div>
                    )}
                    {v.feedback ? (
                      <p className="bg-accent/60 text-accent-foreground rounded-xl px-3 py-2 text-xs">
                        {v.feedback}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {program.sampleRequests.length > 0 ? (
            <div className="bg-card rounded-2xl border p-5 shadow-sm">
              <h2 className="mb-3 text-base font-bold">{t("samples")}</h2>
              <ul className="space-y-2 text-sm">
                {program.sampleRequests.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">
                      {formatDate(s.createdAt, locale)}
                      {s.trackingNumber ? ` · ${s.trackingNumber}` : ""}
                    </span>
                    <StatusBadge status={s.status} label={tStatus(`sample.${s.status}`)} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="space-y-4">
          <div className="bg-card rounded-2xl border p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold">{t("mySales")}</h2>
              <span className="text-cta font-extrabold">{formatDZD(totalEarned)}</span>
            </div>
            {sales.length === 0 ? (
              <p className="text-muted-foreground py-4 text-center text-sm">
                <PackageOpen className="mx-auto mb-2 size-8" />
                {t("noSales")}
              </p>
            ) : (
              <ul className="divide-y text-sm">
                {sales.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-semibold">{s.product?.name ?? t("sale")}</p>
                      <p className="text-muted-foreground text-xs">
                        {formatDate(s.createdAt, locale, { withTime: true })} · ×{s.quantity}
                      </p>
                    </div>
                    <span className="text-cta font-bold">+{formatDZD(s.creatorNet)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-card rounded-2xl border p-5 shadow-sm">
            <h2 className="mb-3 text-base font-bold">{t("products")}</h2>
            <ul className="divide-y text-sm">
              {program.products.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5">
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-muted-foreground">{formatDZD(p.price)}</span>
                </li>
              ))}
            </ul>
          </div>

          {program.conversation ? (
            <Link
              href={`/messages/${program.conversation.id}`}
              className="bg-card hover:border-primary/50 block rounded-2xl border p-5 text-sm font-semibold shadow-sm"
            >
              {t("programChat")}
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
