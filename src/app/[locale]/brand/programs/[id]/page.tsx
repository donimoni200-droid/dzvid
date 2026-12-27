import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { PackageOpen, Pause, Play, Users } from "lucide-react";

import { formatDZD, formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireBrandProfile } from "@/server/permissions";
import { programAvailableBalance } from "@/server/programs/commission";
import { getMediaUrl } from "@/server/storage";
import { StatusBadge } from "@/components/shared/status-badge";
import { ConfirmSaleForm } from "@/components/programs/confirm-sale-form";
import { ReviewProgramVideo } from "@/components/programs/review-program-video";
import { SampleStatusActions } from "@/components/programs/sample-actions";
import { TopupForm } from "@/components/programs/topup-form";
import { SetProgramStatus } from "@/components/programs/set-program-status";
import { StatCard } from "@/components/dashboard/stat-card";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("brandPrograms");
  return { title: t("manageTitle") };
}

export default async function ManageProgramPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { brand } = await requireBrandProfile();
  const locale = await getLocale();
  const { id } = await params;
  const t = await getTranslations("brandPrograms");
  const tStatus = await getTranslations("statuses");

  const program = await db.program.findUnique({
    where: { id },
    include: {
      products: true,
      members: {
        include: {
          creatorProfile: { select: { id: true, displayName: true, ratingAvg: true } },
        },
        orderBy: { joinedAt: "asc" },
      },
      sampleRequests: {
        include: {
          creatorProfile: { select: { displayName: true } },
          wilaya: { select: { nameFr: true, nameAr: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!program || program.brandProfileId !== brand.id) notFound();

  const videos = await db.programVideo.findMany({
    where: { programId: id },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { creatorProfile: { select: { displayName: true } } },
  });
  const sales = await db.programSale.findMany({
    where: { programId: id },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: {
      creatorProfile: { select: { displayName: true } },
      product: { select: { name: true } },
    },
  });
  const payments = await db.payment.findMany({
    where: { programId: id, status: "PAID" },
    orderBy: { paidAt: "desc" },
  });

  const videoMedia = await Promise.all(
    videos.map(async (v) => ({
      ...v,
      previewUrl: v.previewKey ? await getMediaUrl(v.previewKey) : null,
      thumbnailUrl: v.thumbnailKey ? await getMediaUrl(v.thumbnailKey) : null,
    })),
  );

  const available = programAvailableBalance(program);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold">{program.title}</h1>
            <StatusBadge status={program.status} label={tStatus(`program.${program.status}`)} />
          </div>
          <p className="text-muted-foreground text-sm">
            {program.commissionType === "FLAT_PER_SALE"
              ? `${formatDZD(program.commissionValue)} / ${t("perSale")}`
              : `${program.commissionValue}%`}{" "}
            · {t("platformFee", { percent: program.platformCommissionPercent })}
          </p>
        </div>
        <SetProgramStatus
          programId={program.id}
          status={program.status}
          labels={{ open: t("open"), paused: t("paused"), closed: t("closed") }}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Play} label={t("availableFunds")} value={formatDZD(available)} />
        <StatCard icon={Users} label={t("members")} value={String(program.members.length)} />
        <StatCard
          icon={PackageOpen}
          label={t("salesCount")}
          value={String(sales.length)}
          sub={formatDZD(program.commissionsPaidTotal)}
        />
        <StatCard
          icon={Pause}
          label={t("deposited")}
          value={formatDZD(program.depositedTotal)}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="bg-card rounded-2xl border p-5 shadow-sm">
            <h2 className="mb-4 text-base font-bold">{t("topupTitle")}</h2>
            <TopupForm programId={program.id} />
            {payments.length > 0 ? (
              <p className="text-muted-foreground mt-3 text-xs">
                {t("lastTopup")}:{" "}
                {formatDate(payments[0].paidAt ?? payments[0].createdAt, locale, {
                  withTime: true,
                })}{" "}
                · {formatDZD(payments[0].amount)}
              </p>
            ) : null}
          </div>

          <div className="bg-card rounded-2xl border p-5 shadow-sm">
            <h2 className="mb-4 text-base font-bold">{t("confirmSaleTitle")}</h2>
            <ConfirmSaleForm
              programId={program.id}
              commissionType={program.commissionType}
              commissionValue={program.commissionValue}
              products={program.products.map((p) => ({ id: p.id, name: p.name, price: p.price }))}
            />
          </div>

          <div className="bg-card rounded-2xl border p-5 shadow-sm">
            <h2 className="mb-4 text-base font-bold">
              {t("membersTitle")} ({program.members.length})
            </h2>
            <ul className="divide-y text-sm">
              {program.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="font-semibold">{m.creatorProfile.displayName}</span>
                  <span dir="ltr" className="rounded-lg bg-muted px-2 py-1 font-mono font-bold">
                    {m.promoCode}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-card rounded-2xl border p-5 shadow-sm">
            <h2 className="mb-4 text-base font-bold">
              {t("videosTitle")} ({videos.length})
            </h2>
            {videoMedia.length === 0 ? (
              <p className="text-muted-foreground py-4 text-center text-sm">{t("noVideos")}</p>
            ) : (
              <ul className="space-y-4">
                {videoMedia.map((v) => (
                  <li key={v.id} className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        {v.creatorProfile.displayName} · v{v.version}
                      </span>
                      <StatusBadge
                        status={v.status}
                        label={tStatus(`programVideo.${v.status}`)}
                      />
                    </div>
                    {v.processingStatus === "READY" && v.previewUrl ? (
                      <video
                        controls
                        preload="metadata"
                        poster={v.thumbnailUrl ?? undefined}
                        src={v.previewUrl}
                        className="bg-muted aspect-[9/16] max-h-80 w-full rounded-xl object-contain"
                      />
                    ) : (
                      <div className="bg-muted text-muted-foreground flex aspect-[9/16] max-h-80 items-center justify-center rounded-xl text-sm">
                        {tStatus(`processing.${v.processingStatus}`)}
                      </div>
                    )}
                    {v.status === "PENDING_REVIEW" ? (
                      <ReviewProgramVideo videoId={v.id} />
                    ) : v.feedback ? (
                      <p className="bg-accent/60 text-accent-foreground rounded-xl px-3 py-2 text-xs">
                        {v.feedback}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-card rounded-2xl border p-5 shadow-sm">
            <h2 className="mb-3 text-base font-bold">{t("salesHistory")}</h2>
            {sales.length === 0 ? (
              <p className="text-muted-foreground py-4 text-center text-sm">{t("noSales")}</p>
            ) : (
              <ul className="divide-y text-sm">
                {sales.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-semibold">
                        {s.creatorProfile.displayName} · {s.product?.name ?? t("sale")}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {formatDate(s.createdAt, locale, { withTime: true })} · ×{s.quantity} ·{" "}
                        <span dir="ltr" className="font-mono">{s.promoCode}</span>
                      </p>
                    </div>
                    <span className="font-bold">{formatDZD(s.commission)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-card rounded-2xl border p-5 shadow-sm">
            <h2 className="mb-3 text-base font-bold">{t("samplesTitle")}</h2>
            {program.sampleRequests.length === 0 ? (
              <p className="text-muted-foreground py-4 text-center text-sm">{t("noSamples")}</p>
            ) : (
              <ul className="space-y-3">
                {program.sampleRequests.map((s) => (
                  <li
                    key={s.id}
                    className="bg-muted/40 flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {s.creatorProfile.displayName} ·{" "}
                        <span className="text-muted-foreground">
                          {locale === "ar" ? s.wilaya.nameAr : s.wilaya.nameFr}
                        </span>
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {s.fullName} · {s.phone} · {s.addressNote}
                      </p>
                    </div>
                    {s.status === "REQUESTED" ? (
                      <SampleStatusActions sampleId={s.id} />
                    ) : (
                      <div className="flex items-center gap-2">
                        {s.trackingNumber ? (
                          <span className="text-muted-foreground text-xs" dir="ltr">
                            {s.trackingNumber}
                          </span>
                        ) : null}
                        <StatusBadge status={s.status} label={tStatus(`sample.${s.status}`)} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
