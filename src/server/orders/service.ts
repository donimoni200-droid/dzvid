import type { Prisma, Order, OrderStatus } from "@prisma/client";

import { formatDZD } from "@/lib/formatting";
import { db } from "@/server/db";
import { assertEntriesSumToZero } from "@/server/ledger";
import {
  ledgerEntriesForOrderCompletion,
  ledgerEntriesForOrderFunding,
  ledgerEntriesForDisputeSplit,
  ledgerEntriesForRefund,
} from "@/server/ledger";
import { notify } from "@/server/notifications";
import { assertTransition } from "@/server/orders/state-machine";

/**
 * Order lifecycle effects. Every function receives the Prisma transaction
 * client so the status change, ledger entries and history land in ONE
 * transaction — money and state can never drift apart.
 *
 * The pattern for every transition:
 *   1. assertTransition(from, to)  — illegal transitions throw
 *   2. write ledger entries         — balanced double-entry movements
 *   3. update the Order row
 *   4. write OrderStatusHistory
 *   5. notify both parties (in-app + email)
 */

type Tx = Prisma.TransactionClient;

type OrderWithParties = Order & {
  brandProfile: { userId: string; companyName: string };
  creatorProfile: { userId: string; displayName: string };
};

export async function recordStatusChange(
  tx: Tx,
  params: {
    orderId: string;
    from: OrderStatus | null;
    to: OrderStatus;
    actorUserId?: string;
    note?: string;
  },
): Promise<void> {
  await tx.orderStatusHistory.create({
    data: {
      orderId: params.orderId,
      fromStatus: params.from ?? null,
      toStatus: params.to,
      actorUserId: params.actorUserId ?? null,
      note: params.note ?? null,
    },
  });
}

/** Webhook: payment PAID → order funded and escrowed. */
export async function fundOrder(tx: Tx, order: OrderWithParties): Promise<void> {
  assertTransition(order.status, "FUNDED");

  const funding = ledgerEntriesForOrderFunding(order);
  assertEntriesSumToZero(funding);
  await tx.ledgerEntry.createMany({
    data: funding.map((e) => ({ ...e, orderId: order.id })),
  });

  const dueAt = new Date(Date.now() + order.deadlineDays * 86_400_000);
  await tx.order.update({
    where: { id: order.id },
    data: {
      status: "FUNDED",
      dueAt,
    },
  });

  await recordStatusChange(tx, {
    orderId: order.id,
    from: "PENDING_PAYMENT",
    to: "FUNDED",
    note: `Escrow ${formatDZD(order.total)}`,
  });

  await notify({
    userId: order.creatorProfile.userId,
    type: "order.funded",
    key: "orderFunded",
    params: { code: order.code, amount: formatDZD(order.creatorEarnings) },
    link: `/creator/orders/${order.id}`,
    email: true,
  });
  await notify({
    userId: order.brandProfile.userId,
    type: "order.funded",
    key: "paymentConfirmed",
    params: { code: order.code },
    link: `/brand/orders/${order.id}`,
  });
}

/** Brand ships the product (FUNDED → AWAITING_SHIPMENT is implicit: set tracking). */
export async function markOrderShipped(
  tx: Tx,
  order: OrderWithParties,
  params: { shippingCompany: string; trackingNumber: string },
): Promise<void> {
  await tx.order.update({
    where: { id: order.id },
    data: {
      status: "AWAITING_SHIPMENT",
      shippingCompany: params.shippingCompany,
      trackingNumber: params.trackingNumber,
    },
  });
  await recordStatusChange(tx, {
    orderId: order.id,
    from: order.status,
    to: "AWAITING_SHIPMENT",
    note: `${params.shippingCompany} · ${params.trackingNumber}`,
  });
  await notify({
    userId: order.creatorProfile.userId,
    type: "order.shipped",
    key: "orderShipped",
    params: {
      code: order.code,
      company: params.shippingCompany,
      tracking: params.trackingNumber,
    },
    link: `/creator/orders/${order.id}`,
    email: true,
  });
}

/** Creator marks the product received / starts working. */
export async function startOrder(
  tx: Tx,
  order: OrderWithParties,
  actorUserId: string,
): Promise<void> {
  assertTransition(order.status, "IN_PROGRESS");
  await tx.order.update({
    where: { id: order.id },
    data: { status: "IN_PROGRESS" },
  });
  await recordStatusChange(tx, {
    orderId: order.id,
    from: order.status,
    to: "IN_PROGRESS",
    actorUserId,
  });
  await notify({
    userId: order.brandProfile.userId,
    type: "order.started",
    key: "orderStarted",
    params: { code: order.code },
    link: `/brand/orders/${order.id}`,
  });
}

