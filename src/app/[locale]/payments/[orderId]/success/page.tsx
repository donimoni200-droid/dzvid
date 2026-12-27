import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CheckCircle2, Hourglass, XCircle } from "lucide-react";

import { db } from "@/server/db";
import { auth } from "@/server/auth";
import { formatDZD } from "@/lib/formatting";
import { PaymentStatusPoller } from "@/components/payments/status-poller";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("payments");
  return { title: t("successTitle") };
}

/**
 * Chargily redirects here after payment. The page NEVER trusts the redirect:
 * it shows "confirming…" and polls the order status until the webhook lands
 * (the poller calls /api/payments/{orderId}/status).
 */
export default async function PaymentSuccessPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const session = await auth();
  const t = await getTranslations("payments");

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { brandProfile: { select: { userId: true } } },
  });
  if (!order || !session?.user?.id || order.brandProfile.userId !== session.user.id) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-16 text-center">
      {order.status === "FUNDED" ? (
        <>
          <CheckCircle2 className="text-emerald-600 mx-auto size-16" />
          <h1 className="mt-4 text-2xl font-extrabold">{t("paidTitle")}</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            {t("paidBody", { code: order.code, amount: formatDZD(order.total) })}
          </p>
        </>
      ) : (
        <>
          <Hourglass className="text-cta mx-auto size-16 animate-pulse" />
          <h1 className="mt-4 text-2xl font-extrabold">{t("confirmingTitle")}</h1>
          <p className="text-muted-foreground mt-2 text-sm">{t("confirmingBody")}</p>
          <PaymentStatusPoller orderId={order.id} />
        </>
      )}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href={`/brand/orders/${order.id}`}
          className="bg-primary text-primary-foreground rounded-xl px-5 py-2.5 text-sm font-bold"
        >
          {t("viewOrder")}
        </Link>
        <Link
          href="/brand/dashboard"
          className="border-border text-foreground rounded-xl border px-5 py-2.5 text-sm font-bold"
        >
          {t("toDashboard")}
        </Link>
      </div>
    </div>
  );
}
