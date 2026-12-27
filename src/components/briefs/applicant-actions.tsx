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
  inviteCreatorAction,
  respondApplicationAction,
  respondInvitationAction,
} from "@/server/actions/briefs";
import { useI18nError } from "@/lib/form-errors";

/** Brand: accept / reject an application (accepting creates the order). */
export function ApplicationDecision({
  applicationId,
}: {
  applicationId: string;
}) {
  const t = useTranslations("briefs.applicants");
  const tErr = useI18nError();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function respond(accept: boolean) {
    setBusy(true);
    const res = await respondApplicationAction(applicationId, accept);
    setBusy(false);
    if (!res.ok) {
      toast.error(tErr(res.error));
      return;
    }
    toast.success(accept ? t("accepted") : t("rejected"));
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="default"
        size="sm"
        disabled={busy}
        onClick={() => respond(true)}
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
        {t("accept")}
      </Button>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => respond(false)}>
        <X className="size-4" />
        {t("reject")}
      </Button>
    </div>
  );
}

/** Creator: accept / decline a brand invitation (accepting creates the order). */
export function InvitationDecision({ invitationId }: { invitationId: string }) {
  const t = useTranslations("creatorApplications.invitations");
  const tErr = useI18nError();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function respond(accept: boolean) {
    setBusy(true);
    const res = await respondInvitationAction(invitationId, accept);
    setBusy(false);
    if (!res.ok) {
      toast.error(tErr(res.error));
      return;
    }
    toast.success(accept ? t("accepted") : t("declined"));
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <Button variant="cta" size="sm" disabled={busy} onClick={() => respond(true)}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
        {t("accept")}
      </Button>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => respond(false)}>
        <X className="size-4" />
        {t("decline")}
      </Button>
    </div>
  );
}

/** Brand: invite a creator directly to a brief. */
export function InviteCreatorButton({
  briefId,
  creatorProfileId,
  creatorName,
}: {
  briefId: string;
  creatorProfileId: string;
  creatorName: string;
}) {
  const t = useTranslations("briefs.applicants");
  const tErr = useI18nError();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {t("invite")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("inviteTitle", { name: creatorName })}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4 pt-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            setBusy(true);
            const res = await inviteCreatorAction({
              briefId,
              creatorProfileId,
              message: String(form.get("message")),
            });
            setBusy(false);
            if (!res.ok) {
              toast.error(tErr(res.error));
              return;
            }
            toast.success(t("invited"));
            setOpen(false);
            router.refresh();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="message">{t("inviteMessage")}</Label>
            <Textarea id="message" name="message" rows={4} required minLength={10} />
          </div>
          <Button type="submit" variant="cta" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : t("invite")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

