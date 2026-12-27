import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Scale } from "lucide-react";

import { formatDZD, formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/permissions";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("adminNav");
  return { title: t("ledger") };
}

/**
 * Double-entry ledger viewer. The headline invariant is verified live:
 * ALL entries must sum to 0 — a red banner appears if they ever don't.
 */
export default async function AdminLedgerPage() {
  await requireAdmin();
  const t = await getTranslations("admin.ledger");

  const [entries, byAccount] = await Promise.all([
    db.ledgerEntry.findMany({
      orderBy: { createdAt: "desc" },
      take: 150,
      include: {
        creatorProfile: { select: { displayName: true } },
        order: { select: { code: true } },
        program: { select: { title: true } },
      },
    }),
    db.ledgerEntry.groupBy({
      by: ["account"],
      _sum: { amount: true },
      _count: { _all: true },
    }),
  ]);

  const total = byAccount.reduce((acc, g) => acc + (g._sum.amount ?? 0), 0);
  const balanced = total === 0;
  const accounts = new Map(byAccount.map((g) => [g.account, g]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{t("title")}</h1>
        <a
          href="/api/admin/ledger.csv"
          className="bg-primary text-primary-foreground rounded-xl px-4 py-2 text-sm font-bold"
        >
          {t("exportCsv")}
        </a>
      </div>

      <div
        className={`flex items-center gap-3 rounded-2xl border px-5 py-4 text-sm font-bold ${
          balanced
            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
            : "border-destructive bg-destructive/10 text-destructive"
        }`}
      >
        <Scale className="size-5" />
        {balanced
          ? t("balanced", { total: formatDZD(total) })
          : t("unbalanced", { total: formatDZD(total) })}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          "BRAND_PAYMENTS",
          "ESCROW",
          "CREATOR_BALANCE",
          "PLATFORM_REVENUE",
          "PAYOUTS",
          "REFUNDS",
        ].map((account) => {
          const agg = accounts.get(account as never);
          return (
            <div key={account} className="bg-card rounded-2xl border p-4 shadow-sm">
              <p className="text-muted-foreground text-xs font-semibold">
                {t(`accounts.${account}`)}
              </p>
              <p className="mt-1 font-extrabold">
                {formatDZD(agg?._sum.amount ?? 0)}
              </p>
              <p className="text-muted-foreground text-[11px]">
                {agg?._count._all ?? 0} {t("entries")}
              </p>
            </div>
          );
        })}
      </div>

      <div className="bg-card overflow-x-auto rounded-2xl border shadow-sm">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b text-xs uppercase opacity-60">
              <th className="px-5 py-3 text-start">{t("date")}</th>
              <th className="px-5 py-3 text-start">{t("account")}</th>
              <th className="px-5 py-3 text-start">{t("amount")}</th>
              <th className="px-5 py-3 text-start">{t("description")}</th>
              <th className="px-5 py-3 text-start">{t("context")}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-b last:border-b-0">
                <td className="text-muted-foreground px-5 py-3 text-xs" dir="ltr">
                  {formatDate(e.createdAt, "ar", { withTime: true })}
                </td>
                <td className="px-5 py-3.5">
                  <Badge variant="secondary">{t(`accounts.${e.account}`)}</Badge>
                </td>
                <td
                  className={`px-5 py-3.5 font-mono font-bold ${
                    e.amount > 0 ? "text-emerald-600" : "text-red-600"
                  }`}
                  dir="ltr"
                >
                  {e.amount > 0 ? "+" : ""}
                  {formatDZD(e.amount)}
                </td>
                <td className="text-muted-foreground max-w-72 truncate px-5 py-3.5 text-xs">
                  {e.description}
                </td>
                <td className="px-5 py-3.5 text-xs">
                  {e.order ? (
                    <span className="font-mono">{e.order.code}</span>
                  ) : e.program ? (
                    <span className="truncate">{e.program.title}</span>
                  ) : e.creatorProfile ? (
                    e.creatorProfile.displayName
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
