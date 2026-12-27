"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FileUpload } from "@/components/uploads/file-upload";
import {
  finalizeSubmissionAction,
} from "@/server/actions/orders";
import { requestSubmissionUploadAction } from "@/server/actions/uploads";
import { sendMessageAction } from "@/server/actions/chat";
import { useI18nError } from "@/lib/form-errors";

/**
 * Creator's submission flow: pick the video → browser uploads it → the
 * submission row is created and the order moves to SUBMITTED.
 */
export function SubmitVersionPanel({
  orderId,
  nextVersion,
  isRevision,
}: {
  orderId: string;
  nextVersion: number;
  isRevision: boolean;
}) {
  const t = useTranslations("orders.submit");
  const tErr = useI18nError();
  const locale = useLocale();
  const router = useRouter();
  const [uploadedKey, setUploadedKey] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="bg-card space-y-4 rounded-2xl border p-5 shadow-sm">
      <h3 className="text-base font-bold">
        {isRevision ? t("revisionTitle") : t("title")}
      </h3>
      <p className="text-muted-foreground text-sm">{t("hint")}</p>

      <FileUpload
        accept="video/mp4,video/quicktime"
        label={t("pickVideo")}
        hint={t("videoHint")}
        requestTicket={(file) =>
          requestSubmissionUploadAction({
            orderId,
            version: nextVersion,
            fileName: file.name,
            sizeBytes: file.size,
          })
        }
        onUploaded={(key) => setUploadedKey(key)}
      />

      <div className="space-y-2">
        <Textarea
          placeholder={t("notePlaceholder")}
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1000}
        />
      </div>

      <Button
        variant="cta"
        className="w-full"
        disabled={!uploadedKey || busy}
        onClick={async () => {
          if (!uploadedKey) return;
          setBusy(true);
          const res = await finalizeSubmissionAction({
            orderId,
            version: nextVersion,
            videoKey: uploadedKey,
            note: note || undefined,
          });
          setBusy(false);
          if (!res.ok) {
            toast.error(tErr(res.error));
            return;
          }
          toast.success(t("submitted"));
          router.refresh();
        }}
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        {t("submit")}
      </Button>
    </div>
  );
}

/** Quick chat box embedded on the order page (posts into the order thread). */
export function OrderChatBox({ conversationId }: { conversationId: string }) {
  const t = useTranslations("chat");
  const tErr = useI18nError();
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="bg-card space-y-3 rounded-2xl border p-5 shadow-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!body.trim()) return;
        setBusy(true);
        const res = await sendMessageAction({ conversationId, body });
        setBusy(false);
        if (!res.ok) {
          toast.error(tErr(res.error));
          return;
        }
        setBody("");
        router.refresh();
      }}
    >
      <h3 className="text-base font-bold">{t("withPartner")}</h3>
      <Textarea
        rows={2}
        placeholder={t("messagePlaceholder")}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={2000}
      />
      <Button type="submit" className="w-full" disabled={busy || !body.trim()}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        {t("send")}
      </Button>
    </form>
  );
}
