"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { FileUpload } from "@/components/uploads/file-upload";
import { requestProgramVideoUploadAction } from "@/server/actions/uploads";
import { finalizeProgramVideoAction } from "@/server/actions/programs";
import { useI18nError } from "@/lib/form-errors";

/** Creator: submit a video version to a program. */
export function ProgramVideoSubmit({
  programId,
  nextVersion,
}: {
  programId: string;
  nextVersion: number;
}) {
  const t = useTranslations("programs.submit");
  const tErr = useI18nError();
  const router = useRouter();
  const [uploadedKey, setUploadedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div className="space-y-4">
      <FileUpload
        accept="video/mp4,video/quicktime"
        label={t("pickVideo")}
        hint={t("videoHint")}
        requestTicket={(file) =>
          requestProgramVideoUploadAction({
            programId,
            version: nextVersion,
            fileName: file.name,
            sizeBytes: file.size,
          })
        }
        onUploaded={(key) => setUploadedKey(key)}
      />
      <Button
        variant="cta"
        className="w-full"
        disabled={!uploadedKey || busy}
        onClick={async () => {
          if (!uploadedKey) return;
          setBusy(true);
          const res = await finalizeProgramVideoAction({
            programId,
            version: nextVersion,
            videoKey: uploadedKey,
          });
          setBusy(false);
          if (!res.ok) {
            toast.error(tErr(res.error));
            return;
          }
          toast.success(t("submitted"));
          setUploadedKey(null);
          router.refresh();
        }}
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        {t("submit")}
      </Button>
    </div>
  );
}
