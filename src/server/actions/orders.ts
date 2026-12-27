"use server";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { createChargilyCheckout } from "@/server/chargily";
import {
  cancelOrder,
  completeOrder,
  markOrderApproved,
  markOrderShipped,
  markOrderSubmitted,
  markRevisionRequested,
  openDispute,
} from "@/server/orders/service";
import { canRequestRevision } from "@/server/orders/state-machine";
import { objectExists } from "@/server/storage";
import {
  cancelSchema,
  disputeSchema,
  reviewSchema,
  revisionSchema,
  shipSchema,
} from "@/lib/schemas";
import { fail, success, zodError, type ActionResult } from "./helpers";

/**
 * Order lifecycle actions (payments live in payments.ts; the Chargily
 * webhook is the ONLY place where PAID → FUNDED happens).
 */

async function loadOrderFor(orderId: string, userId: string) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      brandProfile: { select: { id: true, userId: true, companyName: true, verificationStatus: true } },
      creatorProfile: { select: { id: true, userId: true, displayName: true } },
    },
  });
  if (!order) return null;
  const isBrand = order.brandProfile.userId === userId;
  const isCreator = order.creatorProfile.userId === userId;
  return { order, isBrand, isCreator };
}

export async function markShippedAction(
  orderId: string,
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const parsed = shipSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));

  const ctx = await loadOrderFor(orderId, session.user.id);
  if (!ctx) return fail("form.errors.notFound");
  if (!ctx.isBrand) return fail("form.errors.forbidden");
  if (ctx.order.status !== "FUNDED") return fail("orders.errors.wrongStatus");

  await db.$transaction((tx) =>
    markOrderShipped(tx, ctx.order, parsed.data),
  );
  return success();
}

export async function confirmReceiptAction(orderId: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const ctx = await loadOrderFor(orderId, session.user.id);
  if (!ctx) return fail("form.errors.notFound");
  if (!ctx.isCreator) return fail("form.errors.forbidden");
  if (ctx.order.status !== "AWAITING_SHIPMENT") {
    return fail("orders.errors.wrongStatus");
  }
  const { startOrder } = await import("@/server/orders/service");
  await db.$transaction((tx) => startOrder(tx, ctx.order, session.user.id));
  return success();
}

/** Creator uploaded a video: create the Submission and move the order. */
export async function finalizeSubmissionAction(params: {
  orderId: string;
  version: number;
  videoKey: string;
  note?: string;
}): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");

  const ctx = await loadOrderFor(params.orderId, session.user.id);
  if (!ctx) return fail("form.errors.notFound");
  if (!ctx.isCreator) return fail("form.errors.forbidden");
  if (!["IN_PROGRESS", "REVISION_REQUESTED"].includes(ctx.order.status)) {
    return fail("orders.errors.cannotSubmit");
  }

  const expectedPrefix = `orders/${params.orderId}/submissions/${params.version}/`;
  if (!params.videoKey.startsWith(expectedPrefix)) {
    return fail("form.errors.forbidden");
  }
  if (!(await objectExists(params.videoKey))) {
    return fail("uploads.errors.notUploaded");
  }

  const existing = await db.submission.findUnique({
    where: { orderId_version: { orderId: params.orderId, version: params.version } },
  });
  if (existing) return fail("orders.errors.versionExists");

  await db.$transaction(async (tx) => {
    await tx.submission.create({
      data: {
        orderId: params.orderId,
        version: params.version,
        videoKey: params.videoKey,
        note: params.note || null,
        status: "PENDING_REVIEW",
        processingStatus: "UPLOADED",
      },
    });
    await markOrderSubmitted(tx, ctx.order, {
      version: params.version,
      note: params.note,
    });
  });
  return success();
}

