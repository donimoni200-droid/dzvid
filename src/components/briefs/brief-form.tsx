"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, ClipboardList } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { CONTENT_TYPES, CREATOR_LANGUAGES, NICHES, ASPECT_RATIOS, DURATIONS } from "@/lib/constants";
import { briefSchema, type BriefInput } from "@/lib/schemas";
import { createBriefAction } from "@/server/actions/briefs";
import { useI18nError } from "@/lib/form-errors";

function Chips({
  options,
  selected,
  onToggle,
}: {
  options: { value: string; label: string }[];
  selected: string[];
  onToggle: (v: string) => void;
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

export function BriefForm({ minBudget }: { minBudget: number }) {
  const t = useTranslations("briefs.form");
  const tCommon = useTranslations("common");
  const tErr = useI18nError();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<BriefInput>({
    resolver: zodResolver(briefSchema),
    defaultValues: {
      title: "",
      productName: "",
      productDescription: "",
      productUrl: "",
      deliverables: "",
      videoCount: 1,
      durationSeconds: 30,
      aspectRatio: "VERTICAL_9_16",
      languages: ["DARIJA"],
      niches: [],
      creatorGender: "ANY",
      wilayaIds: [],
      budgetPerVideo: minBudget,
      shipsProduct: false,
      referenceLinks: [],
      deadlineDays: 7,
      maxCreators: 1,
    },
  });

  const languages = watch("languages");
  const niches = watch("niches");
  const toggle = (field: "languages" | "niches", value: string) => {
    const current: string[] = watch(field) ?? [];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    if (field === "languages") {
      setValue("languages", next as BriefInput["languages"], { shouldValidate: true });
    } else {
      setValue("niches", next as BriefInput["niches"], { shouldValidate: true });
    }
  };

  return (
    <form
      className="space-y-6"
      onSubmit={handleSubmit(async (values) => {
        setServerError(null);
        const res = await createBriefAction(values);
        if (!res.ok) {
          setServerError(tErr(res.error));
          return;
        }
        toast.success(t("done"));
        router.push(`/brand/briefs/${res.data?.briefId}`);
        router.refresh();
      })}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="title">{t("fieldTitle")}</Label>
          <Input id="title" placeholder={t("titlePlaceholder")} {...register("title")} />
          {errors.title ? (
            <p className="text-destructive text-sm">{tErr(errors.title.message ?? "")}</p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="productName">{t("productName")}</Label>
          <Input id="productName" {...register("productName")} />
          {errors.productName ? (
            <p className="text-destructive text-sm">{tErr(errors.productName.message ?? "")}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="productDescription">{t("productDescription")}</Label>
        <Textarea id="productDescription" rows={3} {...register("productDescription")} />
        {errors.productDescription ? (
          <p className="text-destructive text-sm">
            {tErr(errors.productDescription.message ?? "")}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="deliverables">{t("deliverables")}</Label>
        <Textarea id="deliverables" rows={3} placeholder={t("deliverablesPlaceholder")} {...register("deliverables")} />
        {errors.deliverables ? (
          <p className="text-destructive text-sm">{tErr(errors.deliverables.message ?? "")}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="videoCount">{t("videoCount")}</Label>
          <Input id="videoCount" type="number" dir="ltr" min={1} max={10} {...register("videoCount")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="durationSeconds">{t("duration")}</Label>
          <select
            id="durationSeconds"
            className="border-input bg-background h-10 w-full rounded-lg border px-3 text-sm"
            {...register("durationSeconds")}
          >
            {DURATIONS.map((d) => (
              <option key={d} value={d}>
                {d}s
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="aspectRatio">{t("aspectRatio")}</Label>
          <select
            id="aspectRatio"
            className="border-input bg-background h-10 w-full rounded-lg border px-3 text-sm"
            {...register("aspectRatio")}
          >
            {ASPECT_RATIOS.map((a) => (
              <option key={a} value={a}>
                {tCommon(`aspectRatios.${a}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="creatorGender">{t("creatorGender")}</Label>
          <select
            id="creatorGender"
            className="border-input bg-background h-10 w-full rounded-lg border px-3 text-sm"
            {...register("creatorGender")}
          >
            <option value="ANY">{t("anyGender")}</option>
            <option value="FEMALE">{tCommon("genders.FEMALE")}</option>
            <option value="MALE">{tCommon("genders.MALE")}</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <Label>{t("languages")}</Label>
        <Chips
          options={CREATOR_LANGUAGES.map((l) => ({ value: l, label: tCommon(`creatorLanguages.${l}`) }))}
          selected={languages}
          onToggle={(v) => toggle("languages", v)}
        />
      </div>

      <div className="space-y-2">
        <Label>{t("niches")}</Label>
        <Chips
          options={NICHES.map((n) => ({ value: n, label: tCommon(`niches.${n}`) }))}
          selected={niches ?? []}
          onToggle={(v) => toggle("niches", v)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="budgetPerVideo">{t("budget")}</Label>
          <Input id="budgetPerVideo" type="number" dir="ltr" min={minBudget} step={500} {...register("budgetPerVideo")} />
          {errors.budgetPerVideo ? (
            <p className="text-destructive text-sm">{tErr(errors.budgetPerVideo.message ?? "")}</p>
          ) : null}
          <p className="text-muted-foreground text-xs">{t("budgetHint", { min: minBudget })}</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="deadlineDays">{t("deadline")}</Label>
          <Input id="deadlineDays" type="number" dir="ltr" min={3} max={30} {...register("deadlineDays")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="maxCreators">{t("maxCreators")}</Label>
          <Input id="maxCreators" type="number" dir="ltr" min={1} max={20} {...register("maxCreators")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="productUrl">{t("productUrl")}</Label>
          <Input id="productUrl" dir="ltr" placeholder="https://..." {...register("productUrl")} />
        </div>
      </div>

      <label className="flex items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          className="accent-primary size-4"
          {...register("shipsProduct")}
        />
        {t("shipsProduct")}
      </label>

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
            <ClipboardList className="size-4" />
            {t("submit")}
          </>
        )}
      </Button>
    </form>
  );
}
