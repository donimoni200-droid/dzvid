import type { LedgerAccount } from "@prisma/client";

/**
 * Double-entry-style, append-only ledger. Entries are NEVER updated or deleted.
 * Every money movement produces exactly 2 (or 4) entries that SUM TO ZERO,
 * and they must always be written inside the same Prisma transaction as the
 * state change that caused them.
 */

export interface LedgerDraft {
  account: LedgerAccount;
  creatorProfileId?: string | null;
  orderId?: string | null;
  payoutRequestId?: string | null;
  programId?: string | null;
  /** Positive = credit, negative = debit. Integer DZD. */
  amount: number;
  description: string;
}

function assertMoney(amount: number, name = "amount"): void {
  if (!Number.isInteger(amount) || amount === 0) {
    throw new Error(`Ledger ${name} must be a non-zero integer (DZD)`);
  }
}

function entry(
  account: LedgerAccount,
  amount: number,
  description: string,
  extra: Partial<Pick<LedgerDraft, "orderId" | "creatorProfileId" | "payoutRequestId">> = {},
): LedgerDraft {
  assertMoney(amount);
  return { account, amount, description, ...extra };
}

/** On payment PAID: BRAND_PAYMENTS −total / ESCROW +total */
export function ledgerEntriesForOrderFunding(
  order: { id: string; code: string; total: number },
): LedgerDraft[] {
  return [
    entry("BRAND_PAYMENTS", -order.total, `Brand payment for order ${order.code}`, { orderId: order.id }),
    entry("ESCROW", order.total, `Escrow hold for order ${order.code}`, { orderId: order.id }),
  ];
}

/**
 * On order COMPLETED:
 *   ESCROW −creatorEarnings / CREATOR_BALANCE +creatorEarnings
 *   ESCROW −(brandFee + platformCommission) / PLATFORM_REVENUE +(same)
 */
export function ledgerEntriesForOrderCompletion(order: {
  id: string;
  code: string;
  creatorProfileId: string;
  creatorEarnings: number;
  brandFee: number;
  platformCommission: number;
}): LedgerDraft[] {
  const platformTake = order.brandFee + order.platformCommission;
  return [
    entry("ESCROW", -order.creatorEarnings, `Earnings released to creator for order ${order.code}`, { orderId: order.id }),
    entry("CREATOR_BALANCE", order.creatorEarnings, `Earnings credited for order ${order.code}`, {
      creatorProfileId: order.creatorProfileId,
      orderId: order.id,
    }),
    entry("ESCROW", -platformTake, `Platform revenue collected for order ${order.code}`, { orderId: order.id }),
    entry("PLATFORM_REVENUE", platformTake, `Revenue for order ${order.code}`, { orderId: order.id }),
  ];
}

/** On cancellation refund: ESCROW −total / REFUNDS +total (the actual refund transfer is done manually by admin). */
export function ledgerEntriesForRefund(
  order: { id: string; code: string; total: number },
  reason?: string,
): LedgerDraft[] {
  const note = reason ? ` (${reason})` : "";
  return [
    entry("ESCROW", -order.total, `Escrow released for refund of order ${order.code}${note}`, { orderId: order.id }),
    entry("REFUNDS", order.total, `Refund owed to brand for order ${order.code}${note}`, { orderId: order.id }),
  ];
}

/** On payout PAID: CREATOR_BALANCE −amount / PAYOUTS +amount */
export function ledgerEntriesForPayoutPaid(params: {
  creatorProfileId: string;
  payoutRequestId: string;
  amount: number;
  reference?: string;
}): LedgerDraft[] {
  const note = params.reference ? ` (ref: ${params.reference})` : "";
  return [
    entry("CREATOR_BALANCE", -params.amount, `Payout paid${note}`, {
      creatorProfileId: params.creatorProfileId,
      payoutRequestId: params.payoutRequestId,
    }),
    entry("PAYOUTS", params.amount, `Payout paid${note}`, { payoutRequestId: params.payoutRequestId }),
  ];
}

/**
 * On dispute SPLIT resolution: creatorShare is credited to the creator balance,
 * the remainder of the escrow is owed back to the brand as a refund.
 * (Full-creator / full-brand resolutions reuse the completion / refund builders.)
 */
export function ledgerEntriesForDisputeSplit(params: {
  order: { id: string; code: string; total: number };
  creatorProfileId: string;
  creatorShare: number;
}): LedgerDraft[] {
  const { order, creatorProfileId, creatorShare } = params;
  if (creatorShare < 0 || creatorShare > order.total) {
    throw new Error("creatorShare must be between 0 and the order total");
  }
  const brandShare = order.total - creatorShare;
  const entries: LedgerDraft[] = [
    entry("ESCROW", -creatorShare, `Dispute split: creator share for order ${order.code}`, { orderId: order.id }),
    entry("CREATOR_BALANCE", creatorShare, `Dispute split: earnings for order ${order.code}`, {
      creatorProfileId,
      orderId: order.id,
    }),
  ];
  if (brandShare > 0) {
    entries.push(
      entry("ESCROW", -brandShare, `Dispute split: refund to brand for order ${order.code}`, { orderId: order.id }),
      entry("REFUNDS", brandShare, `Dispute split: refund owed to brand for order ${order.code}`, { orderId: order.id }),
    );
  }
  return entries;
}

/** Invariant check: a valid ledger movement always sums to zero. */
export function assertEntriesSumToZero(entries: LedgerDraft[]): void {
  const sum = entries.reduce((acc, e) => acc + e.amount, 0);
  if (sum !== 0) {
    throw new Error(`Ledger entries must sum to 0, got ${sum}`);
  }
}
