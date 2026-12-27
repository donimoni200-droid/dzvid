"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, PackageOpen, Truck } from "lucide-react";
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
import { requestSampleAction, updateSampleStatusAction } from "@/server/actions/programs";
import { useI18nError } from "@/lib/form-errors";

export interface SampleWilaya {
  id: number;
  name: string;
}

/** Creator: request a product sample from the brand. */
export function RequestSampleButton({
  programId,
  wilayas,
}: {
  programId: string;
  wilayas: SampleWilaya[];
}) {
  const t = useTranslations("programs.samples");
  const tErr = useI18nError();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <PackageOpen className="size-4" />
          {t("request")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("requestTitle")}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4 pt-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            setBusy(true);
            const res = await requestSampleAction({
              programId,
              fullName: String(form.get("fullName")),
              phone: String(form.get("phone")),
              wilayaId: Number(form.get("wilayaId")),
              addressNote: String(form.get("addressNote")),
            });
            setBusy(false);
            if (!res.ok) {
              toast.error(tErr(res.error));
              return;
            }
            toast.success(t("requested"));
            setOpen(false);
            router.refresh();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fullName">{t("fullName")}</Label>
              <Input id="fullName" name="fullName" required minLength={3} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">{t("phone")}</Label>
              <Input id="phone" name="phone" dir="ltr" required placeholder="05 55 12 34 56" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="wilayaId">{t("wilaya")}</Label>
            <select
              id="wilayaId"
              name="wilayaId"
              className="border-input bg-background h-10 w-full rounded-lg border px-3 text-sm"
            >
              {wilayas.map((w) => (
                <option key={w.id} value={w.id}>
                  {String(w.id).padStart(2, "0")} — {w.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="addressNote">{t("address")}</Label>
            <Textarea id="addressNote" name="addressNote" rows={2} required minLength={10} />
          </div>
          <Button type="submit" variant="cta" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : t("request")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Brand: mark a sample request shipped / delivered / declined. */
export function SampleStatusActions({
  sampleId,
}: {
  sampleId: string;
}) {
  const t = useTranslations("programs.samples");
  const tErr = useI18nError();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [shipOpen, setShipOpen] = useState(false);

  async function update(status: "SHIPPED" | "DELIVERED" | "DECLINED", trackingNumber?: string) {
    setBusy(true);
    const res = await updateSampleStatusAction({
      sampleId,
      status,
      trackingNumber: trackingNumber || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      toast.error(tErr(res.error));
      return;
    }
    toast.success(t("updated"));
    setShipOpen(false);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Dialog open={shipOpen} onOpenChange={setShipOpen}>
        <DialogTrigger asChild>
          <Button size="sm" variant="default" disabled={busy}>
            <Truck className="size-4" />
            {t("markShipped")}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("markShipped")}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              void update("SHIPPED", String(form.get("trackingNumber")));
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="tracking">{t("tracking")}</Label>
              <Input id="tracking" name="trackingNumber" dir="ltr" required minLength={4} />
            </div>
            <Button type="submit" variant="cta" className="w-full" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : t("markShipped")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={() => update("DELIVERED")}
      >
        {t("markDelivered")}
      </Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => update("DECLINED")}>
        {t("decline")}
      </Button>
    </div>
  );
}
