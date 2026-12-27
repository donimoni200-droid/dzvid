import { z } from "zod";

/**
 * Shared result type for every server action.
 * `error` is a translation key (e.g. "form.errors.serverError") or a short
 * English/technical string that the client renders as-is when it is not a key.
 */
export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

export function zodError(err: z.ZodError): string {
  const first = err.issues[0];
  return first?.message ?? "form.errors.invalid";
}

export function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

export function success<T>(data?: T): { ok: true; data?: T } {
  return { ok: true, data };
}
