import { randomBytes } from "crypto";

import type {
  LedgerDraft,
} from "@/server/ledger";
import type { ProgramCommissionType } from "@prisma/client";

/**
 * Program commission rules (Trybe-style performance programs).
 *
 *  FLAT_PER_SALE     commission = commissionValue × quantity   (DZD per sale)
 *  PERCENT_OF_PRODUCT commission = round(saleAmount × commissionValue / 100)
 *
 *  platformFee = round(commission × program.platformCommissionPercent / 100)
 *  creatorNet  = commission − platformFee
 *
 * A sale can only be confirmed while the program still holds enough funds:
 *  available = depositedTotal − commissionsPaidTotal − refundsTotal
 */

export interface ProgramRuleSnapshot {
  commissionType: ProgramCommissionType;
  commissionValue: number;
  platformCommissionPercent: number;
}

export interface ProgramCommissionBreakdown {
  commission: number;
  platformFee: number;
  creatorNet: number;
}

function assertPositiveInt(value: number, name: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer (DZD)`);
  }
}

export function calcProgramCommission(
  rule: ProgramRuleSnapshot,
  saleAmount: number,
  quantity: number,
): ProgramCommissionBreakdown {
  assertPositiveInt(saleAmount, "saleAmount");
  assertPositiveInt(quantity, "quantity");
  if (
    !Number.isInteger(rule.platformCommissionPercent) ||
    rule.platformCommissionPercent < 0 ||
    rule.platformCommissionPercent >= 100
  ) {
    throw new Error("programCommissionPercent must be an integer in [0, 100)");
  }

  let commission: number;
  if (rule.commissionType === "FLAT_PER_SALE") {
    assertPositiveInt(rule.commissionValue, "commissionValue");
    commission = rule.commissionValue * quantity;
  } else {
    if (
      !Number.isInteger(rule.commissionValue) ||
      rule.commissionValue <= 0 ||
      rule.commissionValue >= 100
    ) {
      throw new Error("commissionValue (%) must be an integer in (0, 100)");
    }
    commission = Math.round((saleAmount * rule.commissionValue) / 100);
  }

  if (commission <= 0) {
    throw new Error("Commission must be positive");
  }
  const platformFee = Math.round(
    (commission * rule.platformCommissionPercent) / 100,
  );
  const creatorNet = commission - platformFee;
  if (creatorNet <= 0) {
    throw new Error("Creator commission share must be positive");
  }
  return { commission, platformFee, creatorNet };
}

/** Funds still available for future commissions on a program. */
export function programAvailableBalance(program: {
  depositedTotal: number;
  commissionsPaidTotal: number;
  refundsTotal: number;
}): number {
  return program.depositedTotal - program.commissionsPaidTotal - program.refundsTotal;
}

// ─── Ledger builders (always sum to 0, see src/server/ledger.ts) ─────────────

/** Program top-up paid: BRAND_PAYMENTS −amount / ESCROW +amount */
export function ledgerEntriesForProgramTopup(program: {
  id: string;
  title: string;
}, amount: number): LedgerDraft[] {
  return [
    {
      account: "BRAND_PAYMENTS",
      amount: -amount,
      description: `Program top-up for "${program.title}"`,
      programId: program.id,
    },
    {
      account: "ESCROW",
      amount,
      description: `Program funds held for "${program.title}"`,
      programId: program.id,
    },
  ];
}

/** Sale confirmed: ESCROW → CREATOR_BALANCE (creatorNet) + PLATFORM_REVENUE (fee) */
export function ledgerEntriesForProgramSale(params: {
  program: { id: string; title: string };
  creatorProfileId: string;
  creatorNet: number;
  platformFee: number;
  promoCode: string;
}): LedgerDraft[] {
  return [
    {
      account: "ESCROW",
      amount: -params.creatorNet,
      description: `Commission paid on program "${params.program.title}" (code ${params.promoCode})`,
      programId: params.program.id,
      creatorProfileId: params.creatorProfileId,
    },
    {
      account: "CREATOR_BALANCE",
      amount: params.creatorNet,
      description: `Commission earned on program "${params.program.title}" (code ${params.promoCode})`,
      programId: params.program.id,
      creatorProfileId: params.creatorProfileId,
    },
    {
      account: "ESCROW",
      amount: -params.platformFee,
      description: `Platform fee on program commission "${params.program.title}"`,
      programId: params.program.id,
    },
    {
      account: "PLATFORM_REVENUE",
      amount: params.platformFee,
      description: `Platform fee on program "${params.program.title}"`,
      programId: params.program.id,
    },
  ];
}

/** Refund of unused program funds to the brand (manual transfer, admin records it). */
export function ledgerEntriesForProgramRefund(params: {
  program: { id: string; title: string };
  amount: number;
  reference?: string;
}): LedgerDraft[] {
  const note = params.reference ? ` (ref: ${params.reference})` : "";
  return [
    {
      account: "ESCROW",
      amount: -params.amount,
      description: `Unused program funds released for "${params.program.title}"${note}`,
      programId: params.program.id,
    },
    {
      account: "REFUNDS",
      amount: params.amount,
      description: `Program refund owed to brand for "${params.program.title}"${note}`,
      programId: params.program.id,
    },
  ];
}

// ─── Promo codes ─────────────────────────────────────────────────────────────

/**
 * Creator promo codes like "7KQM3D" — unambiguous alphabet (no 0/O, 1/I/L),
 * generated on join and unique platform-wide.
 */
const PROMO_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generatePromoCode(): string {
  const bytes = randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += PROMO_ALPHABET[bytes[i] % PROMO_ALPHABET.length];
  }
  return code;
}
