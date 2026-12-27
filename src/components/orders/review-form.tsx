"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Star } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { submitReviewAction } from "@/server/actions/orders";
import { useI18nError } from "@/lib/form-errors";

export function ReviewForm({ orderId }: { orderId: string }) {
  const t = useTranslations("orders.review");
  const tErr = useI18nError();
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="bg-card space-y-4 rounded-2xl border p-5 shadow-sm">
      <h3 className="text-base font-bold">{t("title")}</h3>
      <div className="flex items-center gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            aria-label={t("stars", { count: n })}
            className="transition-transform hover:scale-110"
          >
            <Star
              className={cn(
                "size-7",
                n <= rating ? "fill-cta text-cta" : "text-muted-foreground",
              )}
            />
          </button>
        ))}
      </div>
      <Textarea
        rows={3}
        placeholder={t("commentPlaceholder")}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={800}
      />
      <Button
        variant="cta"
        className="w-full"
        disabled={rating === 0 || busy}
        onClick={async () => {
          setBusy(true);
          const res = await submitReviewAction(orderId, {
            rating,
            comment: comment || undefined,
          });
          setBusy(false);
          if (!res.ok) {
            toast.error(tErr(res.error));
            return;
          }
          toast.success(t("done"));
          router.refresh();
        }}
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : t("submit")}
      </Button>
    </div>
  );
}