export async function requestRevisionAction(
  orderId: string,
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const parsed = revisionSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));

  const ctx = await loadOrderFor(orderId, session.user.id);
  if (!ctx) return fail("form.errors.notFound");
  if (!ctx.isBrand) return fail("form.errors.forbidden");
  if (
    !canRequestRevision(
      ctx.order.status,
      ctx.order.revisionCount,
      ctx.order.maxRevisions,
    )
  ) {
    return fail("orders.errors.noRevisionsLeft");
  }

  const latest = await db.submission.findFirst({
    where: { orderId },
    orderBy: { version: "desc" },
  });
  await db.$transaction((tx) =>
    markRevisionRequested(tx, ctx.order, {
      feedback: parsed.data.feedback,
      version: latest?.version ?? 1,
    }),
  );
  return success();
}

export async function approveSubmissionAction(orderId: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const ctx = await loadOrderFor(orderId, session.user.id);
  if (!ctx) return fail("form.errors.notFound");
  if (!ctx.isBrand) return fail("form.errors.forbidden");
  if (ctx.order.status !== "SUBMITTED") return fail("orders.errors.wrongStatus");

  const latest = await db.submission.findFirst({
    where: { orderId },
    orderBy: { version: "desc" },
  });
  await db.$transaction(async (tx) => {
    await markOrderApproved(tx, ctx.order, session.user!.id, {
      version: latest?.version ?? 1,
    });
    const approved = { ...ctx.order, status: "APPROVED" as const };
    await completeOrder(tx, approved, { actorUserId: session.user!.id });
  });
  return success();
}

export async function cancelOrderAction(
  orderId: string,
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));

  const ctx = await loadOrderFor(orderId, session.user.id);
  if (!ctx) return fail("form.errors.notFound");

  const cancellable: Record<string, boolean> = {
    PENDING_PAYMENT: true,
    FUNDED: true,
    AWAITING_SHIPMENT: true,
    IN_PROGRESS: true,
    REVISION_REQUESTED: true,
  };
  if (!cancellable[ctx.order.status]) return fail("orders.errors.cannotCancel");
  // Brands cannot cancel after the video was delivered (open a dispute instead).
  if (ctx.order.status === "REVISION_REQUESTED" && !ctx.isCreator) {
    return fail("orders.errors.cannotCancel");
  }

  await db.$transaction((tx) =>
    cancelOrder(tx, ctx.order, {
      reason: parsed.data.reason,
      actorUserId: session.user!.id,
    }),
  );
  return success();
}

export async function openDisputeAction(
  orderId: string,
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const parsed = disputeSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));

  const ctx = await loadOrderFor(orderId, session.user.id);
  if (!ctx) return fail("form.errors.notFound");
  if (!ctx.isBrand && !ctx.isCreator) return fail("form.errors.forbidden");

  const open = await db.dispute.findFirst({
    where: { orderId, status: "OPEN" },
  });
  if (open) return fail("orders.errors.disputeOpen");

  await db.$transaction((tx) =>
    openDispute(tx, ctx.order, {
      reason: parsed.data.reason,
      openedByUserId: session.user!.id,
    }),
  );
  return success();
}

export async function submitReviewAction(
  orderId: string,
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));

  const ctx = await loadOrderFor(orderId, session.user.id);
  if (!ctx) return fail("form.errors.notFound");
  if (!ctx.isBrand) return fail("form.errors.forbidden");
  if (ctx.order.status !== "COMPLETED") return fail("orders.errors.wrongStatus");

  const existing = await db.review.findUnique({ where: { orderId } });
  if (existing) return fail("orders.errors.alreadyReviewed");

  await db.$transaction(async (tx) => {
    await tx.review.create({
      data: {
        orderId,
        brandProfileId: ctx.order.brandProfile.id,
        creatorProfileId: ctx.order.creatorProfile.id,
        rating: parsed.data.rating,
        comment: parsed.data.comment || null,
      },
    });
    // Recompute the creator's average atomically from all reviews.
    const agg = await tx.review.aggregate({
      where: { creatorProfileId: ctx.order.creatorProfile.id },
      _avg: { rating: true },
      _count: { _all: true },
    });
    await tx.creatorProfile.update({
      where: { id: ctx.order.creatorProfile.id },
      data: {
        ratingAvg: agg._avg.rating ?? 0,
        ratingCount: agg._count._all,
      },
    });
  });
  return success();
}