/** Creator submitted a video version → SUBMITTED. */
export async function markOrderSubmitted(
  tx: Tx,
  order: OrderWithParties,
  params: { version: number; note?: string },
): Promise<void> {
  assertTransition(order.status, "SUBMITTED");
  const settings = await tx.platformSetting.findUnique({ where: { id: "main" } });
  const autoDays = settings?.autoApproveDays ?? 5;

  await tx.order.update({
    where: { id: order.id },
    data: {
      status: "SUBMITTED",
      submittedAt: new Date(),
      autoApproveAt: new Date(Date.now() + autoDays * 86_400_000),
    },
  });
  await recordStatusChange(tx, {
    orderId: order.id,
    from: order.status,
    to: "SUBMITTED",
    note: params.note ? `v${params.version}: ${params.note}` : `v${params.version}`,
  });
  await notify({
    userId: order.brandProfile.userId,
    type: "order.submitted",
    key: "orderSubmitted",
    params: { code: order.code, version: params.version },
    link: `/brand/orders/${order.id}`,
    email: true,
  });
}

/** Brand requested a revision → REVISION_REQUESTED (budget already checked). */
export async function markRevisionRequested(
  tx: Tx,
  order: OrderWithParties,
  params: { feedback: string; version: number },
): Promise<void> {
  assertTransition(order.status, "REVISION_REQUESTED");
  await tx.order.update({
    where: { id: order.id },
    data: { status: "REVISION_REQUESTED" },
  });
  await tx.submission.update({
    where: { orderId_version: { orderId: order.id, version: params.version } },
    data: { status: "REVISION_REQUESTED", feedback: params.feedback },
  });
  await tx.order.update({
    where: { id: order.id },
    data: { revisionCount: { increment: 1 } },
  });
  await recordStatusChange(tx, {
    orderId: order.id,
    from: order.status,
    to: "REVISION_REQUESTED",
    note: params.feedback,
  });
  await notify({
    userId: order.creatorProfile.userId,
    type: "order.revision",
    key: "orderRevision",
    params: { code: order.code },
    link: `/creator/orders/${order.id}`,
    email: true,
  });
}

/** Brand approved the submission → APPROVED. */
export async function markOrderApproved(
  tx: Tx,
  order: OrderWithParties,
  actorUserId: string,
  params: { version: number },
): Promise<void> {
  assertTransition(order.status, "APPROVED");
  await tx.order.update({
    where: { id: order.id },
    data: { status: "APPROVED", approvedAt: new Date() },
  });
  await tx.submission.update({
    where: { orderId_version: { orderId: order.id, version: params.version } },
    data: { status: "APPROVED" },
  });
  await recordStatusChange(tx, {
    orderId: order.id,
    from: order.status,
    to: "APPROVED",
    actorUserId,
  });
  await notify({
    userId: order.creatorProfile.userId,
    type: "order.approved",
    key: "orderApproved",
    params: { code: order.code },
    link: `/creator/orders/${order.id}`,
  });
}

/**
 * APPROVED → COMPLETED: release the escrow (creator earnings credited,
 * platform revenue collected) and invite the brand to review.
 * `split` is used by dispute resolution with a partial creator share.
 */
export async function completeOrder(
  tx: Tx,
  order: OrderWithParties,
  params: { auto?: boolean; actorUserId?: string } = {},
): Promise<void> {
  assertTransition(order.status, "COMPLETED");

  const entries = ledgerEntriesForOrderCompletion(order);
  assertEntriesSumToZero(entries);
  await tx.ledgerEntry.createMany({
    data: entries.map((e) => ({ ...e, orderId: order.id })),
  });

  await tx.order.update({
    where: { id: order.id },
    data: { status: "COMPLETED" },
  });
  await tx.creatorProfile.update({
    where: { id: order.creatorProfileId },
    data: { completedOrders: { increment: 1 } },
  });
  await recordStatusChange(tx, {
    orderId: order.id,
    from: order.status,
    to: "COMPLETED",
    actorUserId: params.actorUserId,
    note: params.auto ? "auto" : undefined,
  });

  await notify({
    userId: order.creatorProfile.userId,
    type: params.auto ? "order.auto_approved" : "order.completed",
    key: params.auto ? "orderAutoApproved" : "orderCompleted",
    params: { code: order.code, amount: formatDZD(order.creatorEarnings) },
    link: `/creator/orders/${order.id}`,
    email: true,
  });
  await notify({
    userId: order.brandProfile.userId,
    type: "order.completed",
    key: "orderCompletedBrand",
    params: { code: order.code },
    link: `/brand/orders/${order.id}`,
    email: true,
  });
}

