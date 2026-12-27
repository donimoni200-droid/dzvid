import { describe, expect, it } from "vitest";

import { calcOrderAmounts, isValidPercentPair } from "@/server/money";

describe("calcOrderAmounts", () => {
  it("computes the canonical example correctly", () => {
    const r = calcOrderAmounts({
      pricePerVideo: 8000,
      videoCount: 2,
      brandFeePercent: 5,
      creatorCommissionPercent: 15,
    });
    // subtotal = 16 000 ; brandFee = 800 ; commission = 2 400
    expect(r).toEqual({
      subtotal: 16000,
      brandFee: 800,
      total: 16800,
      platformCommission: 2400,
      creatorEarnings: 13600,
    });
  });

  it("rounds percentages with integer DZD math only", () => {
    const r = calcOrderAmounts({
      pricePerVideo: 3333,
      videoCount: 3,
      brandFeePercent: 5,
      creatorCommissionPercent: 15,
    });
    expect(Number.isInteger(r.subtotal)).toBe(true);
    expect(Number.isInteger(r.brandFee)).toBe(true);
    expect(Number.isInteger(r.total)).toBe(true);
    expect(Number.isInteger(r.platformCommission)).toBe(true);
    expect(Number.isInteger(r.creatorEarnings)).toBe(true);
    expect(r.brandFee).toBe(Math.round((r.subtotal * 5) / 100));
    expect(r.platformCommission).toBe(Math.round((r.subtotal * 15) / 100));
  });

  it("keeps the invariant total = subtotal + brandFee", () => {
    const r = calcOrderAmounts({
      pricePerVideo: 12500,
      videoCount: 1,
      brandFeePercent: 5,
      creatorCommissionPercent: 15,
    });
    expect(r.total).toBe(r.subtotal + r.brandFee);
  });

  it("rejects non-positive amounts", () => {
    expect(() =>
      calcOrderAmounts({
        pricePerVideo: 0,
        videoCount: 1,
        brandFeePercent: 5,
        creatorCommissionPercent: 15,
      }),
    ).toThrow();
    expect(() =>
      calcOrderAmounts({
        pricePerVideo: 100,
        videoCount: -2,
        brandFeePercent: 5,
        creatorCommissionPercent: 15,
      }),
    ).toThrow();
    expect(() =>
      calcOrderAmounts({
        pricePerVideo: 100.5,
        videoCount: 1,
        brandFeePercent: 5,
        creatorCommissionPercent: 15,
      }),
    ).toThrow();
  });

  it("rejects out-of-range percentages", () => {
    expect(isValidPercentPair(0, 101)).toBe(false);
    expect(isValidPercentPair(5, 15)).toBe(true);
    expect(isValidPercentPair(-1, 15)).toBe(false);
    expect(isValidPercentPair(5.5, 15)).toBe(false);
    // 0% and 100% are both legal bounds.
    expect(isValidPercentPair(0, 0)).toBe(true);
    expect(isValidPercentPair(100, 100)).toBe(true);
  });
});
