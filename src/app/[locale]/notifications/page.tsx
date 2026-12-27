import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Bell } from "lucide-react";

import { formatDate } from "@/lib/formatting";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { MarkAllRead } from "@/components/notifications/mark-all-read";
import { EmptyState } from "@/components/shared/empty-state";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("notificationsPage");
  return { title: t("title") };
}

export default async function NotificationsPage() {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user?.id) redirect(`/${locale}/login`);
  const t = await getTranslations("notificationsPage");

  const notifications = await db.notification.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const unread = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{t("title")}</h1>
        {unread > 0 ? <MarkAllRead label={t("markAllRead")} /> : null}
      </div>

      {notifications.length === 0 ? (
        <EmptyState icon={Bell} title={t("empty")} description={t("emptyHint")} />
      ) : (
        <ul className="bg-card divide-y rounded-2xl border shadow-sm">
          {notifications.map((n) => {
            const inner = (
              <div
                className={`hover:bg-accent/40 flex items-start gap-3 px-5 py-4 ${
                  n.readAt ? "opacity-70" : ""
                }`}
              >
                <div
                  className={`mt-1.5 size-2.5 shrink-0 rounded-full ${
                    n.readAt ? "bg-border" : "bg-cta"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="text-muted-foreground text-sm">{n.body}</p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {formatDate(n.createdAt, locale, { withTime: true })}
                  </p>
                </div>
              </div>
            );
            return (
              <li key={n.id}>
                {n.link ? (
                  <Link href={n.link} className="block">
                    {inner}
                  </Link>
                ) : (
                  inner
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
