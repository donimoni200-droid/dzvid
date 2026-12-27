"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Bell } from "lucide-react";

import { Link } from "@/i18n/navigation";

/** Unread badge for the header — polls /api/notifications/count every 30s. */
export function NotificationBell({ href }: { href: string }) {
  const t = useTranslations("nav");
  const { data } = useQuery({
    queryKey: ["notifications", "count"],
    queryFn: async () => {
      const res = await fetch("/api/notifications/count");
      if (!res.ok) throw new Error("failed");
      return (await res.json()) as { count: number };
    },
    refetchInterval: 30_000,
    initialData: { count: 0 },
  });

  return (
    <Link
      href={href}
      aria-label={t("notifications")}
      className="hover:bg-accent relative flex size-10 items-center justify-center rounded-full transition-colors"
    >
      <Bell className="size-5" />
      {data.count > 0 ? (
        <span className="bg-cta text-cta-foreground absolute -top-0.5 -end-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold">
          {data.count > 99 ? "99+" : data.count}
        </span>
      ) : null}
    </Link>
  );
}
