import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Video } from "lucide-react";

import { db } from "@/server/db";
import { formatDZD } from "@/lib/formatting";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { NicheIcon } from "@/components/shared/niche-icon";
import { EmptyState } from "@/components/shared/empty-state";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("programs");
  return { title: t("browseTitle") };
}

export default async function ProgramsBrowsePage({
  searchParams,
}: {
  searchParams: Promise<{ niche?: string }>;
}) {
  const t = await getTranslations("programs");
  const tCommon = await getTranslations("common");
  const { niche } = await searchParams;

  const programs = await db.program.findMany({
    where: {
      status: "OPEN",
      ...(niche ? { niche: niche as never } : {}),
    },
    include: {
      brandProfile: { select: { companyName: true, logoKey: true } },
      _count: { select: { members: true } },
      products: { take: 1, orderBy: { price: "asc" } },
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm font-medium ${
      active ? "border-primary bg-accent text-accent-foreground" : "border-border text-muted-foreground"
    }`;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-10">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{t("browseTitle")}</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl sm:mx-auto">{t("browseSubtitle")}</p>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/programs" className={chip(!niche)}>
          {t("allNiches")}
        </Link>
        {["BEAUTY", "FASHION", "TECH", "FOOD", "HEALTH", "SPORT", "KIDS", "CARS", "EDUCATION", "APPS"].map((n) => (
          <Link key={n} href={`/programs?niche=${n}`} className={chip(niche === n)}>
            {tCommon(`niches.${n}`)}
          </Link>
        ))}
      </div>

      {programs.length === 0 ? (
        <EmptyState
          icon={Video}
          title={t("empty")}
          description={t("emptyHint")}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {programs.map((program) => (
            <Link
              key={program.id}
              href={`/programs/${program.id}`}
              className="bg-card hover:border-primary/50 group rounded-2xl border p-5 shadow-sm transition-colors"
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold">{program.title}</p>
                  <p className="text-muted-foreground text-xs">{program.brandProfile.companyName}</p>
                </div>
                {program.niche ? (
                  <NicheIcon niche={program.niche} className="text-primary mt-1 size-6 shrink-0" />
                ) : null}
              </div>
              <p className="text-muted-foreground line-clamp-2 text-sm">{program.description}</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <Badge variant="secondary">
                  {program._count.members} {t("membersCount")}
                </Badge>
                <div className="text-end">
                  {program.commissionType === "FLAT_PER_SALE" ? (
                    <>
                      <span className="text-cta font-extrabold">
                        {formatDZD(program.commissionValue)}
                      </span>
                      <span className="text-muted-foreground text-xs"> / {t("perSale")}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-cta font-extrabold">{program.commissionValue}%</span>
                      <span className="text-muted-foreground text-xs"> / {t("perSaleAmount")}</span>
                    </>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
