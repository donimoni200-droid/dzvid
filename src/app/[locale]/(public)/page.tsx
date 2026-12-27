import { getTranslations } from "next-intl/server";
import Link from "next/link";
import {
  ArrowLeftRight,
  BadgeCheck,
  Clapperboard,
  Flame,
  MessageSquare,
  PackageOpen,
  Percent,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Video,
  Wallet,
} from "lucide-react";

import { db } from "@/server/db";
import { formatDZD } from "@/lib/formatting";

/**
 * Trybe-style landing: performance-based UGC for Algerian brands.
 * Live stats are aggregated from the database so demo data animates the page.
 */

const TICKER = [
  { name: "Isla Q.", sales: 1357 },
  { name: "Tyler R.", sales: 430 },
  { name: "Mia S.", sales: 778 },
  { name: "Caleb R.", sales: 256 },
  { name: "Sophie L.", sales: 487 },
  { name: "Noah R.", sales: 213 },
  { name: "Emma C.", sales: 242 },
  { name: "Liam F.", sales: 161 },
  { name: "Ava B.", sales: 237 },
  { name: "Owen J.", sales: 160 },
];

export default async function LandingPage() {
  const t = await getTranslations("landing");

  const [creatorCount, programCount, brandCount, salesAgg] = await Promise.all([
    db.creatorProfile.count({ where: { verificationStatus: "VERIFIED" } }),
    db.program.count({ where: { status: "OPEN" } }),
    db.brandProfile.count(),
    db.programSale.aggregate({ _sum: { saleAmount: true }, _count: { _all: true } }),
  ]);

  return (
    <div className="flex flex-col">
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="from-accent/70 via-accent/30 to-background relative overflow-hidden bg-gradient-to-b">
        <div className="pointer-events-none absolute inset-0 opacity-[0.35] [background:radial-gradient(ellipse_at_top,--alpha(var(--color-primary)/40%),transparent_60%)]" />
        <div className="relative mx-auto w-full max-w-6xl px-4 pb-20 pt-16 text-center sm:pt-24">
          <div className="bg-cta/15 text-cta mx-auto mb-6 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold">
            <Sparkles className="size-4" />
            {t("hero.badge")}
          </div>
          <h1 className="mx-auto max-w-3xl text-balance text-4xl font-extrabold leading-[1.15] tracking-tight sm:text-6xl">
            {t("hero.title")}
          </h1>
          <p className="text-muted-foreground mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed sm:text-lg">
            {t("hero.subtitle")}
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="bg-cta text-cta-foreground hover:bg-cta/90 inline-flex items-center gap-2 rounded-2xl px-8 py-3.5 text-base font-bold shadow-lg transition-transform active:scale-[0.98]"
            >
              <PlayCircle className="size-5" />
              {t("hero.ctaBrand")}
            </Link>
            <Link
              href="/programs"
              className="border-primary/30 text-foreground hover:bg-accent inline-flex items-center gap-2 rounded-2xl border-2 bg-background/60 px-8 py-3.5 text-base font-bold backdrop-blur transition-colors"
            >
              <Video className="text-primary size-5" />
              {t("hero.ctaCreator")}
            </Link>
          </div>
          <p className="text-muted-foreground mt-4 text-xs">
            {t("hero.freeNote")}
          </p>

          <dl className="mx-auto mt-14 grid max-w-3xl grid-cols-3 gap-4">
            {[
              { icon: Users, value: `${creatorCount}+`, label: t("hero.statCreators") },
              { icon: Video, value: `${programCount}`, label: t("hero.statPrograms") },
              { icon: TrendingUp, value: `${salesAgg._count._all}`, label: t("hero.statSales") },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-card/70 rounded-2xl border p-4 backdrop-blur"
              >
                <stat.icon className="text-primary mx-auto size-5" />
                <dt className="mt-2 text-2xl font-extrabold sm:text-3xl">{stat.value}</dt>
                <dd className="text-muted-foreground text-xs font-medium sm:text-sm">
                  {stat.label}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── Creator performance ticker (Trybe signature) ─────── */}
      <section className="border-y bg-[#0e1514] py-4 text-white dark:bg-[#0a100f]">
        <div className="mx-auto max-w-6xl overflow-hidden px-4">
          <p className="text-muted-foreground mb-3 text-center text-xs font-bold uppercase tracking-widest">
            {t("ticker.title")}
          </p>
          <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[...TICKER, ...TICKER].map((row, i) => (
              <div
                key={`${row.name}-${i}`}
                className="flex shrink-0 items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5"
              >
                <div className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-[#2dd4bf] to-[#0f766e] text-sm font-extrabold">
                  {row.name.slice(0, 1)}
                </div>
                <div>
                  <p className="text-sm font-bold">{row.name}</p>
                  <p className="text-muted-foreground text-xs">
                    {row.sales} {t("ticker.sales")} ·{" "}
                    {formatDZD(row.sales * 350)}
                  </p>
                </div>
                <TrendingUp className="text-cta size-4" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works (3 steps with mock UI cards) ─────────── */}
      <section className="mx-auto w-full max-w-6xl px-4 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold sm:text-4xl">{t("how.title")}</h2>
          <p className="text-muted-foreground mt-3">{t("how.subtitle")}</p>
        </div>

        <ol className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            {
              icon: Users,
              title: t("how.step1Title"),
              description: t("how.step1Description"),
              mock: (
                <div className="space-y-2 text-start">
                  <p className="text-xs font-bold opacity-70">{t("how.mock1Label")}</p>
                  <div className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-2">
                    <span className="text-sm font-bold">{t("how.mock1Brand")}</span>
                    <span className="bg-cta text-cta-foreground rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                      {t("how.mock1Joined")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2">
                    <span className="text-sm font-bold">{t("how.mock1Creator")}</span>
                    <span className="bg-cta text-cta-foreground rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                      {t("how.mock1Joined")}
                    </span>
                  </div>
                </div>
              ),
            },
            {
              icon: Clapperboard,
              title: t("how.step2Title"),
              description: t("how.step2Description"),
              mock: (
                <div className="space-y-2 text-start">
                  <p className="text-xs font-bold opacity-70">{t("how.mock2Label")}</p>
                  <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2">
                    <BadgeCheck className="size-4 text-emerald-400" />
                    <span className="text-sm font-bold">{t("how.mock2Approved")}</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2">
                    <span className="text-sm font-bold">{t("how.mock2Running")}</span>
                    <Flame className="text-cta size-4" />
                  </div>
                </div>
              ),
            },
            {
              icon: Wallet,
              title: t("how.step3Title"),
              description: t("how.step3Description"),
              mock: (
                <div className="space-y-2 text-start">
                  <p className="text-xs font-bold opacity-70">{t("how.mock3Label")}</p>
                  <div className="rounded-xl bg-white/10 px-3 py-2.5">
                    <p className="text-2xl font-extrabold text-[#2dd4bf]">
                      {formatDZD(18400)}
                    </p>
                    <p className="text-muted-foreground text-[11px]">{t("how.mock3Sub")}</p>
                  </div>
                </div>
              ),
            },
          ].map((step, i) => (
            <li key={step.title} className="bg-card rounded-3xl border p-6 shadow-sm">
              <div className="bg-gradient-to-br from-[#134e4a] to-[#0f766e] mb-4 rounded-2xl p-4 text-white">
                {step.mock}
              </div>
              <div className="flex items-center gap-2">
                <span className="bg-accent text-accent-foreground rounded-xl px-2.5 py-1 text-xs font-extrabold">
                  0{i + 1}
                </span>
                <h3 className="font-bold">{step.title}</h3>
              </div>
              <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* ── Two models: programs + fixed-fee orders ──────────── */}
      <section className="border-y bg-[#0e1514] py-20 text-white dark:bg-[#0a100f]">
        <div className="mx-auto w-full max-w-6xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-extrabold sm:text-4xl">{t("models.title")}</h2>
            <p className="text-muted-foreground mt-3">{t("models.subtitle")}</p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-7">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#2dd4bf]/15 px-3 py-1 text-xs font-bold text-[#2dd4bf]">
                <Percent className="size-3.5" />
                {t("models.programBadge")}
              </div>
              <h3 className="text-xl font-extrabold">{t("models.programTitle")}</h3>
              <ul className="mt-4 space-y-3 text-sm">
                {["modelsProgram1", "modelsProgram2", "modelsProgram3", "modelsProgram4"].map(
                  (key) => (
                    <li key={key} className="flex items-start gap-2.5">
                      <BadgeCheck className="mt-0.5 size-4 shrink-0 text-[#2dd4bf]" />
                      {t(`models.${key}`)}
                    </li>
                  ),
                )}
              </ul>
              <Link
                href="/programs"
                className="bg-cta text-cta-foreground mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold"
              >
                {t("models.programCta")}
                <ArrowLeftRight className="size-4 rtl:rotate-180" />
              </Link>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/5 p-7">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#f97316]/15 px-3 py-1 text-xs font-bold text-[#fb923c]">
                <ShieldCheck className="size-3.5" />
                {t("models.escrowBadge")}
              </div>
              <h3 className="text-xl font-extrabold">{t("models.escrowTitle")}</h3>
              <ul className="mt-4 space-y-3 text-sm">
                {["modelsEscrow1", "modelsEscrow2", "modelsEscrow3", "modelsEscrow4"].map(
                  (key) => (
                    <li key={key} className="flex items-start gap-2.5">
                      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#fb923c]" />
                      {t(`models.${key}`)}
                    </li>
                  ),
                )}
              </ul>
              <Link
                href="/creators"
                className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/20 px-6 py-2.5 text-sm font-bold hover:bg-white/10"
              >
                {t("models.escrowCta")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Safety strip ──────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: t("trust.escrowTitle"),
              description: t("trust.escrowBody"),
            },
            {
              icon: MessageSquare,
              title: t("trust.chatTitle"),
              description: t("trust.chatBody"),
            },
            {
              icon: PackageOpen,
              title: t("trust.samplesTitle"),
              description: t("trust.samplesBody"),
            },
          ].map((item) => (
            <div key={item.title} className="bg-card rounded-2xl border p-6 shadow-sm">
              <item.icon className="text-primary size-7" />
              <h3 className="mt-3 font-bold">{item.title}</h3>
              <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Final CTA ─────────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-20">
        <div className="from-primary via-primary to-[#134e4a] relative overflow-hidden rounded-3xl bg-gradient-to-br p-10 text-center text-white sm:p-14">
          <div className="pointer-events-none absolute inset-0 opacity-20 [background:radial-gradient(circle_at_30%_20%,white,transparent_55%)]" />
          <h2 className="relative text-balance text-3xl font-extrabold sm:text-4xl">
            {t("cta.title")}
          </h2>
          <p className="text-muted-foreground relative mx-auto mt-3 max-w-xl text-pretty">
            {t("cta.subtitle", { brands: brandCount })}
          </p>
          <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="bg-cta text-cta-foreground hover:bg-cta/90 rounded-2xl px-8 py-3.5 text-base font-bold shadow-xl"
            >
              {t("cta.brandBtn")}
            </Link>
            <Link
              href="/leaderboard"
              className="rounded-2xl border border-white/25 px-8 py-3.5 text-base font-bold hover:bg-white/10"
            >
              {t("cta.leaderboardBtn")}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
