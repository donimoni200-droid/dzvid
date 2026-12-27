"use server";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { formatDZD } from "@/lib/formatting";
import { notify } from "@/server/notifications";
import { payoutMethodSchema, payoutRequestSchema } from "@/lib/schemas";
import { fail, success, zodError, type ActionResult } from "./helpers";

/**
 * Creator wallet: payout methods (CCP / BaridiMob RIP) and payout requests.
 *
 * Balance rules (all amounts from the ledger, never stored):
 *   credited  = sum of CREATOR_BALANCE entries with amount > 0
 *   debited   = sum of CREATOR_BALANCE entries with amount < 0 (paid payouts)
 *   balance   = credited + debited
 *   reserved  = payouts still REQUESTED or PROCESSING
 *   available = balance − reserved
 */

async function creatorBalances(creatorProfileId: string) {
  const entries = await db.ledgerEntry.findMany({
    where: { account: "CREATOR_BALANCE", creatorProfileId },
    select: { amount: true },
  });
  const credited = entries
    .filter((e) => e.amount > 0)
    .reduce((acc, e) => acc + e.amount, 0);
  const debited = entries
    .filter((e) => e.amount < 0)
    .reduce((acc, e) => acc + e.amount, 0);
  const reservedRows = await db.payoutRequest.aggregate({
    where: { creatorProfileId, status: { in: ["REQUESTED", "PROCESSING"] } },
    _sum: { amount: true },
  });
  const reserved = reservedRows._sum.amount ?? 0;
  return {
    balance: credited + debited,
    reserved,
    available: credited + debited - reserved,
  };
}

export async function addPayoutMethodAction(
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CREATOR") {
    return fail("form.errors.forbidden");
  }
  const parsed = payoutMethodSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const data = parsed.data;

  const creator = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!creator) return fail("form.errors.forbidden");

  const count = await db.payoutMethod.count({ where: { creatorProfileId: creator.id } });
  if (count >= 5) return fail("wallet.errors.tooManyMethods");

  // First method is always the default; later ones only when explicitly chosen.
  const makeDefault = data.isDefault || count === 0;
  const created = await db.payoutMethod.create({
    data: {
      creatorProfileId: creator.id,
      type: data.type,
      fullName: data.fullName,
      ccpNumber: data.type === "CCP" ? data.ccpNumber : null,
      ccpKey: data.type === "CCP" ? data.ccpKey : null,
      rip: data.type === "BARIDIMOB_RIP" ? data.rip : null,
      isDefault: makeDefault,
    },
  });
  if (makeDefault) {
    await db.payoutMethod.updateMany({
      where: { creatorProfileId: creator.id, id: { not: created.id } },
      data: { isDefault: false },
    });
  }
  return success();
}

export async function deletePayoutMethodAction(id: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const creator = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!creator) return fail("form.errors.forbidden");

  const method = await db.payoutMethod.findUnique({ where: { id } });
  if (!method || method.creatorProfileId !== creator.id) {
    return fail("form.errors.notFound");
  }
  await db.payoutMethod.delete({ where: { id } });
  return success();
}

export async function requestPayoutAction(
  input: unknown,
): Promise<ActionResult<{ requestId: string }>> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CREATOR") {
    return fail("form.errors.forbidden");
  }
  const parsed = payoutRequestSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const { amount, payoutMethodId } = parsed.data;

  const creator = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!creator) return fail("form.errors.forbidden");

  const settings = await db.platformSetting.findUnique({ where: { id: "main" } });
  const minPayout = settings?.minPayout ?? 2000;
  if (amount < minPayout) return fail("wallet.errors.belowMin");

  const balances = await creatorBalances(creator.id);
  if (amount > balances.available) return fail("wallet.errors.insufficient");

  const method = await db.payoutMethod.findUnique({ where: { id: payoutMethodId } });
  if (!method || method.creatorProfileId !== creator.id) {
    return fail("form.errors.notFound");
  }

  const request = await db.payoutRequest.create({
    data: {
      creatorProfileId: creator.id,
      amount,
      payoutMethodSnapshot: {
        type: method.type,
        fullName: method.fullName,
        ccpNumber: method.ccpNumber,
        ccpKey: method.ccpKey,
        rip: method.rip,
      },
      status: "REQUESTED",
    },
  });
  console.log(
    `[wallet] payout ${request.id} of ${formatDZD(amount)} requested by ${creator.displayName}`,
  );
  return success({ requestId: request.id });
}

/** Exposed for wallet pages (server components call creatorBalances directly). */
export async function getMyBalancesAction() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const creator = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!creator) return null;
  return creatorBalances(creator.id);
}
