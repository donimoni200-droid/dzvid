import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { BadgeCheck, Package2, Percent, Users } from "lucide-react";

import { db } from "@/server/db";
import { auth } from "@/server/auth";
import { formatDZD } from "@/lib/formatting";
import { JoinProgramButton } from "@/components/programs/join-program-button";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("programs");
  return { title: t("detailTitle") };
}

export default async function ProgramDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getTranslations("programs");
  const tCommon = await getTranslations("common");
  const locale = await getLocale();
  const session = await auth();

  const program = await db.program.findUnique({
    where: { id },
    include: {
      brandProfile: {
        select: { companyName: true, description: true, industry: true },
      },
      products: true,
      members: {
        take: 5,
        orderBy: { joinedAt: "asc" },
        select: { promoCode: true },
      },
      _count: { select: { members: true, videos: true } },
    },
  });
  if (!program || program.status !== "OPEN") notFound();

  const member =
    session?.user?.role === "CREATOR"
      ? await db.programMember.findFirst({
          where: {
            programId: program.id,
            creatorProfile: { userId: session.user.id },
          },
        })
      : null;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-4 py-10">
      <div className="bg-card space-y-4 rounded-2xl border p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">{program.title}</h1>
            <p className="text-muted-foreground text-sm">
              {program.brandProfile.companyName}
              {program.niche ? ` · ${tCommon(`niches.${program.niche}`)}` : ""}
            </p>
          </div>
          {member ? (
            <div className="bg-accent text-accent-foreground rounded-2xl px-4 py-3 text-center">
              <p className="text-xs font-semibold">{t("yourCode")}</p>
              <p dir="ltr" className="text-xl font-extrabold tracking-widest">
                {member.promoCode}
              </p>
            </div>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="bg-muted/50 flex items-center gap-3 rounded-xl p-4">
            {program.commissionType === "FLAT_PER_SALE" ? (
              <BadgeCheck className="text-primary size-8 shrink-0" />
            ) : (
              <Percent className="text-primary size-8 shrink-0" />
            )}
            <div>
              <p className="text-xs text-muted-foreground">{t("commissionPerSale")}</p>
              <p className="font-extrabold">
                {program.commissionType === "FLAT_PER_SALE"
                  ? formatDZD(program.commissionValue)
                  : `${program.commissionValue}%`}
              </p>
            </div>
          </div>
          <div className="bg-muted/50 flex items-center gap-3 rounded-xl p-4">
            <Users className="text-primary size-8 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">{t("membersLabel")}</p>
              <p className="font-extrabold">{program._count.members}</p>
            </div>
          </div>
          <div className="bg-muted/50 flex items-center gap-3 rounded-xl p-4">
            <Package2 className="text-primary size-8 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">{t("productsLabel")}</p>
              <p className="font-extrabold">{program.products.length}</p>
            </div>
          </div>
        </div>

        <p className="text-muted-foreground whitespace-pre-line text-sm leading-relaxed">
          {program.description}
        </p>
      </div>

      <section className="bg-card rounded-2xl border p-6 shadow-sm">
        <h2 className="mb-3 font-bold">{t("productsTitle")}</h2>
        <ul className="divide-y">
          {program.products.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-semibold">{p.name}</p>
                {p.description ? (
                  <p className="text-muted-foreground text-xs">{p.description}</p>
                ) : null}
              </div>
              <span className="font-bold">{formatDZD(p.price)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-card rounded-2xl border p-6 shadow-sm">
        <h2 className="mb-3 font-bold">{t("guidelinesTitle")}</h2>
        <p className="text-muted-foreground whitespace-pre-line text-sm leading-relaxed">
          {program.guidelines}
        </p>
      </section>

      <div className="flex flex-col items-center gap-3">
        {session?.user?.role === "CREATOR" ? (
          member ? (
            <Link
              href={`/creator/programs/${program.id}`}
              className="bg-primary text-primary-foreground rounded-xl px-8 py-3 text-sm font-bold"
            >
              {t("openMyProgram")}
            </Link>
          ) : (
            <JoinProgramButton programId={program.id} />
          )
        ) : session?.user ? (
          <Badge variant="secondary">{t("brandsCannotJoin")}</Badge>
        ) : (
          <Link
            href="/register"
            className="bg-cta text-cta-foreground rounded-xl px-8 py-3 text-sm font-bold"
          >
            {t("joinToEarn")}
          </Link>
        )}
        {program.offersSamples ? (
          <p className="text-muted-foreground text-xs">{t("offersSamples")}</p>
        ) : null}
      </div>
    </div>
  );
}
