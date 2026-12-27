"use server";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { createChargilyCheckout } from "@/server/chargily";

import { fail, success, type ActionResult } from "./helpers";
import { programTopupSchema } from "@/lib/schemas";
import { zodError } from "./helpers";

/**
 * Checkout creation for BOTH flows:
 *   - order payment:  metadata { orderId, paymentId }
 *   - program top-up: metadata { programId, paymentId }
 * The actual money handling happens ONLY in the webhook
 * (/api/webhooks/chargily) when Chargily confirms the payment.
 */

function appUrl(): string {
  return process.env.APP_URL ?? "http://localhost:3000";
}

export async function startOrderCheckoutAction(
  orderId: string,
  method?: "EDAHABIA" | "CIB",
): Promise<ActionResult<{ checkoutUrl: string }>> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      brandProfile: { select: { id: true, userId: true, verificationStatus: true } },
      payments: true,
    },
  });
  if (!order) return fail("form.errors.notFound");
  if (order.brandProfile.userId !== session.user.id) return fail("form.errors.forbidden");
  if (order.status !== "PENDING_PAYMENT") return fail("orders.errors.wrongStatus");
  // Payment protection requires a verified brand (per the terms).
  if (order.brandProfile.verificationStatus !== "VERIFIED") {
    return fail("payments.errors.brandNotVerified");
  }
  if (order.payments.some((p) => p.status === "PENDING")) {
    return fail("payments.errors.checkoutPending");
  }

  const locale = session.user.locale || "ar";
  const base = appUrl();
  const checkout = await createChargilyCheckout({
    amount: order.total,
    description: `DzVid ${order.code}`,
    locale,
    successUrl: `${base}/${locale}/payments/${orderId}/success`,
    failureUrl: `${base}/${locale}/payments/${orderId}/failure`,
    webhookUrl: `${base}/api/webhooks/chargily`,
    metadata: { kind: "order", orderId: order.id },
    paymentMethod: method,
  });

  await db.payment.create({
    data: {
      orderId: order.id,
      provider: "CHARGILY",
      providerCheckoutId: checkout.id,
      amount: order.total,
      status: "PENDING",
    },
  });
  return success({ checkoutUrl: checkout.checkoutUrl });
}

export async function startProgramTopupAction(
  input: unknown,
): Promise<ActionResult<{ checkoutUrl: string }>> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const parsed = programTopupSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const { programId, amount } = parsed.data;

  const program = await db.program.findUnique({
    where: { id: programId },
    include: {
      brandProfile: { select: { id: true, userId: true, verificationStatus: true } },
    },
  });
  if (!program) return fail("form.errors.notFound");
  if (program.brandProfile.userId !== session.user.id) {
    return fail("form.errors.forbidden");
  }
  if (program.status === "CLOSED") return fail("programs.errors.closed");
  if (program.brandProfile.verificationStatus !== "VERIFIED") {
    return fail("payments.errors.brandNotVerified");
  }

  const locale = session.user.locale || "ar";
  const base = appUrl();
  const checkout = await createChargilyCheckout({
    amount,
    description: `DzVid Program "${program.title}"`,
    locale,
    successUrl: `${base}/${locale}/brand/programs/${programId}?topup=success`,
    failureUrl: `${base}/${locale}/brand/programs/${programId}?topup=failure`,
    webhookUrl: `${base}/api/webhooks/chargily`,
    metadata: { kind: "program", programId: program.id },
    paymentMethod: undefined,
  });

  await db.payment.create({
    data: {
      programId: program.id,
      provider: "CHARGILY",
      providerCheckoutId: checkout.id,
      amount,
      status: "PENDING",
    },
  });
  return success({ checkoutUrl: checkout.checkoutUrl });
}
