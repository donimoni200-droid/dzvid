import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/permissions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("adminNav");
  return { title: t("auditLog") };
}

export default async function AdminAuditPage() {
  await requireAdmin();
  const t = await getTranslations("admin.audit");

  const logs = await db.auditLog.findMany({
    include: { user: { select: { email: true } } },
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>

      <div className="bg-card overflow-x-auto rounded-2xl border shadow-sm">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b text-xs uppercase opacity-60">
              <th className="px-5 py-3 text-start">{t("date")}</th>
              <th className="px-5 py-3 text-start">{t("actor")}</th>
              <th className="px-5 py-3 text-start">{t("action")}</th>
              <th className="px-5 py-3 text-start">{t("entity")}</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-b last:border-b-0">
                <td className="text-muted-foreground px-5 py-3 text-xs" dir="ltr">
                  {formatDate(l.createdAt, "ar", { withTime: true })}
                </td>
                <td className="px-5 py-3.5 text-xs">{l.user?.email ?? "system"}</td>
                <td className="px-5 py-3.5 font-mono text-xs">{l.action}</td>
                <td className="text-muted-foreground px-5 py-3.5 text-xs">
                  {l.entityType}
                  {l.entityId ? ` · ${l.entityId.slice(0, 10)}…` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
