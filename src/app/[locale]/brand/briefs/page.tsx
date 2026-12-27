import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Briefcase } from "lucide-react";

import { formatDZD } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireBrandProfile } from "@/server/permissions";
import { EmptyState } from "@/components/shared/empty-state";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("brandBriefs");
  return { title: t("title") };
}

export default async function BrandBriefsPage() {
  const { brand } = await requireBrandProfile();
  const t = await getTranslations("brandBriefs");

  const briefs = await db.brief.findMany({
    where: { brandProfileId: brand.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      _count: { select: { applications: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{t("title")}</h1>
        <Link
          href="/brand/briefs/new"
          className="bg-cta text-cta-foreground rounded-xl px-5 py-2.5 text-sm font-bold"
        >
          {t("create")}
        </Link>
      </div>

      {briefs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={t("empty")}
          description={t("emptyHint")}
          action={
            <Link
              href="/brand/briefs/new"
              className="bg-cta text-cta-foreground rounded-xl px-5 py-2.5 text-sm font-bold"
            >
              {t("create")}
            </Link>
          }
        />
      ) : (
        <div className="bg-card overflow-hidden rounded-2xl border shadow-sm">
          <ul className="divide-y">
            {briefs.map((brief) => (
              <li key={brief.id}>
                <Link
                  href={`/brand/briefs/${brief.id}`}
                  className="hover:bg-accent/40 flex items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{brief.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {brief.productName} · {formatDZD(brief.budgetPerVideo)} / {t("perVideo")}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <Badge variant="secondary">
                      {t("applicantsCount", { count: brief._count.applications })}
                    </Badge>
                    <Badge variant="secondary">{t(`status.${brief.status}`)}</Badge>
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
