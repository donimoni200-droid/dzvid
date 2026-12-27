import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/permissions";
import { ResolveDisputeDialog } from "@/components/admin/admin-actions";
import { StatusBadge } from "@/components/shared/status-badge";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("adminNav");
  return { title: t("disputes") };
}

export default async function AdminDisputesPage() {
  await requireAdmin();
  const t = await getTranslations("admin.disputes");
  const tStatus = await getTranslations("statuses");

  const disputes = await db.dispute.findMany({
    include: {
      order: {
        include: {
          brandProfile: { select: { companyName: true } },
          creatorProfile: { select: { displayName: true } },
        },
      },
      openedBy: { select: { email: true, role: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>

      <div className="bg-card overflow-hidden rounded-2xl border shadow-sm">
        {disputes.length === 0 ? (
          <p className="text-muted-foreground py-12 text-center text-sm">{t("empty")}</p>
        ) : (
          <ul className="divide-y">
            {disputes.map((d) => (
              <li key={d.id} className="space-y-2 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Link
                      href={`/admin/orders?focus=${d.orderId}`}
                      className="text-sm font-bold hover:underline"
                    >
                      {d.order.code} — {d.order.title}
                    </Link>
                    <p className="text-muted-foreground text-xs">
                      {d.order.brandProfile.companyName} ×{" "}
                      {d.order.creatorProfile.displayName} ·{" "}
                      {t("openedBy", { email: d.openedBy.email })} ·{" "}
                      {formatDate(d.createdAt, "ar", { withTime: true })}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={d.status} label={tStatus(`dispute.${d.status}`)} />
                    {d.status === "OPEN" ? <ResolveDisputeDialog disputeId={d.id} /> : null}
                  </div>
                </div>
                <p className="bg-muted/60 rounded-xl px-4 py-2.5 text-sm">{d.reason}</p>
                {d.resolutionNote ? (
                  <p className="text-accent-foreground bg-accent rounded-xl px-4 py-2.5 text-xs">
                    {d.resolutionNote}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
