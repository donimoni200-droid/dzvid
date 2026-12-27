import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { XCircle } from "lucide-react";

import { db } from "@/server/db";
import { auth } from "@/server/auth";
import { formatDZD } from "@/lib/formatting";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("payments");
  return { title: t("failureTitle") };
}

export default async function PaymentFailurePage({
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
      <XCircle className="text-destructive mx-auto size-16" />
      <h1 className="mt-4 text-2xl font-extrabold">{t("failedTitle")}</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        {t("failedBody", { code: order.code, amount: formatDZD(order.total) })}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href={`/brand/orders/${order.id}`}
          className="bg-cta text-cta-foreground rounded-xl px-5 py-2.5 text-sm font-bold"
        >
          {t("retryPayment")}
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
