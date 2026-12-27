import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Video } from "lucide-react";

import { formatDZD } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireBrandProfile } from "@/server/permissions";
import { programAvailableBalance } from "@/server/programs/commission";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("brandPrograms");
  return { title: t("title") };
}

export default async function BrandProgramsPage() {
  const { brand } = await requireBrandProfile();
  const t = await getTranslations("brandPrograms");
  const tStatus = await getTranslations("statuses");

  const programs = await db.program.findMany({
    where: { brandProfileId: brand.id },
    include: { _count: { select: { members: true, sales: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{t("title")}</h1>
        <Link
          href="/brand/programs/new"
          className="bg-cta text-cta-foreground rounded-xl px-5 py-2.5 text-sm font-bold"
        >
          {t("create")}
        </Link>
      </div>

      {programs.length === 0 ? (
        <EmptyState
          icon={Video}
          title={t("empty")}
          description={t("emptyHint")}
          action={
            <Link
              href="/brand/programs/new"
              className="bg-cta text-cta-foreground rounded-xl px-5 py-2.5 text-sm font-bold"
            >
              {t("create")}
            </Link>
          }
        />
      ) : (
        <div className="bg-card overflow-hidden rounded-2xl border shadow-sm">
          <ul className="divide-y">
            {programs.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/brand/programs/${p.id}`}
                  className="hover:bg-accent/40 flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{p.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {p._count.members} {t("members")} · {p._count.sales} {t("sales")} ·{" "}
                      {p.commissionType === "FLAT_PER_SALE"
                        ? `${formatDZD(p.commissionValue)} / ${t("perSale")}`
                        : `${p.commissionValue}%`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-bold">
                      {formatDZD(programAvailableBalance(p))}
                      <span className="text-muted-foreground text-xs"> {t("available")}</span>
                    </span>
                    <StatusBadge status={p.status} label={tStatus(`program.${p.status}`)} />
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
