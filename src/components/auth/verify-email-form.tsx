"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resendVerificationCodeAction, verifyEmailAction } from "@/server/actions/auth";
import { useI18nError } from "@/lib/form-errors";

export function VerifyEmailForm() {
  const t = useTranslations("auth.verify");
  const tErr = useI18nError();
  const locale = useLocale();
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await verifyEmailAction({ email, code });
    setBusy(false);
    if (!res.ok) {
      setError(tErr(res.error));
      return;
    }
    toast.success(t("done"));
    window.location.href = `/${locale}/login?verified=1&email=${encodeURIComponent(email)}`;
  }

  async function resend() {
    const res = await resendVerificationCodeAction(email);
    if (res.ok) {
      toast.success(t("resent"));
      setResendIn(60);
      const timer = setInterval(() => {
        setResendIn((s) => {
          if (s <= 1) {
            clearInterval(timer);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="bg-accent text-accent-foreground mx-auto flex size-14 items-center justify-center rounded-2xl">
        <MailCheck className="size-7" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="code">{t("codeLabel")}</Label>
        <Input
          id="code"
          inputMode="numeric"
          dir="ltr"
          placeholder="••••••"
          className="text-center text-2xl font-bold tracking-[0.5em]"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        />
        <p className="text-muted-foreground text-sm">{t("sentTo", { email })}</p>
      </div>
      {error ? (
        <p className="bg-destructive/10 text-destructive rounded-xl px-4 py-3 text-sm font-medium">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="cta" className="w-full" size="lg" disabled={busy || code.length !== 6}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : t("submit")}
      </Button>
      <Button type="button" variant="ghost" className="w-full" onClick={resend} disabled={resendIn > 0}>
        {resendIn > 0 ? t("resendIn", { seconds: resendIn }) : t("resend")}
      </Button>
      <p className="text-muted-foreground text-center text-sm">
        <Link href="/register" className="text-primary font-medium hover:underline">
          {t("changeEmail")}
        </Link>
      </p>
    </form>
  );
}
