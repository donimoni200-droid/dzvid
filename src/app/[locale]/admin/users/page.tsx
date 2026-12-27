import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { formatDate } from "@/lib/formatting";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/permissions";
import { VerifyProfileButtons, UserStatusButton } from "@/components/admin/admin-actions";
import { StatusBadge } from "@/components/shared/status-badge";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("adminNav");
  return { title: t("users") };
}

export default async function AdminUsersPage() {
  await requireAdmin();
  const t = await getTranslations("admin.users");
  const tStatus = await getTranslations("statuses");

  const [creators, brands, users] = await Promise.all([
    db.creatorProfile.findMany({
      include: { user: { select: { id: true, email: true, status: true } }, wilaya: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.brandProfile.findMany({
      include: { user: { select: { id: true, email: true, status: true } }, wilaya: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.user.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  const userById = new Map(users.map((u) => [u.id, u]));

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>

      <section className="bg-card overflow-hidden rounded-2xl border shadow-sm">
        <h2 className="border-b px-5 py-4 font-bold">
          {t("creatorsTitle")} ({creators.length})
        </h2>
        <ul className="divide-y">
          {creators.map((c) => {
            const user = userById.get(c.user.id) ?? c.user;
            return (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {c.displayName}{" "}
                    <span className="text-muted-foreground font-normal">{user.email}</span>
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {c.wilaya.nameFr} · {user.email ? "" : ""}
                    {t("joined")} {formatDate(c.createdAt, "ar")} · ★ {c.ratingAvg.toFixed(1)} ·{" "}
                    {c.completedOrders}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    status={c.verificationStatus}
                    label={tStatus(`verification.${c.verificationStatus}`)}
                  />
                  {c.verificationStatus === "PENDING" ? (
                    <VerifyProfileButtons profileId={c.id} />
                  ) : null}
                  <UserStatusButton userId={user.id} suspended={user.status === "SUSPENDED"} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="bg-card overflow-hidden rounded-2xl border shadow-sm">
        <h2 className="border-b px-5 py-4 font-bold">
          {t("brandsTitle")} ({brands.length})
        </h2>
        <ul className="divide-y">
          {brands.map((b) => {
            const user = userById.get(b.user.id) ?? b.user;
            return (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {b.companyName}{" "}
                    <span className="text-muted-foreground font-normal">{user.email}</span>
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {b.wilaya.nameFr} · {t("joined")} {formatDate(b.createdAt, "ar")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    status={b.verificationStatus}
                    label={tStatus(`verification.${b.verificationStatus}`)}
                  />
                  {b.verificationStatus === "PENDING" ? (
                    <VerifyProfileButtons profileId={b.id} />
                  ) : null}
                  <UserStatusButton userId={user.id} suspended={user.status === "SUSPENDED"} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
