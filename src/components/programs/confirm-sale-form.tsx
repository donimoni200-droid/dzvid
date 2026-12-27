"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, ShoppingCart } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { confirmSaleAction } from "@/server/actions/programs";
import { useI18nError } from "@/lib/form-errors";

export interface ProductOption {
  id: string;
  name: string;
  price: number;
}

/**
 * Brand: confirm a sale that was made with a member's promo code.
 * Commission is calculated live so the brand sees the exact payout before
 * submitting.
 */
export function ConfirmSaleForm({
  programId,
  products,
  commissionType,
  commissionValue,
}: {
  programId: string;
  products: ProductOption[];
  commissionType: "FLAT_PER_SALE" | "PERCENT_OF_PRODUCT";
  commissionValue: number;
}) {
  const t = useTranslations("programs.sales");
  const tErr = useI18nError();
  const router = useRouter();
  const [promoCode, setPromoCode] = useState("");
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [saleAmount, setSaleAmount] = useState(products[0]?.price ?? 1000);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const commission =
    commissionType === "FLAT_PER_SALE"
      ? commissionValue * quantity
      : Math.round((saleAmount * commissionValue) / 100);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const res = await confirmSaleAction({
          programId,
          promoCode,
          productId,
          quantity,
          saleAmount,
          note: note || undefined,
        });
        setBusy(false);
        if (!res.ok) {
          toast.error(tErr(res.error));
          return;
        }
        toast.success(t("confirmed", { amount: res.data?.commission ?? 0 }));
        setPromoCode("");
        setNote("");
        router.refresh();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="promoCode">{t("promoCode")}</Label>
          <Input
            id="promoCode"
            dir="ltr"
            placeholder="7KQM3D"
            className="font-mono uppercase"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="product">{t("product")}</Label>
          <select
            id="product"
            className="border-input bg-background h-10 w-full rounded-lg border px-3 text-sm"
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              const p = products.find((x) => x.id === e.target.value);
              if (p) setSaleAmount(p.price);
            }}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.price.toLocaleString("en-US")} DA
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="quantity">{t("quantity")}</Label>
          <Input
            id="quantity"
            type="number"
            dir="ltr"
            min={1}
            max={100}
            value={quantity}
            onChange={(e) => {
              const q = Math.max(1, Number(e.target.value) || 1);
              setQuantity(q);
              const p = products.find((x) => x.id === productId);
              if (p) setSaleAmount(p.price * q);
            }}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="saleAmount">{t("saleAmount")}</Label>
          <Input
            id="saleAmount"
            type="number"
            dir="ltr"
            min={0}
            step={100}
            value={saleAmount}
            onChange={(e) => setSaleAmount(Number(e.target.value) || 0)}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="note">{t("note")}</Label>
        <Textarea
          id="note"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
        />
      </div>
      <div className="bg-accent/60 text-accent-foreground rounded-xl px-4 py-3 text-sm font-bold">
        {t("commissionPreview", { amount: commission.toLocaleString("en-US") })}
      </div>
      <Button type="submit" variant="cta" className="w-full" disabled={busy || !promoCode}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <ShoppingCart className="size-4" />}
        {t("confirm")}
      </Button>
    </form>
  );
}
