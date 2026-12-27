"use server";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { formatDZD } from "@/lib/formatting";
import { notify } from "@/server/notifications";
import {
  ledgerEntriesForPayoutPaid,
  assertEntriesSumToZero,
} from "@/server/ledger";
import { ledgerEntriesForProgramRefund } from "@/server/programs/commission";
import { resolveDispute } from "@/server/orders/service";
import { programAvailableBalance } from "@/server/programs/commission";
import {
  adminDisputeSchema,
  adminPayoutSchema,
  adminProgramRefundSchema,
  adminSettingsSchema,
  adminUserSchema,
  adminVerifySchema,
} from "@/lib/schemas";
import { fail, success, zodError, type ActionResult } from "./helpers";

/**
 * Admin actions. Every mutation writes an AuditLog entry. Payouts and
 * program refunds record the manual bank transfer reference — money moves
 * off-platform (CCP / BaridiMob) and the ledger keeps the trace.
 */

async function requireAdminUser() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") return null;
  return session;
}

async function audit(params: {
  actorUserId: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}) {
  await db.auditLog.create({
    data: {
      actorUserId: params.actorUserId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      metadata: (params.metadata ?? undefined) as never,
    },
  });
}

export async function verifyProfileAction(input: unknown): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (!session) return fail("form.errors.forbidden");
  const parsed = adminVerifySchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const { profileId, decision, reason } = parsed.data;
  if (decision === "REJECTED" && !reason) return fail("admin.errors.reasonRequired");

  const creator = await db.creatorProfile.findUnique({
    where: { id: profileId },
    include: { user: { select: { id: true } } },
  });
  const brand = creator
    ? null
    : await db.brandProfile.findUnique({
        where: { id: profileId },
        include: { user: { select: { id: true } } },
      });
  if (!creator && !brand) return fail("form.errors.notFound");
  const userId = (creator ?? brand)!.user.id;

  if (creator) {
    await db.creatorProfile.update({
      where: { id: profileId },
      data: {
        verificationStatus: decision,
        rejectionReason: decision === "REJECTED" ? reason : null,
      },
    });
  } else {
    await db.brandProfile.update({
      where: { id: profileId },
      data: {
        verificationStatus: decision,
        rejectionReason: decision === "REJECTED" ? reason : null,
      },
    });
  }
  await audit({
    actorUserId: session.user.id,
    action: `verify.${decision.toLowerCase()}`,
    entityType: creator ? "CreatorProfile" : "BrandProfile",
    entityId: profileId,
    metadata: { reason: reason || null },
  });
  await notify({
    userId,
    type: decision === "VERIFIED" ? "account.verified" : "account.rejected",
    key: decision === "VERIFIED" ? "accountVerified" : "accountRejected",
    params: { reason: reason || "" },
    link: creator ? "/creator/settings" : "/brand/settings",
    email: true,
  });
  return success();
}

export async function processPayoutAction(input: unknown): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (!session) return fail("form.errors.forbidden");
  const parsed = adminPayoutSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const { payoutId, action, paymentReference, adminNote } = parsed.data;

  const request = await db.payoutRequest.findUnique({
    where: { id: payoutId },
    include: { creatorProfile: { include: { user: { select: { id: true } } } } },
  });
  if (!request) return fail("form.errors.notFound");
  if (request.status !== "REQUESTED" && request.status !== "PROCESSING") {
    return fail("admin.errors.alreadyProcessed");
  }

  if (action === "REJECTED") {
    await db.payoutRequest.update({
      where: { id: payoutId },
      data: {
        status: "REJECTED",
        adminNote: adminNote || null,
        processedAt: new Date(),
        processedByUserId: session.user.id,
      },
    });
    await notify({
      userId: request.creatorProfile.user.id,
      type: "payout.rejected",
      key: "payoutRejected",
      params: { amount: formatDZD(request.amount) },
      link: "/creator/wallet",
      email: true,
    });
    await audit({
      actorUserId: session.user.id,
      action: "payout.rejected",
      entityType: "PayoutRequest",
      entityId: payoutId,
    });
    return success();
  }

  const entries = ledgerEntriesForPayoutPaid({
    creatorProfileId: request.creatorProfileId,
    payoutRequestId: payoutId,
    amount: request.amount,
    reference: paymentReference,
  });
  assertEntriesSumToZero(entries);

  await db.$transaction(async (tx) => {
    await tx.ledgerEntry.createMany({
      data: entries.map((e) => ({
        ...e,
        creatorProfileId: e.creatorProfileId ?? null,
        payoutRequestId: e.payoutRequestId ?? null,
      })),
    });
    await tx.payoutRequest.update({
      where: { id: payoutId },
      data: {
        status: "PAID",
        paymentReference,
        adminNote: adminNote || null,
        processedAt: new Date(),
        processedByUserId: session.user.id,
      },
    });
  });

  await notify({
    userId: request.creatorProfile.user.id,
    type: "payout.paid",
    key: "payoutPaid",
    params: { amount: formatDZD(request.amount), reference: paymentReference },
    link: "/creator/wallet",
    email: true,
  });
  await audit({
    actorUserId: session.user.id,
    action: "payout.paid",
    entityType: "PayoutRequest",
    entityId: payoutId,
    metadata: { reference: paymentReference },
  });
  return success();
}

