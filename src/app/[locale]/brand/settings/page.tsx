import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { db } from "@/server/db";
import { requireBrandProfile } from "@/server/permissions";
import { BrandOnboardingForm } from "@/components/auth/brand-onboarding-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("onboarding.brand");
  return { title: t("settingsTitle") };
}

export default async function BrandSettingsPage() {
  const { brand } = await requireBrandProfile();
  const t = await getTranslations("onboarding.brand");
  const locale = await getLocale();

  const wilayas = await db.wilaya.findMany({
    orderBy: { id: "asc" },
    select: { id: true, nameAr: true, nameFr: true },
  });

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">{t("settingsTitle")}</h1>
        <p className="text-muted-foreground text-sm">{t("settingsSubtitle")}</p>
      </div>
      <BrandOnboardingForm
        wilayas={wilayas.map((w) => ({
          id: w.id,
          name: locale === "ar" ? w.nameAr : w.nameFr,
        }))}
        initial={{
          companyName: brand.companyName,
          website: brand.website ?? "",
          facebookUrl: brand.facebookUrl ?? "",
          instagramUrl: brand.instagramUrl ?? "",
          wilayaId: brand.wilayaId,
          industry: brand.industry ?? undefined,
          description: brand.description ?? "",
        }}
      />
      <p className="text-muted-foreground text-center text-xs">
        {brand.verificationStatus === "VERIFIED"
          ? t("verified")
          : t("verificationPending")}
      </p>
    </div>
  );
}
