"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Zap } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { directHireAction } from "@/server/actions/briefs";
import { useI18nError } from "@/lib/form-errors";

/** Brand: hire a creator directly — creates a PENDING_PAYMENT order. */
export function DirectHireButton({
  creatorProfileId,
  minBudget,
}: {
  creatorProfileId: string;
  minBudget: number;
}) {
  const t = useTranslations("directHire");
  const tErr = useI18nError();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="cta">
          <Zap className="size-4" />
          {t("hire")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4 pt-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            setBusy(true);
            const res = await directHireAction({
              creatorProfileId,
              title: String(form.get("title")),
              requirements: String(form.get("requirements")),
              videoCount: Number(form.get("videoCount")),
              pricePerVideo: Number(form.get("pricePerVideo")),
              deadlineDays: Number(form.get("deadlineDays")),
              shipsProduct: form.get("shipsProduct") === "on",
            });
            setBusy(false);
            if (!res.ok) {
              toast.error(tErr(res.error));
              return;
            }
            toast.success(t("created"));
            setOpen(false);
            router.push(`/brand/orders/${res.data?.orderId}`);
            router.refresh();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="title">{t("orderTitle")}</Label>
            <Input id="title" name="title" required minLength={4} maxLength={120} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="requirements">{t("requirements")}</Label>
            <Textarea id="requirements" name="requirements" rows={3} required minLength={20} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="videoCount">{t("videoCount")}</Label>
              <Input id="videoCount" name="videoCount" type="number" dir="ltr" min={1} max={10} defaultValue={1} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pricePerVideo">{t("pricePerVideo")}</Label>
              <Input
                id="pricePerVideo"
                name="pricePerVideo"
                type="number"
                dir="ltr"
                min={minBudget}
                step={500}
                defaultValue={minBudget}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="deadlineDays">{t("deadlineDays")}</Label>
              <Input id="deadlineDays" name="deadlineDays" type="number" dir="ltr" min={3} max={30} defaultValue={7} />
            </div>
          </div>
          <label className="flex items-center gap-3 text-sm font-medium">
            <input type="checkbox" name="shipsProduct" className="accent-primary size-4" />
            {t("shipsProduct")}
          </label>
          <Button type="submit" variant="cta" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : t("create")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
