"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

/** Polls the order status until the Chargily webhook moves it to FUNDED. */
export function PaymentStatusPoller({ orderId }: { orderId: string }) {
  const t = useTranslations("payments");

  const { data, isError } = useQuery({
    queryKey: ["payment-status", orderId],
    queryFn: async () => {
      const res = await fetch(`/api/payments/${orderId}/status`, { cache: "no-store" });
      if (!res.ok) throw new Error("failed");
      return (await res.json()) as { status: string };
    },
    refetchInterval: (query) => (query.state.data?.status === "FUNDED" ? false : 3000),
  });

  if (isError) return null;
  if (data?.status === "FUNDED") {
    return <p className="text-primary mt-4 text-sm font-bold">{t("confirmed")}</p>;
  }
  return (
    <div className="mt-6 flex items-center justify-center gap-1.5">
      <span className="bg-cta size-2 animate-bounce rounded-full [animation-delay:-0.3s]" />
      <span className="bg-cta size-2 animate-bounce rounded-full [animation-delay:-0.15s]" />
      <span className="bg-cta size-2 animate-bounce rounded-full" />
      <span className="sr-only">{t("confirmingBody")}</span>
    </div>
  );
}
