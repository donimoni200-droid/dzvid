"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Rocket } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { joinProgramAction } from "@/server/actions/programs";
import { useI18nError } from "@/lib/form-errors";

/** Trybe-style one-tap join: creator gets a unique promo code immediately. */
export function JoinProgramButton({ programId }: { programId: string }) {
  const t = useTranslations("programs.join");
  const tErr = useI18nError();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <Button
      variant="cta"
      size="lg"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const res = await joinProgramAction(programId);
        setBusy(false);
        if (!res.ok) {
          toast.error(tErr(res.error));
          return;
        }
        toast.success(t("joined"));
        router.push(`/creator/programs/${programId}`);
        router.refresh();
      }}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <Rocket className="size-4" />}
      {t("join")}
    </Button>
  );
}
