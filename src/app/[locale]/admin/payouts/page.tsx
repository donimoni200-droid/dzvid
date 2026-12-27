import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { formatDZD, formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/permissions";
import { ProcessPayoutButtons } from "@/components/admin/admin-actions";
import { StatusBadge } from "@/components/shared/status-badge";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("adminNav");
  return { title: t("payouts") };
}

export default async function AdminPayoutsPage() {
  await requireAdmin();
  const t = await getTranslations("admin.payouts");
  const tStatus = await getTranslations("statuses");

  const payouts = await db.payoutRequest.findMany({
    include: {
      creatorProfile: { include: { user: { select: { email: true } } } },
    },
    orderBy: { requestedAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>

      <div className="bg-card overflow-x-auto rounded-2xl border shadow-sm">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b text-start text-xs uppercase opacity-60">
              <th className="px-5 py-3 text-start">{t("creator")}</th>
              <th className="px-5 py-3 text-start">{t("amount")}</th>
              <th className="px-5 py-3 text-start">{t("method")}</th>
              <th className="px-5 py-3 text-start">{t("requested")}</th>
              <th className="px-5 py-3 text-start">{t("status")}</th>
              <th className="px-5 py-3 text-start">{t("actions")}</th>
            </tr>
          </thead>
          <tbody>
            {payouts.map((p) => {
              const method = p.payoutMethodSnapshot as {
                type: string;
                fullName: string;
                ccpNumber?: string | null;
                ccpKey?: string | null;
                rip?: string | null;
              };
              return (
                <tr key={p.id} className="border-b last:border-b-0">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold">{p.creatorProfile.displayName}</p>
                    <p className="text-muted-foreground text-xs">
                      {p.creatorProfile.user.email}
                    </p>
                  </td>
                  <td className="px-5 py-3.5 font-bold">{formatDZD(p.amount)}</td>
                  <td className="px-5 py-3.5" dir="ltr">
                    <span className="font-mono text-xs">
                      {method.type === "CCP"
                        ? `CCP ${method.ccpNumber} ${method.ccpKey}`
                        : `RIP ${method.rip}`}
                    </span>
                    <p className="text-muted-foreground text-xs">{method.fullName}</p>
                  </td>
                  <td className="text-muted-foreground px-5 py-3.5 text-xs">
                    {formatDate(p.requestedAt, "ar", { withTime: true })}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={p.status} label={tStatus(`payout.${p.status}`)} />
                  </td>
                  <td className="px-5 py-3.5">
                    {p.status === "REQUESTED" || p.status === "PROCESSING" ? (
                      <ProcessPayoutButtons payoutId={p.id} />
                    ) : (
                      <span className="text-muted-foreground text-xs" dir="ltr">
                        {p.paymentReference}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
