import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/permissions";
import { StatusBadge } from "@/components/shared/status-badge";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("adminNav");
  return { title: t("briefs") };
}

export default async function AdminBriefsPage() {
  await requireAdmin();
  const t = await getTranslations("admin.briefs");

  const briefs = await db.brief.findMany({
    include: {
      brandProfile: { select: { companyName: true } },
      _count: { select: { applications: true, orders: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>

      <div className="bg-card overflow-x-auto rounded-2xl border shadow-sm">
        <table className="w-full min-w-[680px] text-sm">
          <thead>
            <tr className="border-b text-xs uppercase opacity-60">
              <th className="px-5 py-3 text-start">{t("brief")}</th>
              <th className="px-5 py-3 text-start">{t("brand")}</th>
              <th className="px-5 py-3 text-start">{t("stats")}</th>
              <th className="px-5 py-3 text-start">{t("created")}</th>
              <th className="px-5 py-3 text-start">{t("status")}</th>
            </tr>
          </thead>
          <tbody>
            {briefs.map((b) => (
              <tr key={b.id} className="border-b last:border-b-0">
                <td className="max-w-56 truncate px-5 py-3.5">
                  <Link href={`/creator/briefs/${b.id}`} className="font-semibold hover:underline">
                    {b.title}
                  </Link>
                </td>
                <td className="text-muted-foreground px-5 py-3.5 text-xs">
                  {b.brandProfile.companyName}
                </td>
                <td className="px-5 py-3.5 text-xs">
                  {b._count.applications} {t("apps")} · {b._count.orders} {t("orders")}
                </td>
                <td className="text-muted-foreground px-5 py-3.5 text-xs">
                  {formatDate(b.createdAt, "ar")}
                </td>
                <td className="px-5 py-3.5">
                  <StatusBadge status={b.status} label={t(`status.${b.status}`)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
