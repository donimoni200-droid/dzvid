import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Video } from "lucide-react";

import { formatDZD } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireCreatorProfile } from "@/server/permissions";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("creatorPrograms");
  return { title: t("title") };
}

export default async function CreatorProgramsPage() {
  const { creator } = await requireCreatorProfile();
  const t = await getTranslations("creatorPrograms");
  const tStatus = await getTranslations("statuses");

  const memberships = await db.programMember.findMany({
    where: { creatorProfileId: creator.id },
    include: {
      program: {
        include: {
          brandProfile: { select: { companyName: true } },
          _count: { select: { members: true } },
        },
      },
    },
    orderBy: { joinedAt: "desc" },
  });

  const salesByProgram = await db.programSale.groupBy({
    by: ["programId"],
    where: { creatorProfileId: creator.id },
    _sum: { creatorNet: true },
  });
  const earned = new Map(salesByProgram.map((s) => [s.programId, s._sum.creatorNet ?? 0]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{t("title")}</h1>
        <Link
          href="/programs"
          className="text-primary text-sm font-semibold hover:underline"
        >
          {t("browse")}
        </Link>
      </div>

      {memberships.length === 0 ? (
        <EmptyState
          icon={Video}
          title={t("empty")}
          description={t("emptyHint")}
          action={
            <Link
              href="/programs"
              className="bg-cta text-cta-foreground rounded-xl px-5 py-2.5 text-sm font-bold"
            >
              {t("browse")}
            </Link>
          }
        />
      ) : (
        <div className="bg-card overflow-hidden rounded-2xl border shadow-sm">
          <ul className="divide-y">
            {memberships.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/creator/programs/${m.program.id}`}
                  className="hover:bg-accent/40 flex items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{m.program.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {m.program.brandProfile.companyName} ·{" "}
                      {t("code")}: <span dir="ltr" className="font-mono font-bold">{m.promoCode}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-cta text-sm font-extrabold">
                      {formatDZD(earned.get(m.programId) ?? 0)}
                    </span>
                    <StatusBadge status={m.program.status} label={tStatus(`program.${m.program.status}`)} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
