import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { BrandOnboardingForm } from "@/components/auth/brand-onboarding-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("onboarding.brand");
  return { title: t("title") };
}

export default async function BrandOnboardingPage() {
  const t = await getTranslations("onboarding.brand");
  const locale = await getLocale();
  const session = await auth();
  if (!session?.user?.id) redirect(`/${locale}/login`);
  if (session.user.role !== "BRAND") redirect(`/${locale}`);

  const existing = await db.brandProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (existing) redirect(`/${locale}/brand/dashboard`);

  const wilayas = await db.wilaya.findMany({
    orderBy: { id: "asc" },
    select: { id: true, nameAr: true, nameFr: true },
  });

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-extrabold">{t("title")}</h1>
      <p className="text-muted-foreground mt-1 mb-8 text-sm">{t("subtitle")}</p>
      <BrandOnboardingForm
        wilayas={wilayas.map((w) => ({ id: w.id, name: locale === "ar" ? w.nameAr : w.nameFr }))}
      />
    </div>
  );
}
