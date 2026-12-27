"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Plus, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  addPayoutMethodAction,
  deletePayoutMethodAction,
  requestPayoutAction,
} from "@/server/actions/wallet";
import { useI18nError } from "@/lib/form-errors";

export interface PayoutMethodView {
  id: string;
  type: "CCP" | "BARIDIMOB_RIP";
  fullName: string;
  ccpNumber: string | null;
  ccpKey: string | null;
  rip: string | null;
  isDefault: boolean;
}

export function WalletClient({
  available,
  minPayout,
  methods,
}: {
  available: number;
  minPayout: number;
  methods: PayoutMethodView[];
}) {
  const t = useTranslations("wallet");
  const tErr = useI18nError();
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const [payoutMethodId, setPayoutMethodId] = useState(
    methods.find((m) => m.isDefault)?.id ?? methods[0]?.id ?? "",
  );
  const [amount, setAmount] = useState(Math.max(minPayout, 500));
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-6">
      <div className="bg-card rounded-2xl border p-5 shadow-sm">
        <h2 className="mb-4 text-base font-bold">{t("requestTitle")}</h2>
        {methods.length === 0 ? (
          <p className="text-muted-foreground py-4 text-center text-sm">{t("addMethodFirst")}</p>
        ) : (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              const res = await requestPayoutAction({ amount, payoutMethodId });
              setBusy(false);
              if (!res.ok) {
                toast.error(tErr(res.error));
                return;
              }
              toast.success(t("requested"));
              router.refresh();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="payoutAmount">{t("amount")}</Label>
              <Input
                id="payoutAmount"
                type="number"
                dir="ltr"
                min={minPayout}
                step={500}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value) || 0)}
              />
              <p className="text-muted-foreground text-xs">
                {t("minPayoutNote", { amount: minPayout.toLocaleString("en-US") })}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="payoutMethod">{t("method")}</Label>
              <select
                id="payoutMethod"
                className="border-input bg-background h-10 w-full rounded-lg border px-3 text-sm"
                value={payoutMethodId}
                onChange={(e) => setPayoutMethodId(e.target.value)}
              >
                {methods.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.type === "CCP"
                      ? `CCP ${m.ccpNumber} ${m.ccpKey ?? ""}`
                      : `RIP ${m.rip}`}{" "}
                    — {m.fullName}
                  </option>
                ))}
              </select>
            </div>
            <Button
              type="submit"
              variant="cta"
              className="w-full"
              disabled={busy || amount < minPayout || amount > available}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Wallet className="size-4" />}
              {t("request")}
            </Button>
          </form>
        )}
      </div>

      <div className="bg-card rounded-2xl border p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold">{t("methods")}</h2>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <Plus className="size-4" />
                {t("addMethod")}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("addMethod")}</DialogTitle>
              </DialogHeader>
              <form
                className="space-y-4 pt-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = new FormData(e.currentTarget);
                  setBusy(true);
                  const res = await addPayoutMethodAction({
                    type: String(form.get("type")) as "CCP" | "BARIDIMOB_RIP",
                    fullName: String(form.get("fullName")),
                    ccpNumber: String(form.get("ccpNumber") ?? ""),
                    ccpKey: String(form.get("ccpKey") ?? ""),
                    rip: String(form.get("rip") ?? ""),
                    isDefault: form.get("isDefault") === "on",
                  });
                  setBusy(false);
                  if (!res.ok) {
                    toast.error(tErr(res.error));
                    return;
                  }
                  toast.success(t("methodAdded"));
                  setAddOpen(false);
                  router.refresh();
                }}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="type">{t("methodType")}</Label>
                    <select
                      id="type"
                      name="type"
                      className="border-input bg-background h-10 w-full rounded-lg border px-3 text-sm"
                      defaultValue="CCP"
                    >
                      <option value="CCP">CCP</option>
                      <option value="BARIDIMOB_RIP">BaridiMob (RIP)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fullName">{t("holderName")}</Label>
                    <Input id="fullName" name="fullName" required minLength={3} />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="ccpNumber">{t("ccpNumber")}</Label>
                    <Input id="ccpNumber" name="ccpNumber" dir="ltr" placeholder="0012345678" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ccpKey">{t("ccpKey")}</Label>
                    <Input id="ccpKey" name="ccpKey" dir="ltr" placeholder="42" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="rip">{t("rip")}</Label>
                    <Input id="rip" name="rip" dir="ltr" placeholder="007999990..." />
                  </div>
                </div>
                <label className="flex items-center gap-3 text-sm font-medium">
                  <input type="checkbox" name="isDefault" className="accent-primary size-4" />
                  {t("setAsDefault")}
                </label>
                <Button type="submit" variant="cta" className="w-full" disabled={busy}>
                  {busy ? <Loader2 className="size-4 animate-spin" /> : t("addMethod")}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        {methods.length === 0 ? (
          <p className="text-muted-foreground py-4 text-center text-sm">{t("noMethods")}</p>
        ) : (
          <ul className="divide-y text-sm">
            {methods.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold">
                    {m.type === "CCP" ? "CCP" : "BaridiMob"} ·{" "}
                    <span dir="ltr" className="font-mono">
                      {m.type === "CCP" ? `${m.ccpNumber} ${m.ccpKey}` : m.rip}
                    </span>
                  </p>
                  <p className="text-muted-foreground text-xs">{m.fullName}</p>
                </div>
                <div className="flex items-center gap-2">
                  {m.isDefault ? (
                    <span className="bg-accent text-accent-foreground rounded-full px-2.5 py-1 text-xs font-bold">
                      {t("default")}
                    </span>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("deleteMethod")}
                    onClick={async () => {
                      const res = await deletePayoutMethodAction(m.id);
                      if (!res.ok) {
                        toast.error(tErr(res.error));
                        return;
                      }
                      toast.success(t("methodDeleted"));
                      router.refresh();
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
