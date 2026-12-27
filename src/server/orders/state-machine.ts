import type { OrderStatus } from "@prisma/client";

/**
 * Order status machine — every allowed transition in one place.
 * Illegal transitions throw OrderTransitionError and are also asserted in
 * Vitest (src/server/orders/__tests__/state-machine.test.ts).
 *
 *   PENDING_PAYMENT → FUNDED | CANCELLED
 *   FUNDED → AWAITING_SHIPMENT | IN_PROGRESS | CANCELLED | DISPUTED
 *   AWAITING_SHIPMENT → IN_PROGRESS | CANCELLED | DISPUTED
 *   IN_PROGRESS → SUBMITTED | CANCELLED | DISPUTED
 *   SUBMITTED → REVISION_REQUESTED | APPROVED | DISPUTED
 *   REVISION_REQUESTED → SUBMITTED | CANCELLED | DISPUTED
 *   APPROVED → COMPLETED | DISPUTED
 *   DISPUTED → COMPLETED | CANCELLED          (admin resolution)
 *   COMPLETED | CANCELLED are terminal
 */

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_PAYMENT: ["FUNDED", "CANCELLED"],
  FUNDED: ["AWAITING_SHIPMENT", "IN_PROGRESS", "CANCELLED", "DISPUTED"],
  AWAITING_SHIPMENT: ["IN_PROGRESS", "CANCELLED", "DISPUTED"],
  IN_PROGRESS: ["SUBMITTED", "CANCELLED", "DISPUTED"],
  SUBMITTED: ["REVISION_REQUESTED", "APPROVED", "DISPUTED"],
  REVISION_REQUESTED: ["SUBMITTED", "CANCELLED", "DISPUTED"],
  APPROVED: ["COMPLETED", "DISPUTED"],
  COMPLETED: [],
  CANCELLED: [],
  DISPUTED: ["COMPLETED", "CANCELLED"],
};

export class OrderTransitionError extends Error {
  constructor(
    public readonly from: OrderStatus,
    public readonly to: OrderStatus,
  ) {
    super(`Illegal order transition: ${from} → ${to}`);
    this.name = "OrderTransitionError";
  }
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransition(from, to)) {
    throw new OrderTransitionError(from, to);
  }
}

/** Statuses in which the creator may upload a new submission version. */
export function canSubmit(status: OrderStatus): boolean {
  return status === "IN_PROGRESS" || status === "REVISION_REQUESTED";
}

/** Dispute can be opened by either side while the order is "active". */
export function canOpenDispute(status: OrderStatus): boolean {
  return [
    "FUNDED",
    "AWAITING_SHIPMENT",
    "IN_PROGRESS",
    "SUBMITTED",
    "REVISION_REQUESTED",
    "APPROVED",
  ].includes(status);
}

/** Revision requests are only possible while budget remains. */
export function canRequestRevision(
  status: OrderStatus,
  revisionCount: number,
  maxRevisions: number,
): boolean {
  return status === "SUBMITTED" && revisionCount < maxRevisions;
}
