"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, UploadCloud } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";

/**
 * Universal file uploader.
 *
 * 1. The caller passes `requestTicket` — a server action returning an
 *    upload ticket (mode: "presigned" | "direct", key, uploadUrl, method).
 * 2. The file is uploaded straight from the browser:
 *    - presigned → PUT to the R2 URL
 *    - direct    → POST multipart to /api/uploads/direct (dev/local storage)
 * 3. `onUploaded(key)` fires with the storage key; the parent then calls the
 *    matching finalize action.
 */

export interface UploadTicketData {
  mode: "presigned" | "direct";
  key: string;
  uploadUrl: string;
  method: "PUT" | "POST";
}

export function FileUpload({
  accept,
  label,
  hint,
  requestTicket,
  onUploaded,
  className,
}: {
  accept: string;
  label: string;
  hint?: string;
  requestTicket: (file: File) => Promise<
    { ok: true; data?: UploadTicketData } | { ok: false; error: string }
  >;
  onUploaded: (key: string) => void;
  className?: string;
}) {
  const t = useTranslations("uploads");
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFile = useCallback(
    async (file: File) => {
      setBusy(true);
      setProgress(5);
      try {
        const ticket = await requestTicket(file);
        if (!ticket.ok || !ticket.data) {
          toast.error(ticket.ok ? t("uploadFailed") : t("errors." + ticket.error));
          return;
        }
        setProgress(25);

        if (ticket.data.mode === "presigned") {
          const res = await fetch(ticket.data.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": file.type || "application/octet-stream" },
            body: file,
          });
          if (!res.ok) {
            toast.error(t("uploadFailed"));
            return;
          }
        } else {
          const form = new FormData();
          form.append("key", ticket.data.key);
          form.append("file", file);
          const res = await fetch(ticket.data.uploadUrl, { method: "POST", body: form });
          if (!res.ok) {
            toast.error(t("uploadFailed"));
            return;
          }
        }
        setProgress(100);
        onUploaded(ticket.data.key);
        toast.success(t("uploadDone"));
      } catch {
        toast.error(t("uploadFailed"));
      } finally {
        setBusy(false);
        setTimeout(() => setProgress(0), 800);
      }
    },
    [requestTicket, onUploaded, t],
  );

  return (
    <div className={cn("w-full", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="border-input bg-muted/40 hover:border-primary/50 hover:bg-accent/50 flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors disabled:opacity-60"
      >
        {busy ? (
          <Loader2 className="text-primary size-8 animate-spin" />
        ) : (
          <UploadCloud className="text-primary size-8" />
        )}
        <span className="text-sm font-semibold">{busy ? t("uploading") : label}</span>
        {hint ? <span className="text-muted-foreground text-xs">{hint}</span> : null}
      </button>
      {progress > 0 ? (
        <div className="bg-muted mt-2 h-1.5 overflow-hidden rounded-full">
          <div
            className="bg-primary h-full transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}
