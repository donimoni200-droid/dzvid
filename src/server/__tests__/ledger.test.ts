import { describe, expect, it } from "vitest";

import {
  assertEntriesSumToZero,
  ledgerEntriesForDisputeSplit,
  ledgerEntriesForOrderCompletion,
  ledgerEntriesForOrderFunding,
  ledgerEntriesForPayoutPaid,
  ledgerEntriesForRefund,
} from "@/server/ledger";
import {
  ledgerEntriesForProgramRefund,
  ledgerEntriesForProgramSale,
  ledgerEntriesForProgramTopup,
} from "@/server/programs/commission";

const order = {
  id: "order-1",
  code: "ORD-24A7K9",
  total: 16800,
  subtotal: 16000,
  brandFee: 800,
  platformCommission: 2400,
  creatorEarnings: 13600,
  creatorProfileId: "creator-1",
};

describe("order ledger builders", () => {
  it("funding: BRAND_PAYMENTS −total / ESCROW +total", () => {
    const entries = ledgerEntriesForOrderFunding(order);
    assertEntriesSumToZero(entries);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ account: "BRAND_PAYMENTS", amount: -16800 });
    expect(entries[1]).toMatchObject({ account: "ESCROW", amount: 16800 });
  });

  it("completion: escrow → creator balance + platform revenue", () => {
    const entries = ledgerEntriesForOrderCompletion(order);
    assertEntriesSumToZero(entries);
    expect(entries).toHaveLength(4);
    const sum = (account: string) =>
      entries.filter((e) => e.account === account).reduce((a, e) => a + e.amount, 0);
    expect(sum("CREATOR_BALANCE")).toBe(13600);
    expect(sum("PLATFORM_REVENUE")).toBe(3200);
    expect(sum("ESCROW")).toBe(-16800);
  });

  it("refund: escrow → refunds owed to brand", () => {
    const entries = ledgerEntriesForRefund(order, "no show");
    assertEntriesSumToZero(entries);
    expect(entries[1]).toMatchObject({ account: "REFUNDS", amount: 16800 });
  });

  it("payout paid: creator balance → payouts", () => {
    const entries = ledgerEntriesForPayoutPaid({
      creatorProfileId: "creator-1",
      payoutRequestId: "payout-1",
      amount: 5000,
      reference: "CCP-123",
    });
    assertEntriesSumToZero(entries);
    expect(entries[0]).toMatchObject({ account: "CREATOR_BALANCE", amount: -5000 });
    expect(entries[1]).toMatchObject({ account: "PAYOUTS", amount: 5000 });
  });

  it("dispute split keeps the whole movement balanced", () => {
    const entries = ledgerEntriesForDisputeSplit({
      order,
      creatorProfileId: order.creatorProfileId,
      creatorShare: 9000,
    });
    assertEntriesSumToZero(entries);
    expect(entries).toHaveLength(4); // creator share + brand refund share
  });
});

describe("program ledger builders", () => {
  it("top-up: BRAND_PAYMENTS → ESCROW", () => {
    const entries = ledgerEntriesForProgramTopup(
      { id: "prog-1", title: "Yasmine Beauty" },
      20000,
    );
    assertEntriesSumToZero(entries);
    expect(entries.every((e) => e.programId === "prog-1")).toBe(true);
  });

  it("sale: escrow → creator balance + platform fee", () => {
    const entries = ledgerEntriesForProgramSale({
      program: { id: "prog-1", title: "Yasmine Beauty" },
      creatorProfileId: "creator-1",
      creatorNet: 360,
      platformFee: 40,
      promoCode: "7KQM3D",
    });
    assertEntriesSumToZero(entries);
    const creatorCredits = entries
      .filter((e) => e.account === "CREATOR_BALANCE")
      .reduce((a, e) => a + e.amount, 0);
    expect(creatorCredits).toBe(360);
  });

  it("refund of unused program funds balances", () => {
    const entries = ledgerEntriesForProgramRefund({
      program: { id: "prog-1", title: "Yasmine Beauty" },
      amount: 4500,
      reference: "CCP-REF-9",
    });
    assertEntriesSumToZero(entries);
    expect(entries[1]).toMatchObject({ account: "REFUNDS", amount: 4500 });
  });
});
