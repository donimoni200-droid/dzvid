import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { db } from "@/server/db";
import { requireAdmin } from "@/server/permissions";
import { SettingsForm } from "@/components/admin/settings-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.settings");
  return { title: t("title") };
}

export default async function AdminSettingsPage() {
  await requireAdmin();
  const t = await getTranslations("admin.settings");

  const settings =
    (await db.platformSetting.findUnique({ where: { id: "main" } })) ??
    {
      brandFeePercent: 5,
      creatorCommissionPercent: 15,
      programCommissionPercent: 10,
      minPayout: 2000,
      autoApproveDays: 5,
      minBudgetPerVideo: 3000,
    };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">{t("title")}</h1>
        <p className="text-muted-foreground text-sm">{t("subtitle")}</p>
      </div>
      <SettingsForm
        initial={{
          brandFeePercent: settings.brandFeePercent,
          creatorCommissionPercent: settings.creatorCommissionPercent,
          programCommissionPercent: settings.programCommissionPercent,
          minPayout: settings.minPayout,
          autoApproveDays: settings.autoApproveDays,
          minBudgetPerVideo: settings.minBudgetPerVideo,
        }}
      />
    </div>
  );
}
