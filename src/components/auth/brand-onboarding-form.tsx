"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Store } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NICHES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { brandOnboardingSchema, type BrandOnboardingInput } from "@/lib/schemas";
import { completeBrandOnboardingAction } from "@/server/actions/onboarding";
import { useI18nError } from "@/lib/form-errors";
import type { WilayaOption } from "./creator-onboarding-form";

export function BrandOnboardingForm({
  wilayas,
  initial,
}: {
  wilayas: WilayaOption[];
  initial?: Partial<BrandOnboardingInput>;
}) {
  const t = useTranslations("onboarding.brand");
  const tCommon = useTranslations("common");
  const tErr = useI18nError();
  const locale = useLocale();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<BrandOnboardingInput>({
    resolver: zodResolver(brandOnboardingSchema),
    defaultValues: {
      companyName: initial?.companyName ?? "",
      website: initial?.website ?? "",
      facebookUrl: initial?.facebookUrl ?? "",
      instagramUrl: initial?.instagramUrl ?? "",
      wilayaId: initial?.wilayaId ?? wilayas[0]?.id ?? 16,
      industry: initial?.industry,
      description: initial?.description ?? "",
    },
  });
  const industry = watch("industry");

  return (
    <form
      className="space-y-6"
      onSubmit={handleSubmit(async (values) => {
        setServerError(null);
        const res = await completeBrandOnboardingAction(values);
        if (!res.ok) {
          setServerError(tErr(res.error));
          return;
        }
        toast.success(t("done"));
        window.location.href = `/${locale}/brand/dashboard`;
      })}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="companyName">{t("companyName")}</Label>
          <Input id="companyName" placeholder={t("companyNamePlaceholder")} {...register("companyName")} />
          {errors.companyName ? (
            <p className="text-destructive text-sm">{tErr(errors.companyName.message ?? "")}</p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="wilaya">{t("wilaya")}</Label>
          <select
            id="wilaya"
            className="border-input bg-background h-10 w-full rounded-lg border px-3 text-sm"
            {...register("wilayaId")}
          >
            {wilayas.map((w) => (
              <option key={w.id} value={w.id}>
                {String(w.id).padStart(2, "0")} — {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <Label>{t("industry")}</Label>
        <div className="flex flex-wrap gap-2">
          {NICHES.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() =>
                setValue("industry", industry === n ? undefined : (n as never), {
                  shouldValidate: true,
                })
              }
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                industry === n
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border text-muted-foreground hover:border-primary/40",
              )}
            >
              {tCommon(`niches.${n}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="website">{t("website")}</Label>
          <Input id="website" dir="ltr" placeholder="https://..." {...register("website")} />
          {errors.website ? (
            <p className="text-destructive text-sm">{tErr(errors.website.message ?? "")}</p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="facebookUrl">Facebook</Label>
          <Input id="facebookUrl" dir="ltr" placeholder="https://facebook.com/..." {...register("facebookUrl")} />
          {errors.facebookUrl ? (
            <p className="text-destructive text-sm">{tErr(errors.facebookUrl.message ?? "")}</p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="instagramUrl">Instagram</Label>
          <Input id="instagramUrl" dir="ltr" placeholder="https://instagram.com/..." {...register("instagramUrl")} />
          {errors.instagramUrl ? (
            <p className="text-destructive text-sm">{tErr(errors.instagramUrl.message ?? "")}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">{t("description")}</Label>
        <Textarea id="description" rows={4} placeholder={t("descriptionPlaceholder")} {...register("description")} />
        <p className="text-muted-foreground text-xs">{t("descriptionHint")}</p>
      </div>

      {serverError ? (
        <p className="bg-destructive/10 text-destructive rounded-xl px-4 py-3 text-sm font-medium">
          {serverError}
        </p>
      ) : null}

      <Button type="submit" variant="cta" size="lg" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <>
            <Store className="size-4" />
            {t("submit")}
          </>
        )}
      </Button>
    </form>
  );
}
