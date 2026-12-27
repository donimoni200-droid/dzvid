import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Link } from "@/i18n/navigation";
import { LoginForm } from "@/components/auth/login-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.login");
  return { title: t("title") };
}

export default async function LoginPage() {
  const t = await getTranslations("auth.login");
  return (
    <div>
      <h1 className="mb-1 text-xl font-extrabold">{t("title")}</h1>
      <p className="text-muted-foreground mb-6 text-sm">
        {t("subtitle")}{" "}
        <Link href="/register" className="text-primary font-semibold hover:underline">
          {t("createAccount")}
        </Link>
      </p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
