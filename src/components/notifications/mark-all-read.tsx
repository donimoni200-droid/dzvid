"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, CheckCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { markAllNotificationsReadAction } from "@/server/actions/notifications";

export function MarkAllRead({ label }: { label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await markAllNotificationsReadAction();
        setBusy(false);
        toast.success(label);
        router.refresh();
      }}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCheck className="size-4" />}
      {label}
    </Button>
  );
}
