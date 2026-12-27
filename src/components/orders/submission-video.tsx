"use client";

import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";

import { StatusBadge } from "@/components/shared/status-badge";

/**
 * Video player block for a submission version.
 * Before approval the viewer sees the WATERMARKED preview (the original is
 * only exposed after the order completes). Processing status shows a
 * placeholder until the worker finishes.
 */
export function SubmissionVideo({
  version,
  status,
  processingStatus,
  previewUrl,
  videoUrl,
  thumbnailUrl,
  originalAvailable,
}: {
  version: number;
  status: string;
  processingStatus: string;
  previewUrl: string | null;
  videoUrl: string | null;
  thumbnailUrl: string | null;
  originalAvailable: boolean;
}) {
  const t = useTranslations("orders.video");
  const tStatus = useTranslations("statuses");

  const src = originalAvailable
    ? (videoUrl ?? previewUrl)
    : (previewUrl ?? videoUrl);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold">v{version}</p>
        <div className="flex items-center gap-2">
          <StatusBadge status={status} label={tStatus(`submission.${status}`)} />
          <StatusBadge
            status={processingStatus}
            label={tStatus(`processing.${processingStatus}`)}
          />
        </div>
      </div>
      {processingStatus === "READY" && src ? (
        <video
          controls
          preload="metadata"
          poster={thumbnailUrl ?? undefined}
          src={src}
          className="bg-muted aspect-[9/16] max-h-[520px] w-full rounded-xl object-contain"
        />
      ) : (
        <div className="bg-muted text-muted-foreground flex aspect-[9/16] max-h-[520px] w-full flex-col items-center justify-center gap-2 rounded-xl text-sm">
          {processingStatus === "UPLOADED" || processingStatus === "PROCESSING" ? (
            <>
              <Loader2 className="size-6 animate-spin" />
              {t("processing")}
            </>
          ) : (
            t("unavailable")
          )}
        </div>
      )}
      {!originalAvailable && src ? (
        <p className="text-muted-foreground text-xs">{t("watermarkNote")}</p>
      ) : null}
    </div>
  );
}
