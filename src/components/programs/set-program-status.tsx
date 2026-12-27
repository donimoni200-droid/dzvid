"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { setProgramStatusAction } from "@/server/actions/programs";
import { useI18nError } from "@/lib/form-errors";

/** Brand: pause / resume / close a program. */
export function SetProgramStatus({
  programId,
  status,
  labels,
}: {
  programId: string;
  status: string;
  labels: { open: string; paused: string; closed: string };
}) {
  const t = useTranslations("brandPrograms");
  const tErr = useI18nError();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function set(next: "OPEN" | "PAUSED" | "CLOSED") {
    setBusy(true);
    const res = await setProgramStatusAction(programId, next);
    setBusy(false);
    if (!res.ok) {
      toast.error(tErr(res.error));
      return;
    }
    toast.success(t("statusUpdated"));
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {busy ? <Loader2 className="text-muted-foreground size-4 animate-spin" /> : null}
      {status === "OPEN" ? (
        <>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => set("PAUSED")}>
            {labels.paused}
          </Button>
          <Button size="sm" variant="destructive" disabled={busy} onClick={() => set("CLOSED")}>
            {labels.closed}
          </Button>
        </>
      ) : status === "PAUSED" ? (
        <>
          <Button size="sm" variant="default" disabled={busy} onClick={() => set("OPEN")}>
            {labels.open}
          </Button>
          <Button size="sm" variant="destructive" disabled={busy} onClick={() => set("CLOSED")}>
            {labels.closed}
          </Button>
        </>
      ) : null}
    </div>
  );
}