/** Cancel (with refund when escrowed) — used by both sides and by the cron expiry. */
export async function cancelOrder(
  tx: Tx,
  order: OrderWithParties,
  params: { reason: string; actorUserId?: string },
): Promise<void> {
  assertTransition(order.status, "CANCELLED");

  const escrowed = order.status !== "PENDING_PAYMENT";
  if (escrowed) {
    const refund = ledgerEntriesForRefund(order, params.reason);
    assertEntriesSumToZero(refund);
    await tx.ledgerEntry.createMany({
      data: refund.map((e) => ({ ...e, orderId: order.id })),
    });
  }

  await tx.order.update({
    where: { id: order.id },
    data: { status: "CANCELLED", cancelReason: params.reason },
  });
  await recordStatusChange(tx, {
    orderId: order.id,
    from: order.status,
    to: "CANCELLED",
    actorUserId: params.actorUserId,
    note: params.reason,
  });

  await notify({
    userId: order.brandProfile.userId,
    type: "order.cancelled",
    key: "orderCancelledBrand",
    params: { code: order.code, reason: params.reason },
    link: `/brand/orders/${order.id}`,
    email: true,
  });
  await notify({
    userId: order.creatorProfile.userId,
    type: "order.cancelled",
    key: "orderCancelledCreator",
    params: { code: order.code, reason: params.reason },
    link: `/creator/orders/${order.id}`,
    email: true,
  });
}

/** Either party opened a dispute → DISPUTED (funds stay in escrow). */
export async function openDispute(
  tx: Tx,
  order: OrderWithParties,
  params: { reason: string; openedByUserId: string },
): Promise<string> {
  assertTransition(order.status, "DISPUTED");
  const dispute = await tx.dispute.create({
    data: {
      orderId: order.id,
      openedByUserId: params.openedByUserId,
      reason: params.reason,
      status: "OPEN",
    },
  });
  await tx.order.update({
    where: { id: order.id },
    data: { status: "DISPUTED" },
  });
  await recordStatusChange(tx, {
    orderId: order.id,
    from: order.status,
    to: "DISPUTED",
    actorUserId: params.openedByUserId,
    note: params.reason,
  });
  await notify({
    userId: order.brandProfile.userId,
    type: "order.disputed",
    key: "orderDisputed",
    params: { code: order.code },
    link: `/brand/orders/${order.id}`,
    email: true,
  });
  await notify({
    userId: order.creatorProfile.userId,
    type: "order.disputed",
    key: "orderDisputed",
    params: { code: order.code },
    link: `/creator/orders/${order.id}`,
    email: true,
  });
  return dispute.id;
}

/** Admin resolved a dispute: creator / brand / split. */
export async function resolveDispute(
  tx: Tx,
  order: OrderWithParties,
  disputeId: string,
  params: {
    resolution: "RESOLVED_CREATOR" | "RESOLVED_BRAND" | "RESOLVED_SPLIT";
    creatorShare?: number;
    adminUserId: string;
    note: string;
  },
): Promise<void> {
  if (params.resolution === "RESOLVED_CREATOR") {
    await completeOrder(tx, order, { actorUserId: params.adminUserId });
  } else if (params.resolution === "RESOLVED_BRAND") {
    await cancelOrder(tx, order, {
      reason: params.note,
      actorUserId: params.adminUserId,
    });
  } else {
    const share =
      params.creatorShare !== undefined && params.creatorShare >= 0
        ? Math.min(params.creatorShare, order.creatorEarnings)
        : Math.round(order.creatorEarnings / 2);
    const entries = ledgerEntriesForDisputeSplit({
      order,
      creatorProfileId: order.creatorProfileId,
      creatorShare: share,
    });
    assertEntriesSumToZero(entries);
    await tx.ledgerEntry.createMany({
      data: entries.map((e) => ({ ...e, orderId: order.id })),
    });
    await tx.order.update({
      where: { id: order.id },
      data: { status: "COMPLETED" },
    });
    await recordStatusChange(tx, {
      orderId: order.id,
      from: order.status,
      to: "COMPLETED",
      actorUserId: params.adminUserId,
      note: params.note,
    });
    await notify({
      userId: order.creatorProfile.userId,
      type: "dispute.resolved",
      key: "disputeResolved",
      params: { code: order.code, amount: formatDZD(share) },
      link: `/creator/orders/${order.id}`,
      email: true,
    });
    await notify({
      userId: order.brandProfile.userId,
      type: "dispute.resolved",
      key: "disputeResolvedBrand",
      params: { code: order.code },
      link: `/brand/orders/${order.id}`,
      email: true,
    });
  }

  await tx.dispute.update({
    where: { id: disputeId },
    data: {
      status: params.resolution,
      resolutionNote: params.note,
      creatorShare: params.resolution === "RESOLVED_SPLIT" ? params.creatorShare : null,
      resolvedAt: new Date(),
    },
  });
}

/** Used by pages to preload a full order with parties in one query. */
export function findOrderForUser(orderId: string) {
  return db.order.findUnique({
    where: { id: orderId },
    include: {
      brandProfile: { include: { user: { select: { id: true } } } },
      creatorProfile: { include: { user: { select: { id: true } } } },
      brief: { select: { id: true, title: true, shipsProduct: true, deliverables: true } },
      submissions: true,
      payments: true,
      statusHistory: { orderBy: { createdAt: "asc" } },
      review: true,
      conversation: true,
      disputes: { orderBy: { createdAt: "desc" } },
    },
  });
}
