import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  ArrowRight,
  Briefcase,
  Clapperboard,
  Video,
  Wallet,
} from "lucide-react";

import { formatDZD } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireCreatorProfile } from "@/server/permissions";
import { dailySeries } from "@/server/stats";
import { StatCard } from "@/components/dashboard/stat-card";
import { EarningsAreaChart } from "@/components/dashboard/charts";
import { StatusBadge } from "@/components/shared/status-badge";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("creatorDashboard");
  return { title: t("title") };
}

export default async function CreatorDashboardPage() {
  const { creator } = await requireCreatorProfile();
  const t = await getTranslations("creatorDashboard");
  const tStatus = await getTranslations("statuses");

  const [credits, activeOrders, programCount, pendingPayouts] = await Promise.all([
    db.ledgerEntry.findMany({
      where: { account: "CREATOR_BALANCE", creatorProfileId: creator.id, amount: { gt: 0 } },
      select: { createdAt: true, amount: true },
      orderBy: { createdAt: "desc" },
      take: 400,
    }),
    db.order.findMany({
      where: {
        creatorProfileId: creator.id,
        status: { in: ["FUNDED", "AWAITING_SHIPMENT", "IN_PROGRESS", "SUBMITTED", "REVISION_REQUESTED"] },
      },
      include: { brandProfile: { select: { companyName: true } } },
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
    db.programMember.count({ where: { creatorProfileId: creator.id } }),
    db.payoutRequest.findMany({
      where: { creatorProfileId: creator.id, status: { in: ["REQUESTED", "PROCESSING"] } },
      select: { amount: true },
    }),
  ]);

  const balance = credits.reduce((acc, e) => acc + e.amount, 0);
  const series = dailySeries(credits, 30);
  const reserved = pendingPayouts.reduce((acc, p) => acc + p.amount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">{t("hello", { name: creator.displayName })}</h1>
        <p className="text-muted-foreground text-sm">{t("subtitle")}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Wallet}
          label={t("available")}
          value={formatDZD(balance - reserved)}
          sub={t("availableSub", { pending: formatDZD(reserved) })}
        />
        <StatCard
          icon={Clapperboard}
          label={t("activeOrders")}
          value={String(activeOrders.length)}
          sub={t("completedCount", { count: creator.completedOrders })}
        />
        <StatCard
          icon={Video}
          label={t("programsJoined")}
          value={String(programCount)}
        />
        <StatCard
          icon={Briefcase}
          label={t("rating")}
          value={creator.ratingCount > 0 ? creator.ratingAvg.toFixed(1) : "—"}
          sub={t("reviewsCount", { count: creator.ratingCount })}
        />
      </div>

      <div className="bg-card rounded-2xl border p-5 shadow-sm">
        <h2 className="mb-3 text-base font-bold">{t("earningsChart")}</h2>
        <EarningsAreaChart data={series} valueLabel={t("chartValue")} />
      </div>

      <div className="bg-card rounded-2xl border p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold">{t("activeOrders")}</h2>
          <Link
            href="/creator/orders"
            className="text-primary flex items-center gap-1 text-sm font-semibold hover:underline"
          >
            {t("viewAll")}
            <ArrowRight className="size-4 rtl:rotate-180" />
          </Link>
        </div>
        {activeOrders.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">{t("noOrders")}</p>
        ) : (
          <ul className="divide-y">
            {activeOrders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/creator/orders/${order.id}`}
                  className="hover:bg-accent/40 -mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{order.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {order.brandProfile.companyName} · {order.code}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-bold">{formatDZD(order.creatorEarnings)}</span>
                    <StatusBadge status={order.status} label={tStatus(`order.${order.status}`)} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
