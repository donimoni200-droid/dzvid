import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Banknote, Clock, Landmark } from "lucide-react";

import { formatDZD, formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireCreatorProfile } from "@/server/permissions";
import { StatCard } from "@/components/dashboard/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { WalletClient } from "@/components/wallet/wallet-client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("wallet");
  return { title: t("title") };
}

export default async function WalletPage() {
  const { creator } = await requireCreatorProfile();
  const t = await getTranslations("wallet");
  const tStatus = await getTranslations("statuses");
  const locale = "ar";

  const [entries, payouts, methods] = await Promise.all([
    db.ledgerEntry.findMany({
      where: { account: "CREATOR_BALANCE", creatorProfileId: creator.id },
      select: { amount: true },
    }),
    db.payoutRequest.findMany({
      where: { creatorProfileId: creator.id },
      orderBy: { requestedAt: "desc" },
      take: 20,
    }),
    db.payoutMethod.findMany({
      where: { creatorProfileId: creator.id },
      orderBy: { isDefault: "desc" },
    }),
  ]);

  const credited = entries.filter((e) => e.amount > 0).reduce((a, e) => a + e.amount, 0);
  const debited = entries.filter((e) => e.amount < 0).reduce((a, e) => a + e.amount, 0);
  const balance = credited + debited;
  const reserved = payouts
    .filter((p) => p.status === "REQUESTED" || p.status === "PROCESSING")
    .reduce((a, p) => a + p.amount, 0);
  const available = balance - reserved;

  const settings = await db.platformSetting.findUnique({ where: { id: "main" } });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Banknote} label={t("available")} value={formatDZD(available)} />
        <StatCard icon={Clock} label={t("reserved")} value={formatDZD(reserved)} />
        <StatCard icon={Landmark} label={t("totalEarned")} value={formatDZD(credited)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <WalletClient
          available={available}
          minPayout={settings?.minPayout ?? 2000}
          methods={methods.map((m) => ({
            id: m.id,
            type: m.type,
            fullName: m.fullName,
            ccpNumber: m.ccpNumber,
            ccpKey: m.ccpKey,
            rip: m.rip,
            isDefault: m.isDefault,
          }))}
        />

        <div className="bg-card rounded-2xl border p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold">{t("history")}</h2>
          {payouts.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">{t("noPayouts")}</p>
          ) : (
            <ul className="divide-y text-sm">
              {payouts.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-bold">{formatDZD(p.amount)}</p>
                    <p className="text-muted-foreground text-xs">
                      {formatDate(p.requestedAt, locale, { withTime: true })}
                      {p.paymentReference ? ` · ${p.paymentReference}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={p.status} label={tStatus(`payout.${p.status}`)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
