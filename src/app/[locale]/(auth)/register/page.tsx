import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { RegisterForm } from "@/components/auth/register-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.register");
  return { title: t("title") };
}

export default async function RegisterPage() {
  const t = await getTranslations("auth.register");
  return (
    <div>
      <h1 className="mb-1 text-xl font-extrabold">{t("title")}</h1>
      <p className="text-muted-foreground mb-6 text-sm">
        {t("subtitle")}{" "}
        <Link href="/login" className="text-primary font-semibold hover:underline">
          {t("haveAccount")}
        </Link>
      </p>
      <RegisterForm />
    </div>
  );
}
