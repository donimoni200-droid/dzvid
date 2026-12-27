import type { Prisma } from "@prisma/client";

import { db } from "@/server/db";
import { verifyChargilySignature } from "@/server/chargily";
import { assertEntriesSumToZero } from "@/server/ledger";
import { ledgerEntriesForProgramTopup } from "@/server/programs/commission";
import { fundOrder } from "@/server/orders/service";
import { formatDZD } from "@/lib/formatting";

/**
 * Chargily Pay V2 webhook — the ONLY place money becomes real.
 *
 *   • The RAW request body is read before anything else; the `signature`
 *     header must be the HMAC-SHA256 hex digest of that raw body, verified
 *     with a timing-safe comparison. Invalid → 403.
 *   • Checkouts are matched on the provider checkout id (Payment row was
 *     created before redirecting the user).
 *   • Processing is IDEMPOTENT: a webhook that arrives twice (or after the
 *     success-page polling) finds the payment already settled and exits.
 *   • Order funding and program top-ups write balanced ledger entries in
 *     the same transaction as the state change.
 */

interface ChargilyWebhookBody {
  event?: string;
  data?: {
    id?: string;
    status?: string;
    payment_method?: { type?: string } | string;
    [key: string]: unknown;
  };
}

function mapPaymentMethod(raw: unknown): "EDAHABIA" | "CIB" | null {
  const type = typeof raw === "string" ? raw : (raw as { type?: string })?.type;
  if (type === "EDAHABIA") return "EDAHABIA";
  if (type === "CIB") return "CIB";
  return null;
}

export async function POST(req: Request): Promise<Response> {
  const rawBody = await req.text();
  const signature = req.headers.get("signature");

  if (!verifyChargilySignature(rawBody, signature)) {
    return new Response("Invalid signature", { status: 403 });
  }

  let body: ChargilyWebhookBody;
  try {
    body = JSON.parse(rawBody) as ChargilyWebhookBody;
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const checkoutId = body.data?.id;
  const event = (body.event ?? "").toLowerCase(); // checkout.paid | failed | canceled | expired
  if (!checkoutId) return Response.json({ ok: true });

  const payment = await db.payment.findUnique({
    where: { providerCheckoutId: checkoutId },
    include: {
      order: {
        include: {
          brandProfile: { select: { userId: true, companyName: true } },
          creatorProfile: { select: { userId: true, displayName: true } },
        },
      },
      program: { select: { id: true, title: true } },
    },
  });
  if (!payment) return Response.json({ ok: true }); // unknown checkout — acknowledge

  // Idempotency: never process the same outcome twice.
  if (payment.status !== "PENDING") return Response.json({ ok: true });

  const rawPayload = body as unknown as Prisma.InputJsonValue;
  const method = mapPaymentMethod(body.data?.payment_method);

  if (event === "checkout.paid") {
    if (payment.orderId && payment.order) {
      const order = payment.order;
      await db.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "PAID", paidAt: new Date(), paymentMethod: method, rawPayload },
        });
        await fundOrder(tx, order);
      });
    } else if (payment.programId && payment.program) {
      const program = payment.program;
      const entries = ledgerEntriesForProgramTopup(program, payment.amount);
      assertEntriesSumToZero(entries);
      await db.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "PAID", paidAt: new Date(), paymentMethod: method, rawPayload },
        });
        await tx.ledgerEntry.createMany({
          data: entries.map((e) => ({ ...e, programId: program.id })),
        });
        await tx.program.update({
          where: { id: program.id },
          data: { depositedTotal: { increment: payment.amount } },
        });
      });
    }
    console.log(
      `[chargily] PAID ${formatDZD(payment.amount)} checkout=${checkoutId} order=${payment.orderId ?? "-"} program=${payment.programId ?? "-"}`,
    );
  } else {
    const status =
      event === "checkout.failed"
        ? "FAILED"
        : event === "checkout.canceled"
          ? "CANCELED"
          : event === "checkout.expired"
            ? "EXPIRED"
            : null;
    if (status) {
      await db.payment.update({
        where: { id: payment.id },
        data: { status, rawPayload },
      });
    }
  }

  return Response.json({ ok: true });
}
