import { describe, expect, it } from "vitest";

import {
  calcProgramCommission,
  generatePromoCode,
  programAvailableBalance,
} from "@/server/programs/commission";

describe("calcProgramCommission", () => {
  it("flat per sale multiplies by quantity", () => {
    const r = calcProgramCommission(
      { commissionType: "FLAT_PER_SALE", commissionValue: 400, platformCommissionPercent: 10 },
      3500,
      3,
    );
    expect(r.commission).toBe(1200);
    expect(r.platformFee).toBe(120);
    expect(r.creatorNet).toBe(1080);
  });

  it("percent of sale rounds to integer DZD", () => {
    const r = calcProgramCommission(
      { commissionType: "PERCENT_OF_PRODUCT", commissionValue: 10, platformCommissionPercent: 10 },
      3499,
      1,
    );
    expect(r.commission).toBe(350); // Math.round(349.9)
    expect(r.platformFee).toBe(35);
    expect(r.creatorNet).toBe(315);
  });

  it("keeps platform fee within the commission", () => {
    const r = calcProgramCommission(
      { commissionType: "FLAT_PER_SALE", commissionValue: 1000, platformCommissionPercent: 99 },
      10000,
      1,
    );
    expect(r.platformFee).toBe(990);
    expect(r.creatorNet).toBe(10);
  });

  it("rejects invalid rules", () => {
    expect(() =>
      calcProgramCommission(
        { commissionType: "FLAT_PER_SALE", commissionValue: 0, platformCommissionPercent: 10 },
        1000,
        1,
      ),
    ).toThrow();
    expect(() =>
      calcProgramCommission(
        { commissionType: "PERCENT_OF_PRODUCT", commissionValue: 150, platformCommissionPercent: 10 },
        1000,
        1,
      ),
    ).toThrow();
    expect(() =>
      calcProgramCommission(
        { commissionType: "FLAT_PER_SALE", commissionValue: 100, platformCommissionPercent: 100 },
        1000,
        1,
      ),
    ).toThrow();
  });

  it("computes available program balance", () => {
    expect(
      programAvailableBalance({
        depositedTotal: 20000,
        commissionsPaidTotal: 3500,
        refundsTotal: 1000,
      }),
    ).toBe(15500);
  });
});

describe("promo codes", () => {
  it("generates 6-char codes from the unambiguous alphabet", () => {
    const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    for (let i = 0; i < 20; i++) {
      const code = generatePromoCode();
      expect(code).toMatch(/^[A-Z2-9]{6}$/);
      expect(code).not.toMatch(/[OIL01]/);
      expect([...code].every((c) => ALPHABET.includes(c))).toBe(true);
    }
  });
});
