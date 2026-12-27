import { createHmac } from "crypto";
import { describe, expect, it } from "vitest";

import { verifyChargilySignature } from "@/server/chargily";

/**
 * Webhook signature: HMAC-SHA256 hex of the RAW body with the secret key.
 * The timing-safe comparison must accept valid signatures and reject
 * everything else (wrong signature, missing header, wrong length).
 */
describe("verifyChargilySignature", () => {
  const secret = "sk_test_abcdef123456";

  it("accepts a correct signature", () => {
    process.env.CHARGILY_SECRET_KEY = secret;
    const body = JSON.stringify({
      event: "checkout.paid",
      data: { id: "ch_123", amount: 16800 },
    });
    const signature = createHmac("sha256", secret).update(body, "utf8").digest("hex");
    expect(verifyChargilySignature(body, signature)).toBe(true);
  });

  it("accepts uppercase signatures (Chargily may send uppercase hex)", () => {
    process.env.CHARGILY_SECRET_KEY = secret;
    const body = '{"event":"checkout.paid"}';
    const signature = createHmac("sha256", secret).update(body, "utf8").digest("hex");
    expect(verifyChargilySignature(body, signature.toUpperCase())).toBe(true);
  });

  it("rejects a tampered body", () => {
    process.env.CHARGILY_SECRET_KEY = secret;
    const body = '{"event":"checkout.paid"}';
    const signature = createHmac("sha256", secret).update(body, "utf8").digest("hex");
    expect(verifyChargilySignature(body + " ", signature)).toBe(false);
  });

  it("rejects a wrong signature and missing headers", () => {
    process.env.CHARGILY_SECRET_KEY = secret;
    expect(verifyChargilySignature("{}", "deadbeef")).toBe(false);
    expect(verifyChargilySignature("{}", null)).toBe(false);
    expect(verifyChargilySignature("{}", "")).toBe(false);
  });

  it("rejects length-mismatched signatures without throwing", () => {
    process.env.CHARGILY_SECRET_KEY = secret;
    const short = "abc123";
    expect(verifyChargilySignature("{}", short)).toBe(false);
  });
});
