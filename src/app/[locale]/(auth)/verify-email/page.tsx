import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.verify");
  return { title: t("title") };
}

export default async function VerifyEmailPage() {
  const t = await getTranslations("auth.verify");
  return (
    <div>
      <h1 className="mb-6 text-center text-xl font-extrabold">{t("title")}</h1>
      <Suspense>
        <VerifyEmailForm />
      </Suspense>
    </div>
  );
}
