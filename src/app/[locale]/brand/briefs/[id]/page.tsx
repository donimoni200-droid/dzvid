import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Users } from "lucide-react";

import { formatDZD } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireBrandProfile } from "@/server/permissions";
import { ApplicationDecision } from "@/components/briefs/applicant-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("brandBriefs");
  return { title: t("detailTitle") };
}

export default async function BrandBriefDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { brand } = await requireBrandProfile();
  const { id } = await params;
  const t = await getTranslations("brandBriefs");
  const tStatus = await getTranslations("statuses");

  const brief = await db.brief.findUnique({
    where: { id },
    include: {
      applications: {
        include: {
          creatorProfile: {
            include: { wilaya: { select: { nameFr: true, nameAr: true } } },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!brief || brief.brandProfileId !== brand.id) notFound();

  return (
    <div className="space-y-6">
      <div className="bg-card rounded-2xl border p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold">{brief.title}</h1>
              <Badge variant="secondary">{t(`status.${brief.status}`)}</Badge>
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              {brief.productName} · {brief.videoCount} × {brief.durationSeconds}s ·{" "}
              {t("deadlineDays", { days: brief.deadlineDays })}
            </p>
          </div>
          <span className="text-primary text-2xl font-extrabold">
            {formatDZD(brief.budgetPerVideo)}
          </span>
        </div>
      </div>

      <div className="bg-card rounded-2xl border p-6 shadow-sm">
        <h2 className="mb-4 text-base font-bold">
          {t("applicants")} ({brief.applications.length})
        </h2>
        {brief.applications.length === 0 ? (
          <EmptyState
            icon={Users}
            title={t("noApplicants")}
            description={t("noApplicantsHint")}
          />
        ) : (
          <ul className="space-y-3">
            {brief.applications.map((app) => (
              <li
                key={app.id}
                className="bg-muted/40 flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="size-11">
                    <AvatarFallback>
                      {app.creatorProfile.displayName.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <Link
                      href={`/brand/creators/${app.creatorProfile.id}`}
                      className="truncate font-semibold hover:underline"
                    >
                      {app.creatorProfile.displayName}
                    </Link>
                    <p className="text-muted-foreground text-xs">
                      {app.creatorProfile.wilaya.nameFr} · ★{" "}
                      {app.creatorProfile.ratingAvg.toFixed(1)} (
                      {app.creatorProfile.ratingCount}) ·{" "}
                      {app.creatorProfile.completedOrders}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">
                      {formatDZD(app.proposedPrice)}
                    </span>
                    <StatusBadge
                      status={app.status}
                      label={tStatus(`application.${app.status}`)}
                    />
                  </div>
                  {app.status === "PENDING" ? (
                    <ApplicationDecision applicationId={app.id} />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
