import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Briefcase, MailPlus } from "lucide-react";

import { formatDZD, formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireCreatorProfile } from "@/server/permissions";
import { InvitationDecision } from "@/components/briefs/applicant-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("creatorApplications");
  return { title: t("title") };
}

export default async function CreatorApplicationsPage() {
  const { creator } = await requireCreatorProfile();
  const t = await getTranslations("creatorApplications");
  const tStatus = await getTranslations("statuses");

  const [applications, invitations] = await Promise.all([
    db.application.findMany({
      where: { creatorProfileId: creator.id },
      include: { brief: { select: { id: true, title: true, budgetPerVideo: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.invitation.findMany({
      where: { creatorProfileId: creator.id },
      include: {
        brief: {
          select: {
            id: true,
            title: true,
            budgetPerVideo: true,
            deadlineDays: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>

      <section className="bg-card rounded-2xl border p-6 shadow-sm">
        <h2 className="mb-4 text-base font-bold">{t("invitationsTitle")}</h2>
        {invitations.length === 0 ? (
          <p className="text-muted-foreground py-4 text-center text-sm">{t("noInvitations")}</p>
        ) : (
          <ul className="space-y-3">
            {invitations.map((inv) => (
              <li
                key={inv.id}
                className="bg-accent/40 flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="bg-accent text-accent-foreground flex size-10 shrink-0 items-center justify-center rounded-xl">
                    <MailPlus className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <Link
                      href={`/creator/briefs/${inv.brief.id}`}
                      className="font-semibold hover:underline"
                    >
                      {inv.brief.title}
                    </Link>
                    <p className="text-muted-foreground line-clamp-2 text-sm">{inv.message}</p>
                    <p className="text-muted-foreground mt-1 text-xs">
                      {formatDZD(inv.brief.budgetPerVideo)} ·{" "}
                      {t("deadlineDays", { days: inv.brief.deadlineDays })}
                    </p>
                  </div>
                </div>
                {inv.status === "PENDING" ? (
                  <InvitationDecision invitationId={inv.id} />
                ) : (
                  <StatusBadge status={inv.status} label={tStatus(`invitation.${inv.status}`)} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-card rounded-2xl border p-6 shadow-sm">
        <h2 className="mb-4 text-base font-bold">{t("applicationsTitle")}</h2>
        {applications.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title={t("noApplications")}
            description={t("noApplicationsHint")}
            action={
              <Link
                href="/creator/briefs"
                className="bg-cta text-cta-foreground rounded-xl px-5 py-2.5 text-sm font-bold"
              >
                {t("browse")}
              </Link>
            }
          />
        ) : (
          <ul className="divide-y">
            {applications.map((app) => (
              <li
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div className="min-w-0">
                  <Link
                    href={`/creator/briefs/${app.brief.id}`}
                    className="text-sm font-semibold hover:underline"
                  >
                    {app.brief.title}
                  </Link>
                  <p className="text-muted-foreground text-xs">
                    {formatDZD(app.proposedPrice)} · {formatDate(app.createdAt, "ar")}
                  </p>
                </div>
                <StatusBadge status={app.status} label={tStatus(`application.${app.status}`)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
