import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Banknote, Gavel, PiggyBank, Users } from "lucide-react";

import { formatDZD } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/permissions";
import { dailySeries } from "@/server/stats";
import { StatCard } from "@/components/dashboard/stat-card";
import { CategoryBarChart, EarningsAreaChart } from "@/components/dashboard/charts";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: t("overview") };
}

export default async function AdminOverviewPage() {
  await requireAdmin();
  const t = await getTranslations("admin");
  const tNav = await getTranslations("adminNav");
  const tStatus = await getTranslations("statuses");

  const [
    usersCount,
    creatorsCount,
    brandsCount,
    ordersByStatus,
    platformRevenue,
    escrowRows,
    pendingPayouts,
    openDisputes,
    pendingVerifications,
  ] = await Promise.all([
    db.user.count(),
    db.creatorProfile.count(),
    db.brandProfile.count(),
    db.order.groupBy({ by: ["status"], _count: { _all: true } }),
    db.ledgerEntry.aggregate({
      where: { account: "PLATFORM_REVENUE" },
      _sum: { amount: true },
    }),
    db.ledgerEntry.aggregate({
      where: { account: "ESCROW" },
      _sum: { amount: true },
    }),
    db.payoutRequest.count({ where: { status: "REQUESTED" } }),
    db.dispute.count({ where: { status: "OPEN" } }),
    Promise.all([
      db.creatorProfile.count({ where: { verificationStatus: "PENDING" } }),
      db.brandProfile.count({ where: { verificationStatus: "PENDING" } }),
    ]),
  ]);

  const revenueRows = await db.ledgerEntry.findMany({
    where: { account: "PLATFORM_REVENUE", amount: { gt: 0 } },
    select: { createdAt: true, amount: true },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  const gmvRows = await db.payment.findMany({
    where: { status: "PAID" },
    select: { createdAt: true, amount: true },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("overview")}</h1>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Users}
          label={t("usersLabel")}
          value={String(usersCount)}
          sub={`${creatorsCount} ${t("creators")} · ${brandsCount} ${t("brands")}`}
        />
        <StatCard
          icon={Banknote}
          label={t("platformRevenue")}
          value={formatDZD(platformRevenue._sum.amount ?? 0)}
        />
        <StatCard
          icon={PiggyBank}
          label={t("escrowHeld")}
          value={formatDZD(escrowRows._sum.amount ?? 0)}
        />
        <StatCard
          icon={Gavel}
          label={t("pendingWork")}
          value={`${pendingPayouts + openDisputes + pendingVerifications[0] + pendingVerifications[1]}`}
          sub={`${pendingPayouts} ${t("payoutsLabel")} · ${openDisputes} ${t("disputesLabel")} · ${pendingVerifications[0] + pendingVerifications[1]} ${t("verifications")}`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="bg-card rounded-2xl border p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold">{t("revenueChart")}</h2>
          <EarningsAreaChart data={dailySeries(revenueRows, 30)} valueLabel={t("dinar")} />
        </div>
        <div className="bg-card rounded-2xl border p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold">{t("gmvChart")}</h2>
          <EarningsAreaChart data={dailySeries(gmvRows, 30)} valueLabel={t("dinar")} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="bg-card rounded-2xl border p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold">{t("ordersByStatus")}</h2>
          <CategoryBarChart
            data={ordersByStatus.map((g) => ({
              name: tStatus(`order.${g.status}`),
              value: g._count._all,
            }))}
            valueLabel={t("ordersLabel")}
          />
        </div>
        <div className="bg-card rounded-2xl border p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold">{t("quickLinks")}</h2>
          <div className="grid grid-cols-2 gap-3 text-sm font-semibold">
            <Link href="/admin/users" className="bg-accent/60 rounded-xl px-4 py-3">
              {t("usersLabel")} ({usersCount})
            </Link>
            <Link href="/admin/payouts" className="bg-accent/60 rounded-xl px-4 py-3">
              {t("payoutsLabel")} ({pendingPayouts})
            </Link>
            <Link href="/admin/disputes" className="bg-accent/60 rounded-xl px-4 py-3">
              {t("disputesLabel")} ({openDisputes})
            </Link>
            <Link href="/admin/ledger" className="bg-accent/60 rounded-xl px-4 py-3">
              {tNav("ledger")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
