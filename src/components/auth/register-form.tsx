"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import { useState } from "react";
import { Clapperboard, Loader2, Store } from "lucide-react";
import { toast } from "sonner";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { registerSchema, type RegisterInput } from "@/lib/schemas";
import { registerAction } from "@/server/actions/auth";
import { useI18nError } from "@/lib/form-errors";

export function RegisterForm() {
  const t = useTranslations("auth.register");
  const tErr = useI18nError();
  const locale = useLocale();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: "CREATOR", email: "", password: "" },
  });
  const role = watch("role");

  return (
    <form
      className="space-y-4"
      onSubmit={handleSubmit(async (values) => {
        setServerError(null);
        const res = await registerAction(values, locale);
        if (!res.ok) {
          setServerError(tErr(res.error));
          return;
        }
        toast.success(t("checkEmail"));
        window.location.href = `/${locale}/verify-email?email=${encodeURIComponent(values.email)}`;
      })}
    >
      <div className="grid grid-cols-2 gap-3">
        {(["CREATOR", "BRAND"] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setValue("role", r)}
            className={cn(
              "flex flex-col items-center gap-2 rounded-2xl border-2 px-3 py-4 text-sm font-bold transition-colors",
              role === r
                ? "border-primary bg-accent text-accent-foreground"
                : "border-border text-muted-foreground hover:border-primary/40",
            )}
          >
            {r === "CREATOR" ? (
              <Clapperboard className="size-7" />
            ) : (
              <Store className="size-7" />
            )}
            {r === "CREATOR" ? t("asCreator") : t("asBrand")}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input id="email" type="email" dir="ltr" placeholder="you@example.dz" {...register("email")} />
        {errors.email ? (
          <p className="text-destructive text-sm">{tErr(errors.email.message ?? "")}</p>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">{t("password")}</Label>
        <Input id="password" type="password" autoComplete="new-password" {...register("password")} />
        {errors.password ? (
          <p className="text-destructive text-sm">{tErr(errors.password.message ?? "")}</p>
        ) : null}
        <p className="text-muted-foreground text-xs">{t("passwordHint")}</p>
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
