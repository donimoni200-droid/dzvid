import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Trophy } from "lucide-react";

import { db } from "@/server/db";
import { formatDZD } from "@/lib/formatting";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("leaderboard");
  return { title: t("title") };
}

/**
 * Trybe-style public leaderboard: top creators by confirmed program sales.
 */
export default async function LeaderboardPage() {
  const t = await getTranslations("leaderboard");

  const top = await db.programSale.groupBy({
    by: ["creatorProfileId"],
    _sum: { creatorNet: true, saleAmount: true },
    _count: { _all: true },
    orderBy: { _sum: { creatorNet: "desc" } },
    take: 20,
  });

  const profiles = await Promise.all(
    top.map(async (row) => {
      const profile = await db.creatorProfile.findUnique({
        where: { id: row.creatorProfileId },
        select: { id: true, displayName: true, wilaya: { select: { nameFr: true } } },
      });
      return { profile, row };
    }),
  );
  const ranked = profiles.filter((p) => p.profile);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-10">
      <div className="text-center">
        <div className="bg-accent text-accent-foreground mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl">
          <Trophy className="size-8" />
        </div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">{t("title")}</h1>
        <p className="text-muted-foreground mt-2">{t("subtitle")}</p>
      </div>

      {ranked.length === 0 ? (
        <p className="text-muted-foreground py-16 text-center text-sm">{t("empty")}</p>
      ) : (
        <ol className="bg-card overflow-hidden rounded-2xl border shadow-sm">
          {ranked.map(({ profile, row }, i) => (
            <li
              key={profile!.id}
              className={`flex items-center gap-4 border-b px-5 py-4 last:border-b-0 ${
                i < 3 ? "bg-accent/40" : ""
              }`}
            >
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold ${
                  i === 0
                    ? "bg-cta text-cta-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {i + 1}
              </span>
              <Avatar className="size-10">
                <AvatarFallback>
                  {profile!.displayName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{profile!.displayName}</p>
                <p className="text-muted-foreground text-xs">
                  {row._count._all} {t("salesCount")} · {profile!.wilaya.nameFr}
                </p>
              </div>
              <span className="text-cta font-extrabold">
                {formatDZD(row._sum.creatorNet ?? 0)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