export async function resolveDisputeAction(input: unknown): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (!session) return fail("form.errors.forbidden");
  const parsed = adminDisputeSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const { disputeId, resolution, creatorShare, resolutionNote } = parsed.data;

  const dispute = await db.dispute.findUnique({
    where: { id: disputeId },
    include: {
      order: {
        include: {
          brandProfile: { select: { id: true, userId: true, companyName: true } },
          creatorProfile: { select: { id: true, userId: true, displayName: true } },
        },
      },
    },
  });
  if (!dispute || dispute.status !== "OPEN") return fail("admin.errors.notOpen");
  if (resolution === "RESOLVED_SPLIT" && (creatorShare === undefined || creatorShare < 0)) {
    return fail("admin.errors.shareRequired");
  }

  await db.$transaction((tx) =>
    resolveDispute(tx, dispute.order, disputeId, {
      resolution,
      creatorShare,
      adminUserId: session.user.id,
      note: resolutionNote,
    }),
  );
  await audit({
    actorUserId: session.user.id,
    action: "dispute.resolved",
    entityType: "Dispute",
    entityId: disputeId,
    metadata: { resolution, creatorShare: creatorShare ?? null },
  });
  return success();
}

export async function updateSettingsAction(input: unknown): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (!session) return fail("form.errors.forbidden");
  const parsed = adminSettingsSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const data = parsed.data;

  await db.platformSetting.upsert({
    where: { id: "main" },
    update: data,
    create: { id: "main", ...data },
  });
  await audit({
    actorUserId: session.user.id,
    action: "settings.updated",
    entityType: "PlatformSetting",
    entityId: "main",
    metadata: data,
  });
  return success();
}

export async function setUserStatusAction(input: unknown): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (!session) return fail("form.errors.forbidden");
  const parsed = adminUserSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const { userId, action } = parsed.data;
  if (userId === session.user.id) return fail("admin.errors.cannotSuspendSelf");

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || user.role === "ADMIN") return fail("admin.errors.cannotSuspendAdmin");

  await db.user.update({
    where: { id: userId },
    data: { status: action === "SUSPEND" ? "SUSPENDED" : "ACTIVE" },
  });
  await audit({
    actorUserId: session.user.id,
    action: `user.${action.toLowerCase()}`,
    entityType: "User",
    entityId: userId,
  });
  return success();
}

/** Refund unused program funds to the brand (manual CCP/Bank transfer). */
export async function refundProgramAction(input: unknown): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (!session) return fail("form.errors.forbidden");
  const parsed = adminProgramRefundSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const { programId, amount, reference } = parsed.data;

  const program = await db.program.findUnique({ where: { id: programId } });
  if (!program) return fail("form.errors.notFound");
  if (programAvailableBalance(program) < amount) {
    return fail("programs.errors.insufficientFunds");
  }

  const entries = ledgerEntriesForProgramRefund({
    program: { id: program.id, title: program.title },
    amount,
    reference,
  });
  assertEntriesSumToZero(entries);

  await db.$transaction(async (tx) => {
    await tx.ledgerEntry.createMany({
      data: entries.map((e) => ({ ...e, programId: program.id })),
    });
    await tx.program.update({
      where: { id: programId },
      data: { refundsTotal: { increment: amount } },
    });
  });
  await audit({
    actorUserId: session.user.id,
    action: "program.refund",
    entityType: "Program",
    entityId: programId,
    metadata: { amount, reference },
  });
  return success();
}
