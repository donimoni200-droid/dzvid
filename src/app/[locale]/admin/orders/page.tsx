import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { formatDZD, formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/permissions";
import { StatusBadge } from "@/components/shared/status-badge";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("adminNav");
  return { title: t("orders") };
}

export default async function AdminOrdersPage() {
  await requireAdmin();
  const t = await getTranslations("admin.orders");
  const tStatus = await getTranslations("statuses");

  const orders = await db.order.findMany({
    include: {
      brandProfile: { select: { companyName: true } },
      creatorProfile: { select: { displayName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>

      <div className="bg-card overflow-x-auto rounded-2xl border shadow-sm">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b text-xs uppercase opacity-60">
              <th className="px-5 py-3 text-start">{t("code")}</th>
              <th className="px-5 py-3 text-start">{t("titleCol")}</th>
              <th className="px-5 py-3 text-start">{t("parties")}</th>
              <th className="px-5 py-3 text-start">{t("total")}</th>
              <th className="px-5 py-3 text-start">{t("created")}</th>
              <th className="px-5 py-3 text-start">{t("status")}</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-b last:border-b-0">
                <td className="px-5 py-3.5 font-mono text-xs" dir="ltr">
                  <Link href={`/admin/orders?focus=${o.id}`} className="hover:underline">
                    {o.code}
                  </Link>
                </td>
                <td className="max-w-40 truncate px-5 py-3.5 font-semibold">{o.title}</td>
                <td className="text-muted-foreground max-w-52 truncate px-5 py-3.5 text-xs">
                  {o.brandProfile.companyName} × {o.creatorProfile.displayName}
                </td>
                <td className="px-5 py-3.5 font-bold">{formatDZD(o.total)}</td>
                <td className="text-muted-foreground px-5 py-3.5 text-xs">
                  {formatDate(o.createdAt, "ar")}
                </td>
                <td className="px-5 py-3.5">
                  <StatusBadge status={o.status} label={tStatus(`order.${o.status}`)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
