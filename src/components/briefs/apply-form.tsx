"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { applicationSchema, type ApplicationInput } from "@/lib/schemas";
import { applyToBriefAction } from "@/server/actions/briefs";
import { useI18nError } from "@/lib/form-errors";

export function ApplyForm({
  briefId,
  suggestedPrice,
}: {
  briefId: string;
  suggestedPrice: number;
}) {
  const t = useTranslations("briefs.apply");
  const tErr = useI18nError();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ApplicationInput>({
    resolver: zodResolver(applicationSchema),
    defaultValues: { briefId, message: "", proposedPrice: suggestedPrice },
  });

  return (
    <form
      className="space-y-4"
      onSubmit={handleSubmit(async (values) => {
        setServerError(null);
        const res = await applyToBriefAction(values);
        if (!res.ok) {
          setServerError(tErr(res.error));
          return;
        }
        toast.success(t("done"));
        router.push("/creator/applications");
        router.refresh();
      })}
    >
      <div className="space-y-2">
        <Label htmlFor="message">{t("message")}</Label>
        <Textarea
          id="message"
          rows={4}
          placeholder={t("messagePlaceholder")}
          {...register("message")}
        />
        {errors.message ? (
          <p className="text-destructive text-sm">{tErr(errors.message.message ?? "")}</p>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="proposedPrice">{t("price")}</Label>
        <Input
          id="proposedPrice"
          type="number"
          dir="ltr"
          min={500}
          step={100}
          {...register("proposedPrice")}
        />
        {errors.proposedPrice ? (
          <p className="text-destructive text-sm">{tErr(errors.proposedPrice.message ?? "")}</p>
        ) : null}
      </div>
      {serverError ? (
        <p className="bg-destructive/10 text-destructive rounded-xl px-4 py-3 text-sm font-medium">
          {serverError}
        </p>
      ) : null}
      <Button type="submit" variant="cta" className="w-full" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        {t("submit")}
      </Button>
    </form>
  );
}
