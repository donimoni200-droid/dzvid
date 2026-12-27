"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Loader2, KeyRound } from "lucide-react";
import { toast } from "sonner";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resetPasswordAction } from "@/server/actions/auth";
import { useI18nError } from "@/lib/form-errors";

export function ResetPasswordForm() {
  const t = useTranslations("auth.reset");
  const tErr = useI18nError();
  const locale = useLocale();
  const params = useSearchParams();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const token = params.get("token") ?? "";

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const res = await resetPasswordAction({ token, password });
        setBusy(false);
        if (!res.ok) {
          setError(tErr(res.error));
          return;
        }
        toast.success(t("done"));
        window.location.href = `/${locale}/login?reset=1`;
      }}
    >
      <div className="bg-accent text-accent-foreground mx-auto flex size-14 items-center justify-center rounded-2xl">
        <KeyRound className="size-7" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">{t("newPassword")}</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="text-muted-foreground text-xs">{t("passwordHint")}</p>
      </div>
      {error ? (
        <p className="bg-destructive/10 text-destructive rounded-xl px-4 py-3 text-sm font-medium">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="cta" className="w-full" size="lg" disabled={busy || password.length < 8 || !token}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : t("submit")}
      </Button>
      <p className="text-muted-foreground text-center text-sm">
        <Link href="/login" className="text-primary font-medium hover:underline">
          {t("backToLogin")}
        </Link>
      </p>
    </form>
  );
}
