import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { formatDZD, formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/permissions";
import { programAvailableBalance } from "@/server/programs/commission";
import { StatusBadge } from "@/components/shared/status-badge";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("adminNav");
  return { title: t("programs") };
}

export default async function AdminProgramsPage() {
  await requireAdmin();
  const t = await getTranslations("admin.programs");
  const tStatus = await getTranslations("statuses");

  const programs = await db.program.findMany({
    include: {
      brandProfile: { select: { companyName: true } },
      _count: { select: { members: true, sales: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>

      <div className="bg-card overflow-x-auto rounded-2xl border shadow-sm">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b text-xs uppercase opacity-60">
              <th className="px-5 py-3 text-start">{t("program")}</th>
              <th className="px-5 py-3 text-start">{t("brand")}</th>
              <th className="px-5 py-3 text-start">{t("stats")}</th>
              <th className="px-5 py-3 text-start">{t("deposited")}</th>
              <th className="px-5 py-3 text-start">{t("available")}</th>
              <th className="px-5 py-3 text-start">{t("status")}</th>
            </tr>
          </thead>
          <tbody>
            {programs.map((p) => (
              <tr key={p.id} className="border-b last:border-b-0">
                <td className="max-w-52 px-5 py-3.5">
                  <Link
                    href={`/programs/${p.id}`}
                    className="truncate font-semibold hover:underline"
                  >
                    {p.title}
                  </Link>
                  <p className="text-muted-foreground text-xs">
                    {p.commissionType === "FLAT_PER_SALE"
                      ? `${formatDZD(p.commissionValue)} / ${t("sale")}`
                      : `${p.commissionValue}%`}{" "}
                    · {formatDate(p.createdAt, "ar")}
                  </p>
                </td>
                <td className="text-muted-foreground px-5 py-3.5 text-xs">
                  {p.brandProfile.companyName}
                </td>
                <td className="px-5 py-3.5">
                  <Badge variant="secondary">
                    {p._count.members} {t("members")}
                  </Badge>{" "}
                  <Badge variant="secondary">
                    {p._count.sales} {t("sales")}
                  </Badge>
                </td>
                <td className="px-5 py-3.5 font-bold">{formatDZD(p.depositedTotal)}</td>
                <td className="px-5 py-3.5 font-bold">
                  {formatDZD(programAvailableBalance(p))}
                </td>
                <td className="px-5 py-3.5">
                  <StatusBadge status={p.status} label={tStatus(`program.${p.status}`)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
