import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { requireBrandProfile } from "@/server/permissions";
import { ProgramForm } from "@/components/programs/program-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("programs.form");
  return { title: t("title") };
}

export default async function NewProgramPage() {
  await requireBrandProfile();
  const t = await getTranslations("programs.form");

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">{t("title")}</h1>
        <p className="text-muted-foreground text-sm">{t("subtitle")}</p>
      </div>
      <ProgramForm />
    </div>
  );
}
