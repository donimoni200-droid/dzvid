import { formatDZD } from "@/lib/formatting";
import { db } from "@/server/db";
import {
  completeOrder,
  cancelOrder,
  markOrderApproved,
} from "@/server/orders/service";

/**
 * Periodic maintenance (called by /api/cron/tick every 15 minutes,
 * protected by CRON_SECRET — see README for the systemd/caddy timer).
 *
 *   1. Auto-approve: SUBMITTED orders whose autoApproveAt has passed are
 *      approved then completed, releasing the creator's earnings.
 *   2. Payment expiry: PENDING_PAYMENT orders with a checkout still PENDING
 *      after 24h are cancelled and their payment marked EXPIRED.
 */

export interface CronReport {
  autoApproved: number;
  expiredPayments: number;
}

export async function runCronTick(): Promise<CronReport> {
  const report: CronReport = { autoApproved: 0, expiredPayments: 0 };

  // 1 ── Auto-approve overdue submissions.
  const overdue = await db.order.findMany({
    where: {
      status: "SUBMITTED",
      autoApproveAt: { lte: new Date() },
    },
    include: {
      brandProfile: { include: { user: { select: { id: true } } } },
      creatorProfile: { include: { user: { select: { id: true } } } },
    },
    take: 50,
  });

  for (const order of overdue) {
    const latest = await db.submission.findFirst({
      where: { orderId: order.id },
      orderBy: { version: "desc" },
    });
    await db.$transaction(async (tx) => {
      await markOrderApproved(tx, order, "system", {
        version: latest?.version ?? 1,
      });
      const fresh = { ...order, status: "APPROVED" as const };
      await completeOrder(tx, fresh, { auto: true });
    });
    report.autoApproved += 1;
  }

  // 2 ── Expire stale checkouts (24h).
  const cutoff = new Date(Date.now() - 24 * 3600_000);
  const staleOrders = await db.order.findMany({
    where: {
      status: "PENDING_PAYMENT",
      createdAt: { lte: cutoff },
      payments: { some: { status: "PENDING" } },
    },
    include: {
      brandProfile: { include: { user: { select: { id: true } } } },
      creatorProfile: { include: { user: { select: { id: true } } } },
      payments: true,
    },
    take: 50,
  });

  for (const order of staleOrders) {
    await db.$transaction(async (tx) => {
      const pending = order.payments.filter((p) => p.status === "PENDING");
      for (const payment of pending) {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "EXPIRED" },
        });
      }
      await cancelOrder(tx, order, {
        reason: "payment_expired",
        actorUserId: "system",
      });
    });
    report.expiredPayments += 1;
    console.log(
      `[cron] expired payment for order ${order.code} (${formatDZD(order.total)})`,
    );
  }

  return report;
}
