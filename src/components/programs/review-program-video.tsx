"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BadgeCheck, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { reviewProgramVideoAction } from "@/server/actions/programs";
import { useI18nError } from "@/lib/form-errors";

/** Brand: approve / reject a submitted program video with feedback. */
export function ReviewProgramVideo({
  videoId,
}: {
  videoId: string;
}) {
  const t = useTranslations("programs.review");
  const tErr = useI18nError();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [rejecting, setRejecting] = useState(false);

  async function submit(approve: boolean) {
    setBusy(true);
    const res = await reviewProgramVideoAction({
      videoId,
      approve,
      feedback: feedback || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      toast.error(tErr(res.error));
      return;
    }
    toast.success(approve ? t("approved") : t("rejected"));
    setRejecting(false);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {rejecting ? (
        <>
          <div className="space-y-2">
            <Label htmlFor={`feedback-${videoId}`}>{t("feedback")}</Label>
            <Input
              id={`feedback-${videoId}`}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder={t("feedbackPlaceholder")}
              maxLength={1000}
            />
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => submit(false)} disabled={busy || !feedback.trim()}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <XCircle className="size-4" />}
              {t("confirmReject")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRejecting(false)}>
              {t("cancel")}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          <Button size="sm" variant="default" onClick={() => submit(true)} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <BadgeCheck className="size-4" />}
            {t("approve")}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setRejecting(true)} disabled={busy}>
            <XCircle className="size-4" />
            {t("reject")}
          </Button>
        </div>
      )}
    </div>
  );
}
