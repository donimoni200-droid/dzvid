import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  Clapperboard,
  Coins,
  Briefcase,
  Video,
} from "lucide-react";

import { formatDZD } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireBrandProfile } from "@/server/permissions";
import { dailySeries } from "@/server/stats";
import { StatCard } from "@/components/dashboard/stat-card";
import { EarningsAreaChart } from "@/components/dashboard/charts";
import { StatusBadge } from "@/components/shared/status-badge";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("brandDashboard");
  return { title: t("title") };
}

export default async function BrandDashboardPage() {
  const { brand } = await requireBrandProfile();
  const t = await getTranslations("brandDashboard");
  const tStatus = await getTranslations("statuses");

  const [payments, openBriefs, activeOrders, programs] = await Promise.all([
    db.payment.findMany({
      where: { status: "PAID", order: { brandProfileId: brand.id } },
      select: { createdAt: true, amount: true },
      orderBy: { createdAt: "desc" },
      take: 400,
    }),
    db.brief.count({ where: { brandProfileId: brand.id, status: "OPEN" } }),
    db.order.findMany({
      where: {
        brandProfileId: brand.id,
        status: { in: ["FUNDED", "AWAITING_SHIPMENT", "IN_PROGRESS", "SUBMITTED", "REVISION_REQUESTED"] },
      },
      include: { creatorProfile: { select: { displayName: true } } },
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
    db.program.findMany({
      where: { brandProfileId: brand.id },
      select: { id: true, title: true, depositedTotal: true, commissionsPaidTotal: true, status: true },
    }),
  ]);

  const totalSpent = payments.reduce((acc, p) => acc + p.amount, 0);
  const series = dailySeries(payments, 30);
  const programFunds = programs.reduce((acc, p) => acc + p.depositedTotal, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">{t("hello", { name: brand.companyName })}</h1>
        <p className="text-muted-foreground text-sm">{t("subtitle")}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Coins} label={t("totalSpent")} value={formatDZD(totalSpent)} />
        <StatCard icon={Briefcase} label={t("openBriefs")} value={String(openBriefs)} />
        <StatCard icon={Clapperboard} label={t("activeOrders")} value={String(activeOrders.length)} />
        <StatCard
          icon={Video}
          label={t("programFunds")}
          value={formatDZD(programFunds)}
          sub={t("programsCount", { count: programs.length })}
        />
      </div>

      <div className="bg-card rounded-2xl border p-5 shadow-sm">
        <h2 className="mb-3 text-base font-bold">{t("spendChart")}</h2>
        <EarningsAreaChart data={series} valueLabel={t("chartValue")} />
      </div>

      <div className="bg-card rounded-2xl border p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold">{t("activeOrders")}</h2>
          <Link href="/brand/orders" className="text-primary text-sm font-semibold hover:underline">
            {t("viewAll")}
          </Link>
        </div>
        {activeOrders.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">{t("noOrders")}</p>
        ) : (
          <ul className="divide-y">
            {activeOrders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/brand/orders/${order.id}`}
                  className="hover:bg-accent/40 -mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{order.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {order.creatorProfile.displayName} · {order.code}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-bold">{formatDZD(order.total)}</span>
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
