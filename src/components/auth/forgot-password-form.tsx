"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, MailQuestion } from "lucide-react";
import { toast } from "sonner";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { forgotPasswordAction } from "@/server/actions/auth";

export function ForgotPasswordForm() {
  const t = useTranslations("auth.forgot");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await forgotPasswordAction({ email });
        setBusy(false);
        setSent(true);
      }}
    >
      <div className="bg-accent text-accent-foreground mx-auto flex size-14 items-center justify-center rounded-2xl">
        <MailQuestion className="size-7" />
      </div>
      {sent ? (
        <p className="bg-accent/60 text-accent-foreground rounded-xl px-4 py-3 text-sm font-medium">
          {t("sentNotice")}
        </p>
      ) : null}
      <div className="space-y-2">
        <Label htmlFor="email">{t("email")}</Label>
        <Input
          id="email"
          type="email"
          dir="ltr"
          placeholder="you@example.dz"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <Button type="submit" variant="cta" className="w-full" size="lg" disabled={busy || !email}>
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
