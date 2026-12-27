"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, Loader2, X } from "lucide-react";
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
import {
  processPayoutAction,
  resolveDisputeAction,
  setUserStatusAction,
  verifyProfileAction,
} from "@/server/actions/admin";
import { useI18nError } from "@/lib/form-errors";

/** Admin: verify / reject a creator or brand profile. */
export function VerifyProfileButtons({ profileId }: { profileId: string }) {
  const t = useTranslations("admin.users");
  const tErr = useI18nError();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");

  async function decide(decision: "VERIFIED" | "REJECTED") {
    setBusy(true);
    const res = await verifyProfileAction({
      profileId,
      decision,
      reason: reason || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      toast.error(tErr(res.error));
      return;
    }
    toast.success(decision === "VERIFIED" ? t("verified") : t("rejected"));
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <Button size="sm" variant="default" disabled={busy} onClick={() => decide("VERIFIED")}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
        {t("verify")}
      </Button>
      <Dialog>
        <DialogTrigger asChild>
          <Button size="sm" variant="outline" disabled={busy}>
            <X className="size-4" />
            {t("reject")}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("rejectTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label htmlFor="rejectReason">{t("rejectReason")}</Label>
              <Textarea
                id="rejectReason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>
            <Button variant="destructive" className="w-full" onClick={() => decide("REJECTED")} disabled={!reason.trim()}>
              {t("confirmReject")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Admin: mark a payout PAID (with the manual transfer reference) or reject. */
export function ProcessPayoutButtons({
  payoutId,
}: {
  payoutId: string;
}) {
  const t = useTranslations("admin.payouts");
  const tErr = useI18nError();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");

  async function process(action: "PAID" | "REJECTED") {
    setBusy(true);
    const res = await processPayoutAction({
      payoutId,
      action,
      paymentReference: reference || "—",
      adminNote: note || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      toast.error(tErr(res.error));
      return;
    }
    toast.success(action === "PAID" ? t("paid") : t("rejected"));
    router.refresh();
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="default">
          {t("process")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("processTitle")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label htmlFor="reference">{t("reference")}</Label>
            <Input
              id="reference"
              dir="ltr"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="CCP-2026-0001"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="payoutNote">{t("note")}</Label>
            <Textarea
              id="payoutNote"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="cta"
              className="flex-1"
              disabled={busy || !reference.trim()}
              onClick={() => process("PAID")}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : t("markPaid")}
            </Button>
            <Button variant="destructive" className="flex-1" disabled={busy} onClick={() => process("REJECTED")}>
              {t("markRejected")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Admin: resolve a dispute (creator / brand / split). */
export function ResolveDisputeDialog({ disputeId }: { disputeId: string }) {
  const t = useTranslations("admin.disputes");
  const tErr = useI18nError();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [resolution, setResolution] = useState<
    "RESOLVED_CREATOR" | "RESOLVED_BRAND" | "RESOLVED_SPLIT"
  >("RESOLVED_CREATOR");
  const [creatorShare, setCreatorShare] = useState(0);
  const [note, setNote] = useState("");

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="default">
          {t("resolve")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("resolveTitle")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["RESOLVED_CREATOR", t("forCreator")],
                ["RESOLVED_BRAND", t("forBrand")],
                ["RESOLVED_SPLIT", t("split")],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setResolution(value)}
                className={`rounded-xl border-2 px-3 py-2 text-xs font-bold ${
                  resolution === value ? "border-primary bg-accent" : "border-border"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {resolution === "RESOLVED_SPLIT" ? (
            <div className="space-y-2">
              <Label htmlFor="creatorShare">{t("creatorShare")}</Label>
              <Input
                id="creatorShare"
                type="number"
                dir="ltr"
                min={0}
                step={100}
                value={creatorShare}
                onChange={(e) => setCreatorShare(Number(e.target.value) || 0)}
              />
            </div>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="resolutionNote">{t("note")}</Label>
            <Textarea
              id="resolutionNote"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              required
            />
          </div>
          <Button
            variant="cta"
            className="w-full"
            disabled={busy || !note.trim()}
            onClick={async () => {
              setBusy(true);
              const res = await resolveDisputeAction({
                disputeId,
                resolution,
                creatorShare: resolution === "RESOLVED_SPLIT" ? creatorShare : undefined,
                resolutionNote: note,
              });
              setBusy(false);
              if (!res.ok) {
                toast.error(tErr(res.error));
                return;
              }
              toast.success(t("resolved"));
              router.refresh();
            }}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : t("confirm")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Admin: suspend / reactivate a user. */
export function UserStatusButton({
  userId,
  suspended,
}: {
  userId: string;
  suspended: boolean;
}) {
  const t = useTranslations("admin.users");
  const tErr = useI18nError();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <Button
      size="sm"
      variant={suspended ? "outline" : "destructive"}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const res = await setUserStatusAction({
          userId,
          action: suspended ? "ACTIVATE" : "SUSPEND",
        });
        setBusy(false);
        if (!res.ok) {
          toast.error(tErr(res.error));
          return;
        }
        toast.success(suspended ? t("activated") : t("suspended"));
        router.refresh();
      }}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : suspended ? t("activate") : t("suspend")}
    </Button>
  );
}
