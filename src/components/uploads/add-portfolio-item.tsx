"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, PlusCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FileUpload } from "@/components/uploads/file-upload";
import { requestPortfolioUploadAction } from "@/server/actions/uploads";
import { addPortfolioItemAction } from "@/server/actions/profile";
import { useI18nError } from "@/lib/form-errors";

/** Add a video to the portfolio: upload → optional title → save. */
export function AddPortfolioItem() {
  const t = useTranslations("portfolio");
  const tErr = useI18nError();
  const router = useRouter();
  const [uploadedKey, setUploadedKey] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="bg-card space-y-4 rounded-2xl border p-5 shadow-sm">
      <h2 className="text-base font-bold">{t("addTitle")}</h2>
      <FileUpload
        accept="video/mp4,video/quicktime"
        label={t("pickVideo")}
        hint={t("videoHint")}
        requestTicket={(file) =>
          requestPortfolioUploadAction({
            fileName: file.name,
            sizeBytes: file.size,
          })
        }
        onUploaded={(key) => setUploadedKey(key)}
      />
      {uploadedKey ? (
        <div className="space-y-3">
          <Input
            placeholder={t("titlePlaceholder")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
          />
          <Button
            variant="cta"
            className="w-full"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const res = await addPortfolioItemAction({
                key: uploadedKey,
                title: title || undefined,
              });
              setBusy(false);
              if (!res.ok) {
                toast.error(tErr(res.error));
                return;
              }
              toast.success(t("added"));
              setUploadedKey(null);
              setTitle("");
              router.refresh();
            }}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <PlusCircle className="size-4" />}
            {t("save")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
