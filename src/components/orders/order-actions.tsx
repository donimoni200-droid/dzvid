"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import {
  Ban,
  CreditCard,
  PackageCheck,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  approveSubmissionAction,
  cancelOrderAction,
  confirmReceiptAction,
  markShippedAction,
  openDisputeAction,
  requestRevisionAction,
} from "@/server/actions/orders";
import { startOrderCheckoutAction } from "@/server/actions/payments";
import { useI18nError } from "@/lib/form-errors";

/**
 * All order actions for both roles. The page (server) decides which flags to
 * enable; this component only renders the enabled ones.
 */
export function OrderActions({
  orderId,
  viewerRole,
  status,
  isPaid,
  shipsProduct,
  revisionCount,
  maxRevisions,
  submittedCount,
  processingStatus,
}: {
  orderId: string;
  viewerRole: "brand" | "creator";
  status: string;
  isPaid: boolean;
  shipsProduct: boolean;
  revisionCount: number;
  maxRevisions: number;
  submittedCount: number;
  processingStatus?: string;
}) {
  const t = useTranslations("orders.actions");
  const tErr = useI18nError();
  const locale = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [shipOpen, setShipOpen] = useState(false);
  const [revisionOpen, setRevisionOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);

  async function run(fn: () => Promise<{ ok: boolean; error?: string }>, done?: () => void) {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (!res.ok) {
      toast.error(tErr(res.error ?? "form.errors.serverError"));
      return;
    }
    toast.success(t("done"));
    done?.();
    router.refresh();
  }

  const canPay = viewerRole === "brand" && status === "PENDING_PAYMENT";
  const canShip =
    viewerRole === "brand" && status === "FUNDED" && shipsProduct;
  const canConfirmReceipt = viewerRole === "creator" && status === "AWAITING_SHIPMENT";
  const canApprove = viewerRole === "brand" && status === "SUBMITTED" && submittedCount > 0;
  const canRevision =
    viewerRole === "brand" &&
    status === "SUBMITTED" &&
    revisionCount < maxRevisions;
  const cancellable = ["PENDING_PAYMENT", "FUNDED", "AWAITING_SHIPMENT", "IN_PROGRESS", "REVISION_REQUESTED"].includes(status);
  const canDispute = isPaid && cancellable && status !== "PENDING_PAYMENT";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canPay ? (
        <Button
          variant="cta"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const res = await startOrderCheckoutAction(orderId);
              if (!res.ok) return { ok: false, error: res.error };
              if (res.data?.checkoutUrl) window.location.href = res.data.checkoutUrl;
              return { ok: true };
            })
          }
        >
          <CreditCard className="size-4" />
          {t("pay")}
        </Button>
      ) : null}

      {canShip ? (
        <Dialog open={shipOpen} onOpenChange={setShipOpen}>
          <DialogTrigger asChild>
            <Button variant="default" disabled={busy}>
              <PackageCheck className="size-4" />
              {t("ship")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("shipTitle")}</DialogTitle>
            </DialogHeader>
            <form
              className="space-y-4 pt-2"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                void run(
                  () =>
                    markShippedAction(orderId, {
                      shippingCompany: String(form.get("shippingCompany")),
                      trackingNumber: String(form.get("trackingNumber")),
                    }),
                  () => setShipOpen(false),
                );
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="shippingCompany">{t("shippingCompany")}</Label>
                <Input id="shippingCompany" name="shippingCompany" required minLength={2} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="trackingNumber">{t("trackingNumber")}</Label>
                <Input id="trackingNumber" name="trackingNumber" required minLength={4} dir="ltr" />
              </div>
              <Button type="submit" variant="cta" className="w-full" disabled={busy}>
                {t("ship")}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}

      {canConfirmReceipt ? (
        <Button
          variant="default"
          disabled={busy}
          onClick={() => run(() => confirmReceiptAction(orderId))}
        >
          <PackageCheck className="size-4" />
          {t("confirmReceipt")}
        </Button>
      ) : null}

      {canApprove ? (
        <Button
          variant="default"
          disabled={busy}
          onClick={() => run(() => approveSubmissionAction(orderId))}
        >
          <ThumbsUp className="size-4" />
          {t("approve")}
        </Button>
      ) : null}

      {canRevision ? (
        <Dialog open={revisionOpen} onOpenChange={setRevisionOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" disabled={busy}>
              <ThumbsDown className="size-4" />
              {t("requestRevision")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("revisionTitle")}</DialogTitle>
            </DialogHeader>
            <form
              className="space-y-4 pt-2"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                void run(
                  () =>
                    requestRevisionAction(orderId, {
                      feedback: String(form.get("feedback")),
                    }),
                  () => setRevisionOpen(false),
                );
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="feedback">{t("revisionFeedback")}</Label>
                <Textarea id="feedback" name="feedback" rows={4} required minLength={10} />
              </div>
              <p className="text-muted-foreground text-xs">
                {t("revisionsLeft", { left: maxRevisions - revisionCount })}
              </p>
              <Button type="submit" variant="default" className="w-full" disabled={busy}>
                {t("requestRevision")}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}

      {canDispute ? (
        <Dialog open={disputeOpen} onOpenChange={setDisputeOpen}>
          <DialogTrigger asChild>
            <Button variant="destructive" disabled={busy}>
              <ShieldAlert className="size-4" />
              {t("dispute")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("disputeTitle")}</DialogTitle>
            </DialogHeader>
            <form
              className="space-y-4 pt-2"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                void run(
                  () =>
                    openDisputeAction(orderId, {
                      reason: String(form.get("reason")),
                    }),
                  () => setDisputeOpen(false),
                );
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="reason">{t("disputeReason")}</Label>
                <Textarea id="reason" name="reason" rows={4} required minLength={20} />
              </div>
              <Button type="submit" variant="destructive" className="w-full" disabled={busy}>
                {t("dispute")}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}

      {cancellable && !(status === "REVISION_REQUESTED" && viewerRole === "brand") ? (
        <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" disabled={busy}>
              <XCircle className="size-4" />
              {t("cancel")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("cancelTitle")}</DialogTitle>
            </DialogHeader>
            <form
              className="space-y-4 pt-2"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                void run(
                  () =>
                    cancelOrderAction(orderId, {
                      reason: String(form.get("reason")),
                    }),
                  () => setCancelOpen(false),
                );
              }}
            >
              <p className="text-muted-foreground text-sm">{t("cancelNotice")}</p>
              <div className="space-y-2">
                <Label htmlFor="cancelReason">{t("cancelReason")}</Label>
                <Textarea id="cancelReason" name="reason" rows={3} required minLength={10} />
              </div>
              <Button type="submit" variant="destructive" className="w-full" disabled={busy}>
                <Ban className="size-4" />
                {t("confirmCancel")}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
