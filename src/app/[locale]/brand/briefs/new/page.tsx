import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { db } from "@/server/db";
import { requireBrandProfile } from "@/server/permissions";
import { BriefForm } from "@/components/briefs/brief-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("briefs.form");
  return { title: t("title") };
}

export default async function NewBriefPage() {
  await requireBrandProfile();
  const t = await getTranslations("briefs.form");
  const settings = await db.platformSetting.findUnique({ where: { id: "main" } });

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">{t("title")}</h1>
        <p className="text-muted-foreground text-sm">{t("subtitle")}</p>
      </div>
      <BriefForm minBudget={settings?.minBudgetPerVideo ?? 3000} />
    </div>
  );
}
