import { createHmac, timingSafeEqual } from "crypto";

/**
 * Chargily Pay V2 client.
 *
 * - CHARGILY_MODE=test  → https://pay.chargily.net/test/api/v2
 * - CHARGILY_MODE=live  → https://pay.chargily.net/api/v2
 *
 * The webhook MUST read the raw request body; Chargily sends the HMAC-SHA256
 * hex signature of the raw body in the `signature` header, computed with the
 * secret key. See verifyWebhookSignature().
 */

export type ChargilyMode = "test" | "live";

export class ChargilyConfigError extends Error {
  constructor() {
    super("Chargily is not configured: set CHARGILY_SECRET_KEY and CHARGILY_MODE in .env");
  }
}

export function chargilyBase(): string {
  const mode = process.env.CHARGILY_MODE === "live" ? "live" : "test";
  return mode === "live"
    ? "https://pay.chargily.net/api/v2"
    : "https://pay.chargily.net/test/api/v2";
}

function secretKey(): string {
  const key = process.env.CHARGILY_SECRET_KEY;
  if (!key) throw new ChargilyConfigError();
  return key;
}

export interface ChargilyCheckoutInput {
  /** Integer DZD amount. */
  amount: number;
  description: string;
  locale: string;
  successUrl: string;
  failureUrl: string;
  webhookUrl: string;
  metadata: Record<string, string>;
  paymentMethod?: "EDAHABIA" | "CIB";
}

export interface ChargilyCheckout {
  id: string;
  checkoutUrl: string;
}

/**
 * Creates a checkout session and returns its id + hosted payment URL.
 * The caller stores the checkout id as Payment.providerCheckoutId BEFORE
 * redirecting the user (the webhook matches on it — see idempotency there).
 */
export async function createChargilyCheckout(
  input: ChargilyCheckoutInput,
): Promise<ChargilyCheckout> {
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new Error("Chargily amount must be a positive integer (DZD)");
  }

  const res = await fetch(`${chargilyBase()}/checkouts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      amount: input.amount,
      currency: "dzd",
      description: input.description,
      locale: input.locale === "ar" || input.locale === "fr" ? input.locale : "en",
      success_url: input.successUrl,
      failure_url: input.failureUrl,
      webhook_endpoint: input.webhookUrl,
      payment_method: input.paymentMethod ?? undefined,
      metadata: input.metadata,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Chargily checkout failed (${res.status}): ${text.slice(0, 300)}`);
  }

  const data = (await res.json()) as Record<string, unknown>;
  const id = String(data.id ?? "");
  const url = String(data.checkout_url ?? data.checkoutUrl ?? "");
  if (!id || !url) throw new Error("Chargily checkout response missing id/checkout_url");
  return { id, checkoutUrl: url };
}

export type ChargilyCheckoutStatus =
  | "pending"
  | "paid"
  | "failed"
  | "canceled"
  | "expired";

/** Fetches a checkout's status directly (used by the polling success page). */
export async function getChargilyCheckoutStatus(
  checkoutId: string,
): Promise<ChargilyCheckoutStatus> {
  const res = await fetch(`${chargilyBase()}/checkouts/${checkoutId}`, {
    headers: { Authorization: `Bearer ${secretKey()}`, Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Chargily checkout fetch failed (${res.status})`);
  }
  const data = (await res.json()) as Record<string, unknown>;
  const status = String(data.status ?? "pending").toLowerCase();
  if (status === "cancelled") return "canceled";
  if (["pending", "paid", "failed", "canceled", "expired"].includes(status)) {
    return status as ChargilyCheckoutStatus;
  }
  return "pending";
}

/**
 * Timing-safe verification of the webhook `signature` header:
 * lowercase hex HMAC-SHA256 of the RAW request body with the secret key.
 */
export function verifyChargilySignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected = createHmac("sha256", secretKey()).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature.trim().toLowerCase(), "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
