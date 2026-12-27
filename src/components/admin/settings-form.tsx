"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateSettingsAction } from "@/server/actions/admin";
import { useI18nError } from "@/lib/form-errors";

export function SettingsForm({
  initial,
}: {
  initial: {
    brandFeePercent: number;
    creatorCommissionPercent: number;
    programCommissionPercent: number;
    minPayout: number;
    autoApproveDays: number;
    minBudgetPerVideo: number;
  };
}) {
  const t = useTranslations("admin.settings");
  const tErr = useI18nError();
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState(false);

  const fields: {
    key: keyof typeof values;
    label: string;
    hint: string;
    min: number;
    max: number;
  }[] = [
    { key: "brandFeePercent", label: t("brandFeePercent"), hint: t("brandFeeHint"), min: 0, max: 20 },
    {
      key: "creatorCommissionPercent",
      label: t("creatorCommissionPercent"),
      hint: t("creatorCommissionHint"),
      min: 0,
      max: 40,
    },
    {
      key: "programCommissionPercent",
      label: t("programCommissionPercent"),
      hint: t("programCommissionHint"),
      min: 0,
      max: 30,
    },
    { key: "minPayout", label: t("minPayout"), hint: t("minPayoutHint"), min: 500, max: 100000 },
    { key: "autoApproveDays", label: t("autoApproveDays"), hint: t("autoApproveDaysHint"), min: 1, max: 30 },
    {
      key: "minBudgetPerVideo",
      label: t("minBudgetPerVideo"),
      hint: t("minBudgetHint"),
      min: 1000,
      max: 100000,
    },
  ];

  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const res = await updateSettingsAction(values);
        setBusy(false);
        if (!res.ok) {
          toast.error(tErr(res.error));
          return;
        }
        toast.success(t("saved"));
        router.refresh();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.key} className="space-y-2">
            <Label htmlFor={f.key}>{f.label}</Label>
            <Input
              id={f.key}
              type="number"
              dir="ltr"
              min={f.min}
              max={f.max}
              value={values[f.key]}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, [f.key]: Number(e.target.value) || 0 }))
              }
            />
            <p className="text-muted-foreground text-xs">{f.hint}</p>
          </div>
        ))}
      </div>
      <Button type="submit" variant="cta" className="w-full" disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
        {t("save")}
      </Button>
    </form>
  );
}
