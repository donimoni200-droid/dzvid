"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginSchema, type LoginInput } from "@/lib/schemas";
import { loginAction } from "@/server/actions/auth";
import { useI18nError } from "@/lib/form-errors";

export function LoginForm() {
  const t = useTranslations("auth.login");
  const tErr = useI18nError();
  const params = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: params.get("email") ?? "" },
  });

  return (
    <form
      className="space-y-4"
      onSubmit={handleSubmit(async (values) => {
        setServerError(null);
        const res = await loginAction(values);
        if (!res.ok) {
          setServerError(tErr(res.error));
          return;
        }
        toast.success(t("success"));
        window.location.href = res.data?.redirect ?? "/";
      })}
    >
      <div className="space-y-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          dir="ltr"
          placeholder="you@example.dz"
          {...register("email")}
        />
        {errors.email ? (
          <p className="text-destructive text-sm">{tErr(errors.email.message ?? "")}</p>
        ) : null}
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">{t("password")}</Label>
          <Link
            href="/forgot-password"
            className="text-primary text-sm font-medium hover:underline"
          >
            {t("forgot")}
          </Link>
        </div>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          {...register("password")}
        />
        {errors.password ? (
          <p className="text-destructive text-sm">{tErr(errors.password.message ?? "")}</p>
        ) : null}
      </div>
      {serverError ? (
        <p className="bg-destructive/10 text-destructive rounded-xl px-4 py-3 text-sm font-medium">
          {serverError}
        </p>
      ) : null}
      <Button type="submit" variant="cta" className="w-full" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : t("submit")}
      </Button>
    </form>
  );
}
