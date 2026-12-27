import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Users } from "lucide-react";

import { formatDZD } from "@/lib/formatting";
import { db } from "@/server/db";
import { EmptyState } from "@/components/shared/empty-state";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { NicheIcon } from "@/components/shared/niche-icon";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("creatorsDirectory");
  return { title: t("title") };
}

export default async function PublicCreatorsPage({
  searchParams,
}: {
  searchParams: Promise<{ niche?: string; q?: string }>;
}) {
  const t = await getTranslations("creatorsDirectory");
  const tCommon = await getTranslations("common");
  const { niche, q } = await searchParams;

  const creators = await db.creatorProfile.findMany({
    where: {
      verificationStatus: "VERIFIED",
      ...(niche ? { niches: { has: niche as never } } : {}),
      ...(q ? { displayName: { contains: q, mode: "insensitive" as const } } : {}),
    },
    include: { wilaya: { select: { nameFr: true, nameAr: true } } },
    orderBy: [{ ratingAvg: "desc" }, { completedOrders: "desc" }],
    take: 30,
  });

  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm font-medium ${
      active ? "border-primary bg-accent text-accent-foreground" : "border-border text-muted-foreground"
    }`;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{t("title")}</h1>
        <p className="text-muted-foreground mt-2">{t("subtitle")}</p>
      </div>

      <form className="mx-auto flex max-w-xl gap-2" action="/creators">
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder={t("search")}
          className="border-input bg-background h-11 flex-1 rounded-xl border px-4 text-sm"
        />
        <button
          type="submit"
          className="bg-primary text-primary-foreground rounded-xl px-5 text-sm font-semibold"
        >
          {t("searchBtn")}
        </button>
      </form>

      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/creators" className={chip(!niche)}>
          {t("allNiches")}
        </Link>
        {["BEAUTY", "FASHION", "TECH", "FOOD", "HEALTH", "SPORT", "KIDS", "CARS", "EDUCATION", "APPS"].map((n) => (
          <Link key={n} href={`/creators?niche=${n}`} className={chip(niche === n)}>
            {tCommon(`niches.${n}`)}
          </Link>
        ))}
      </div>

      {creators.length === 0 ? (
        <EmptyState icon={Users} title={t("empty")} description={t("emptyHint")} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((c) => (
            <Link
              key={c.id}
              href={`/creators/${c.id}`}
              className="bg-card hover:border-primary/50 flex items-start gap-4 rounded-2xl border p-5 shadow-sm transition-colors"
            >
              <Avatar className="size-14 shrink-0">
                <AvatarFallback className="bg-accent text-accent-foreground text-lg font-bold">
                  {c.displayName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-bold">{c.displayName}</p>
                  <NicheIcon niche={c.niches[0] ?? "OTHER"} className="text-primary size-5 shrink-0" />
                </div>
                <p className="text-muted-foreground text-xs">
                  {c.wilaya.nameFr} · ★ {c.ratingAvg.toFixed(1)} ({c.ratingCount}) ·{" "}
                  {c.completedOrders} {t("ordersDone")}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {c.languages.slice(0, 2).map((l) => (
                    <Badge key={l} variant="secondary">
                      {tCommon(`creatorLanguages.${l}`)}
                    </Badge>
                  ))}
                  <span className="text-primary ms-auto font-extrabold">
                    {formatDZD(c.basePrice)}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
