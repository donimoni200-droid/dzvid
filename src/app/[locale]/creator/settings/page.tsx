import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { db } from "@/server/db";
import { requireCreatorProfile } from "@/server/permissions";
import { CreatorOnboardingForm } from "@/components/auth/creator-onboarding-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("onboarding.creator");
  return { title: t("settingsTitle") };
}

export default async function CreatorSettingsPage() {
  const { creator } = await requireCreatorProfile();
  const t = await getTranslations("onboarding.creator");
  const locale = await getLocale();

  const wilayas = await db.wilaya.findMany({
    orderBy: { id: "asc" },
    select: { id: true, nameAr: true, nameFr: true },
  });
  const settings = await db.platformSetting.findUnique({ where: { id: "main" } });

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">{t("settingsTitle")}</h1>
        <p className="text-muted-foreground text-sm">{t("settingsSubtitle")}</p>
      </div>
      <CreatorOnboardingForm
        wilayas={wilayas.map((w) => ({
          id: w.id,
          name: locale === "ar" ? w.nameAr : w.nameFr,
        }))}
        minBasePrice={settings?.minBudgetPerVideo ?? 3000}
        initial={{
          displayName: creator.displayName,
          bio: creator.bio ?? "",
          wilayaId: creator.wilayaId,
          languages: creator.languages,
          niches: creator.niches,
          contentTypes: creator.contentTypes,
          basePrice: creator.basePrice,
          instagramUrl: creator.instagramUrl ?? "",
          tiktokUrl: creator.tiktokUrl ?? "",
          gender: creator.gender ?? undefined,
          birthYear: creator.birthYear ?? undefined,
        }}
      />
      <p className="text-muted-foreground text-center text-xs">
        {creator.verificationStatus === "VERIFIED"
          ? t("verified")
          : t("verificationPending")}
      </p>
    </div>
  );
}
