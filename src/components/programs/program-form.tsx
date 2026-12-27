"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Plus, Trash2, Video } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { NICHES } from "@/lib/constants";
import { programSchema, type ProgramInput } from "@/lib/schemas";
import { createProgramAction } from "@/server/actions/programs";
import { useI18nError } from "@/lib/form-errors";

interface DraftProduct {
  name: string;
  price: number;
  description: string;
}

export function ProgramForm() {
  const t = useTranslations("programs.form");
  const tCommon = useTranslations("common");
  const tErr = useI18nError();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [commissionType, setCommissionType] = useState<"FLAT_PER_SALE" | "PERCENT_OF_PRODUCT">("FLAT_PER_SALE");
  const [commissionValue, setCommissionValue] = useState(400);
  const [niche, setNiche] = useState<string | undefined>(undefined);
  const [offersSamples, setOffersSamples] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [guidelines, setGuidelines] = useState("");
  const [products, setProducts] = useState<DraftProduct[]>([
    { name: "", price: 2500, description: "" },
  ]);
  const [busy, setBusy] = useState(false);

  function setProduct(i: number, patch: Partial<DraftProduct>) {
    setProducts((prev) => prev.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  }

  async function submit() {
    setServerError(null);
    const payload = {
      title,
      description,
      guidelines,
      niche: niche as ProgramInput["niche"],
      commissionType,
      commissionValue,
      offersSamples,
      products: products.map((p) => ({
        name: p.name,
        price: p.price,
        description: p.description || undefined,
      })),
    };
    const parsed = programSchema.safeParse(payload);
    if (!parsed.success) {
      setServerError(tErr(parsed.error.issues[0]?.message ?? ""));
      return;
    }
    setBusy(true);
    const res = await createProgramAction(parsed.data);
    setBusy(false);
    if (!res.ok) {
      setServerError(tErr(res.error));
      return;
    }
    toast.success(t("done"));
    router.push(`/brand/programs/${res.data?.programId}`);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="title">{t("fieldTitle")}</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("titlePlaceholder")}
          />
        </div>
        <div className="space-y-2">
          <Label>{t("niche")}</Label>
          <div className="flex flex-wrap gap-2">
            {NICHES.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setNiche(niche === n ? undefined : n)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium",
                  niche === n ? "border-primary bg-accent" : "border-border",
                )}
              >
                {tCommon(`niches.${n}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">{t("description")}</Label>
        <Textarea
          id="description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t("descriptionPlaceholder")}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="guidelines">{t("guidelines")}</Label>
        <Textarea
          id="guidelines"
          rows={4}
          value={guidelines}
          onChange={(e) => setGuidelines(e.target.value)}
          placeholder={t("guidelinesPlaceholder")}
        />
      </div>

      <div className="bg-muted/40 space-y-4 rounded-2xl p-4">
        <p className="text-sm font-bold">{t("commissionTitle")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>{t("commissionType")}</Label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["FLAT_PER_SALE", t("flatPerSale")],
                  ["PERCENT_OF_PRODUCT", t("percentPerSale")],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setCommissionType(value);
                    setCommissionValue(value === "FLAT_PER_SALE" ? 400 : 10);
                  }}
                  className={cn(
                    "rounded-xl border-2 px-3 py-2.5 text-sm font-bold",
                    commissionType === value
                      ? "border-primary bg-accent"
                      : "border-border",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="commissionValue">
              {commissionType === "FLAT_PER_SALE" ? t("amountPerSale") : t("percentValue")}
            </Label>
            <Input
              id="commissionValue"
              type="number"
              dir="ltr"
              min={1}
              max={commissionType === "FLAT_PER_SALE" ? 100000 : 90}
              value={commissionValue}
              onChange={(e) => setCommissionValue(Number(e.target.value) || 1)}
            />
            <p className="text-muted-foreground text-xs">
              {commissionType === "FLAT_PER_SALE" ? t("flatHint") : t("percentHint")}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold">{t("productsTitle")}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setProducts((prev) => [...prev, { name: "", price: 2500, description: "" }])
            }
          >
            <Plus className="size-4" />
            {t("addProduct")}
          </Button>
        </div>
        {products.map((p, i) => (
          <div key={i} className="bg-muted/40 grid gap-3 rounded-2xl p-4 sm:grid-cols-[1fr_140px_44px]">
            <div className="space-y-1.5">
              <Input
                placeholder={t("productName")}
                value={p.name}
                onChange={(e) => setProduct(i, { name: e.target.value })}
              />
              <Input
                placeholder={t("productDescription")}
                value={p.description}
                onChange={(e) => setProduct(i, { description: e.target.value })}
              />
            </div>
            <Input
              type="number"
              dir="ltr"
              min={100}
              placeholder={t("productPrice")}
              value={p.price}
              onChange={(e) => setProduct(i, { price: Number(e.target.value) || 0 })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("removeProduct")}
              onClick={() => setProducts((prev) => prev.filter((_, idx) => idx !== i))}
              disabled={products.length <= 1}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </div>

      <label className="flex items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          className="accent-primary size-4"
          checked={offersSamples}
          onChange={(e) => setOffersSamples(e.target.checked)}
        />
        {t("offersSamples")}
      </label>

      {serverError ? (
        <p className="bg-destructive/10 text-destructive rounded-xl px-4 py-3 text-sm font-medium">
          {serverError}
        </p>
      ) : null}

      <Button variant="cta" size="lg" className="w-full" onClick={submit} disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Video className="size-4" />}
        {t("submit")}
      </Button>
    </div>
  );
}
