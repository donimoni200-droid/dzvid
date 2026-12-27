"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  CONTENT_TYPES,
  CREATOR_LANGUAGES,
  NICHES,
} from "@/lib/constants";
import { creatorOnboardingSchema, type CreatorOnboardingInput } from "@/lib/schemas";
import { completeCreatorOnboardingAction } from "@/server/actions/onboarding";
import { useI18nError } from "@/lib/form-errors";

export interface WilayaOption {
  id: number;
  name: string;
}

function Chips({
  options,
  selected,
  onToggle,
}: {
  options: { value: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onToggle(opt.value)}
          className={cn(
            "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
            selected.includes(opt.value)
              ? "border-primary bg-accent text-accent-foreground"
              : "border-border text-muted-foreground hover:border-primary/40",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function CreatorOnboardingForm({
  wilayas,
  minBasePrice,
  initial,
}: {
  wilayas: WilayaOption[];
  minBasePrice: number;
  initial?: Partial<CreatorOnboardingInput>;
}) {
  const t = useTranslations("onboarding.creator");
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
  } = useForm<CreatorOnboardingInput>({
    resolver: zodResolver(creatorOnboardingSchema),
    defaultValues: {
      displayName: initial?.displayName ?? "",
      bio: initial?.bio ?? "",
      wilayaId: initial?.wilayaId ?? wilayas[0]?.id ?? 16,
      languages: initial?.languages ?? ["DARIJA"],
      niches: initial?.niches ?? [],
      contentTypes: initial?.contentTypes ?? [],
      basePrice: initial?.basePrice ?? minBasePrice,
      instagramUrl: initial?.instagramUrl ?? "",
      tiktokUrl: initial?.tiktokUrl ?? "",
      phone: initial?.phone ?? "",
      gender: initial?.gender,
      birthYear: initial?.birthYear,
    },
  });

  const languages = watch("languages");
  const niches = watch("niches");
  const contentTypes = watch("contentTypes");

  const toggle = (field: "languages" | "niches" | "contentTypes", value: string) => {
    const current: string[] = watch(field) ?? [];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    if (field === "languages") {
      setValue("languages", next as CreatorOnboardingInput["languages"], {
        shouldValidate: true,
      });
    } else if (field === "niches") {
      setValue("niches", next as CreatorOnboardingInput["niches"], {
        shouldValidate: true,
      });
    } else {
      setValue("contentTypes", next as NonNullable<CreatorOnboardingInput["contentTypes"]>, {
        shouldValidate: true,
      });
    }
  };

  return (
    <form
      className="space-y-6"
      onSubmit={handleSubmit(async (values) => {
        setServerError(null);
        const res = await completeCreatorOnboardingAction(values);
        if (!res.ok) {
          setServerError(tErr(res.error));
          return;
        }
        toast.success(t("done"));
        window.location.href = `/${locale}/creator/dashboard`;
      })}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="displayName">{t("displayName")}</Label>
          <Input id="displayName" placeholder={t("displayNamePlaceholder")} {...register("displayName")} />
          {errors.displayName ? (
            <p className="text-destructive text-sm">{tErr(errors.displayName.message ?? "")}</p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">{t("phone")}</Label>
          <Input id="phone" dir="ltr" placeholder="05 55 12 34 56" {...register("phone")} />
          {errors.phone ? (
            <p className="text-destructive text-sm">{tErr(errors.phone.message ?? "")}</p>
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
        <div className="space-y-2">
          <Label htmlFor="birthYear">{t("birthYear")}</Label>
          <Input id="birthYear" type="number" dir="ltr" min={1950} max={2010} placeholder="2000" {...register("birthYear")} />
          {errors.birthYear ? (
            <p className="text-destructive text-sm">{tErr(errors.birthYear.message ?? "")}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-2">
        <Label>{t("languages")}</Label>
        <Chips
          options={CREATOR_LANGUAGES.map((l) => ({ value: l, label: tCommon(`creatorLanguages.${l}`) }))}
          selected={languages}
          onToggle={(v) => toggle("languages", v)}
        />
        {errors.languages ? (
          <p className="text-destructive text-sm">{tErr(errors.languages.message ?? "")}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label>{t("niches")}</Label>
        <Chips
          options={NICHES.map((n) => ({ value: n, label: tCommon(`niches.${n}`) }))}
          selected={niches}
          onToggle={(v) => toggle("niches", v)}
        />
        {errors.niches ? (
          <p className="text-destructive text-sm">{tErr(errors.niches.message ?? "")}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label>{t("contentTypes")}</Label>
        <Chips
          options={CONTENT_TYPES.map((c) => ({ value: c, label: tCommon(`contentTypes.${c}`) }))}
          selected={contentTypes ?? []}
          onToggle={(v) => toggle("contentTypes", v)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="basePrice">{t("basePrice")}</Label>
          <Input id="basePrice" type="number" dir="ltr" min={500} step={100} {...register("basePrice")} />
          {errors.basePrice ? (
            <p className="text-destructive text-sm">{tErr(errors.basePrice.message ?? "")}</p>
          ) : null}
          <p className="text-muted-foreground text-xs">{t("basePriceHint")}</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="instagramUrl">Instagram</Label>
          <Input id="instagramUrl" dir="ltr" placeholder="https://instagram.com/..." {...register("instagramUrl")} />
          {errors.instagramUrl ? (
            <p className="text-destructive text-sm">{tErr(errors.instagramUrl.message ?? "")}</p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="tiktokUrl">TikTok</Label>
          <Input id="tiktokUrl" dir="ltr" placeholder="https://tiktok.com/@..." {...register("tiktokUrl")} />
          {errors.tiktokUrl ? (
            <p className="text-destructive text-sm">{tErr(errors.tiktokUrl.message ?? "")}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="bio">{t("bio")}</Label>
        <Textarea
          id="bio"
          rows={4}
          placeholder={t("bioPlaceholder")}
          {...register("bio")}
        />
        <p className="text-muted-foreground text-xs">{t("bioHint")}</p>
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
            <Sparkles className="size-4" />
            {t("submit")}
          </>
        )}
      </Button>
    </form>
  );
}
