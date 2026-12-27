import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.reset");
  return { title: t("title") };
}

export default async function ResetPasswordPage() {
  const t = await getTranslations("auth.reset");
  return (
    <div>
      <h1 className="mb-6 text-xl font-extrabold">{t("title")}</h1>
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
