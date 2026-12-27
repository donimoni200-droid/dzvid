import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Clapperboard } from "lucide-react";

import { formatDZD } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireCreatorProfile } from "@/server/permissions";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("creatorOrders");
  return { title: t("title") };
}

export default async function CreatorOrdersPage() {
  const { creator } = await requireCreatorProfile();
  const t = await getTranslations("creatorOrders");
  const tStatus = await getTranslations("statuses");

  const orders = await db.order.findMany({
    where: { creatorProfileId: creator.id },
    include: { brandProfile: { select: { companyName: true } } },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>
      {orders.length === 0 ? (
        <EmptyState
          icon={Clapperboard}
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
            {orders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/creator/orders/${order.id}`}
                  className="hover:bg-accent/40 flex items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{order.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {order.brandProfile.companyName} · {order.code} ·{" "}
                      {tStatus(`order.${order.status}`)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-bold">
                      {formatDZD(order.creatorEarnings)}
                    </span>
                    <StatusBadge status={order.status} label={tStatus(`order.${order.status}`)} />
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
