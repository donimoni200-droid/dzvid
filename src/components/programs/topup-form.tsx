"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Wallet } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { startProgramTopupAction } from "@/server/actions/payments";
import { useI18nError } from "@/lib/form-errors";

const QUICK_AMOUNTS = [5000, 10000, 20000, 50000];

/** Brand: top up program funds via Chargily (Edahabia / CIB). */
export function TopupForm({ programId }: { programId: string }) {
  const t = useTranslations("programs.topup");
  const tErr = useI18nError();
  const [amount, setAmount] = useState(10000);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const res = await startProgramTopupAction({ programId, amount });
        setBusy(false);
        if (!res.ok) {
          toast.error(tErr(res.error));
          return;
        }
        if (res.data?.checkoutUrl) window.location.href = res.data.checkoutUrl;
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="topupAmount">{t("amount")}</Label>
        <Input
          id="topupAmount"
          type="number"
          dir="ltr"
          min={2000}
          step={500}
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value) || 0)}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {QUICK_AMOUNTS.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => setAmount(a)}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
              amount === a ? "border-primary bg-accent" : "border-border"
            }`}
          >
            {a.toLocaleString("en-US")} DA
          </button>
        ))}
      </div>
      <p className="text-muted-foreground text-xs">{t("hint")}</p>
      <Button type="submit" variant="cta" className="w-full" disabled={busy || amount < 2000}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Wallet className="size-4" />}
        {t("topup")}
      </Button>
    </form>
  );
}
