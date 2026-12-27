import { runCronTick } from "@/server/orders/cron";

/**
 * Periodic maintenance endpoint (auto-approve + payment expiry).
 * Call every 15 minutes — e.g. a systemd timer on the VPS:
 *   curl -fsS -H "x-cron-secret: $CRON_SECRET" https://app/api/cron/tick
 */

const MAX_DELAY_MS = 14 * 60_000; // tolerate up to ~14 minutes of clock skew

export async function GET(req: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response("Cron not configured", { status: 500 });

  const provided =
    req.headers.get("x-cron-secret") ??
    new URL(req.url).searchParams.get("secret");
  if (provided !== secret) {
    return new Response("Forbidden", { status: 403 });
  }

  const started = Date.now();
  const report = await runCronTick();
  const durationMs = Date.now() - started;
  if (durationMs > MAX_DELAY_MS) {
    console.warn(`[cron] tick took ${durationMs}ms`);
  }
  return Response.json({ ok: true, ...report, durationMs });
}

export const dynamic = "force-dynamic";
