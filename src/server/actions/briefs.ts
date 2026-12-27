"use server";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { calcOrderAmounts } from "@/server/money";
import { generateOrderCode } from "@/server/orders/codes";
import { notify } from "@/server/notifications";
import {
  applicationSchema,
  briefSchema,
  directHireSchema,
  invitationSchema,
} from "@/lib/schemas";
import { formatDZD } from "@/lib/formatting";
import { fail, success, zodError, type ActionResult } from "./helpers";

/**
 * Briefs → applications → invitations → orders.
 *
 * When a brand accepts an application (or a creator accepts an invitation,
 * or the brand direct-hires), an Order is created in PENDING_PAYMENT with
 * the commission percentages SNAPSHOTTED from PlatformSetting at that moment.
 * A dedicated ORDER conversation is created with every order.
 */

async function createOrderWithConversation(params: {
  brandProfileId: string;
  creatorProfileId: string;
  brandUserId: string;
  creatorUserId: string;
  title: string;
  requirements: string;
  videoCount: number;
  pricePerVideo: number;
  deadlineDays: number;
  briefId?: string;
  shipsProduct: boolean;
}) {
  const settings = await db.platformSetting.findUnique({ where: { id: "main" } });
  const brandFeePercent = settings?.brandFeePercent ?? 5;
  const creatorCommissionPercent = settings?.creatorCommissionPercent ?? 15;
  const amounts = calcOrderAmounts({
    pricePerVideo: params.pricePerVideo,
    videoCount: params.videoCount,
    brandFeePercent,
    creatorCommissionPercent,
  });

  return db.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        code: generateOrderCode(),
        briefId: params.briefId ?? null,
        brandProfileId: params.brandProfileId,
        creatorProfileId: params.creatorProfileId,
        title: params.title,
        requirements: params.requirements,
        videoCount: params.videoCount,
        pricePerVideo: params.pricePerVideo,
        subtotal: amounts.subtotal,
        brandFee: amounts.brandFee,
        platformCommission: amounts.platformCommission,
        creatorEarnings: amounts.creatorEarnings,
        total: amounts.total,
        brandFeePercent,
        creatorCommissionPercent,
        status: "PENDING_PAYMENT",
        deadlineDays: params.deadlineDays,
        maxRevisions: 2,
      },
    });
    await tx.conversation.create({
      data: {
        type: "ORDER",
        orderId: order.id,
        participants: {
          create: [
            { userId: params.brandUserId },
            { userId: params.creatorUserId },
          ],
        },
      },
    });
    return order;
  });
}

// ─── Briefs ──────────────────────────────────────────────────────────────────

export async function createBriefAction(input: unknown): Promise<ActionResult<{ briefId: string }>> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "BRAND") {
    return fail("form.errors.forbidden");
  }
  const parsed = briefSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const data = parsed.data;

  const brand = await db.brandProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!brand) return fail("form.errors.forbidden");

  const brief = await db.brief.create({
    data: {
      brandProfileId: brand.id,
      title: data.title,
      productName: data.productName,
      productDescription: data.productDescription,
      productUrl: data.productUrl ?? null,
      deliverables: data.deliverables,
      videoCount: data.videoCount,
      durationSeconds: data.durationSeconds,
      aspectRatio: data.aspectRatio,
      languages: data.languages,
      niches: data.niches,
      creatorGender: data.creatorGender,
      wilayaIds: data.wilayaIds,
      budgetPerVideo: data.budgetPerVideo,
      shipsProduct: data.shipsProduct,
      referenceLinks: (data.referenceLinks ?? []).filter(Boolean) as string[],
      deadlineDays: data.deadlineDays,
      maxCreators: data.maxCreators,
      status: "OPEN",
    },
  });
  return success({ briefId: brief.id });
}

export async function setBriefStatusAction(
  briefId: string,
  status: "OPEN" | "CLOSED" | "ARCHIVED",
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const brand = await db.brandProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!brand) return fail("form.errors.forbidden");

  const brief = await db.brief.findUnique({ where: { id: briefId } });
  if (!brief || brief.brandProfileId !== brand.id) return fail("form.errors.notFound");

  await db.brief.update({ where: { id: briefId }, data: { status } });
  return success();
}

// ─── Applications ────────────────────────────────────────────────────────────

export async function applyToBriefAction(
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CREATOR") {
    return fail("form.errors.forbidden");
  }
  const parsed = applicationSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const { briefId, message, proposedPrice } = parsed.data;

  const creator = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!creator) return fail("creators.errors.noProfile");

  const brief = await db.brief.findUnique({
    where: { id: briefId },
    include: { brandProfile: { select: { userId: true } } },
  });
  if (!brief || brief.status !== "OPEN") return fail("briefs.errors.notOpen");

  const existing = await db.application.findUnique({
    where: { briefId_creatorProfileId: { briefId, creatorProfileId: creator.id } },
  });
  if (existing) return fail("briefs.errors.alreadyApplied");

  await db.$transaction(async (tx) => {
    const application = await tx.application.create({
      data: {
        briefId,
        creatorProfileId: creator.id,
        message,
        proposedPrice,
        status: "PENDING",
      },
    });
    await tx.conversation.create({
      data: {
        type: "APPLICATION",
        applicationId: application.id,
        participants: {
          create: [
            { userId: brief.brandProfile.userId },
            { userId: session.user!.id },
          ],
        },
      },
    });
  });

  await notify({
    userId: brief.brandProfile.userId,
    type: "application.received",
    key: "applicationReceived",
    params: { title: brief.title, creator: creator.displayName },
    link: `/brand/briefs/${briefId}`,
  });
  return success();
}

export async function withdrawApplicationAction(
  applicationId: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const creator = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!creator) return fail("form.errors.forbidden");

  const application = await db.application.findUnique({ where: { id: applicationId } });
  if (!application || application.creatorProfileId !== creator.id) {
    return fail("form.errors.notFound");
  }
  if (application.status !== "PENDING") return fail("briefs.errors.cannotWithdraw");

  await db.application.update({
    where: { id: applicationId },
    data: { status: "WITHDRAWN" },
  });
  return success();
}

export async function respondApplicationAction(
  applicationId: string,
  accept: boolean,
): Promise<ActionResult<{ orderId?: string }>> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "BRAND") {
    return fail("form.errors.forbidden");
  }
  const brand = await db.brandProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!brand) return fail("form.errors.forbidden");

  const application = await db.application.findUnique({
    where: { id: applicationId },
    include: {
      brief: true,
      creatorProfile: { select: { id: true, userId: true, displayName: true } },
    },
  });
  if (!application || application.brief.brandProfileId !== brand.id) {
    return fail("form.errors.notFound");
  }
  if (application.status !== "PENDING") return fail("briefs.errors.notPending");

  if (!accept) {
    await db.application.update({
      where: { id: applicationId },
      data: { status: "REJECTED" },
    });
    await notify({
      userId: application.creatorProfile.userId,
      type: "application.rejected",
      key: "applicationRejected",
      params: { title: application.brief.title },
      link: `/creator/applications`,
    });
    return success();
  }

  const brief = application.brief;
  const acceptedCount = await db.application.count({
    where: { briefId: brief.id, status: "ACCEPTED" },
  });
  if (acceptedCount >= brief.maxCreators) {
    return fail("briefs.errors.full");
  }

  const order = await createOrderWithConversation({
    brandProfileId: brand.id,
    creatorProfileId: application.creatorProfileId,
    brandUserId: session.user.id,
    creatorUserId: application.creatorProfile.userId,
    title: `${brief.title}`,
    requirements: `${brief.productDescription}\n\n${brief.deliverables}`,
    videoCount: brief.videoCount,
    pricePerVideo: application.proposedPrice,
    deadlineDays: brief.deadlineDays,
    briefId: brief.id,
    shipsProduct: brief.shipsProduct,
  });

  await db.$transaction(async (tx) => {
    await tx.application.update({
      where: { id: applicationId },
      data: { status: "ACCEPTED" },
    });
    // Close the brief when every creator slot is filled.
    const nowAccepted = acceptedCount + 1;
    if (nowAccepted >= brief.maxCreators) {
      await tx.brief.update({
        where: { id: brief.id },
        data: { status: "CLOSED" },
      });
    }
  });

  await notify({
    userId: application.creatorProfile.userId,
    type: "application.accepted",
    key: "applicationAccepted",
    params: {
      title: brief.title,
      code: order.code,
      amount: formatDZD(order.total),
    },
    link: `/creator/orders/${order.id}`,
    email: true,
  });
  return success({ orderId: order.id });
}

// ─── Invitations ────────────────────────────────────────────────────────────

export async function inviteCreatorAction(input: unknown): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "BRAND") {
    return fail("form.errors.forbidden");
  }
  const parsed = invitationSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const { briefId, creatorProfileId, message } = parsed.data;

  const brand = await db.brandProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!brand) return fail("form.errors.forbidden");

  const brief = await db.brief.findUnique({ where: { id: briefId } });
  if (!brief || brief.brandProfileId !== brand.id || brief.status !== "OPEN") {
    return fail("briefs.errors.notOpen");
  }
  const creator = await db.creatorProfile.findUnique({
    where: { id: creatorProfileId },
    select: { id: true, userId: true, displayName: true },
  });
  if (!creator) return fail("form.errors.notFound");

  const existing = await db.invitation.findUnique({
    where: { briefId_creatorProfileId: { briefId, creatorProfileId } },
  });
  if (existing) return fail("briefs.errors.alreadyInvited");

  await db.$transaction(async (tx) => {
    const invitation = await tx.invitation.create({
      data: { briefId, creatorProfileId, message, status: "PENDING" },
    });
    await tx.conversation.create({
      data: {
        type: "INVITATION",
        invitationId: invitation.id,
        participants: {
          create: [{ userId: session.user!.id }, { userId: creator.userId }],
        },
      },
    });
  });

  await notify({
    userId: creator.userId,
    type: "invitation.received",
    key: "invitationReceived",
    params: { title: brief.title, brand: brand.companyName },
    link: `/creator/applications`,
    email: true,
  });
  return success();
}

export async function respondInvitationAction(
  invitationId: string,
  accept: boolean,
): Promise<ActionResult<{ orderId?: string }>> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CREATOR") {
    return fail("form.errors.forbidden");
  }
  const creator = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!creator) return fail("creators.errors.noProfile");

  const invitation = await db.invitation.findUnique({
    where: { id: invitationId },
    include: {
      brief: {
        include: { brandProfile: { select: { id: true, userId: true } } },
      },
    },
  });
  if (!invitation || invitation.creatorProfileId !== creator.id) {
    return fail("form.errors.notFound");
  }
  if (invitation.status !== "PENDING") return fail("briefs.errors.notPending");

  if (!accept) {
    await db.invitation.update({
      where: { id: invitationId },
      data: { status: "DECLINED" },
    });
    await notify({
      userId: invitation.brief.brandProfile.userId,
      type: "invitation.declined",
      key: "invitationDeclined",
      params: { title: invitation.brief.title, creator: creator.displayName },
      link: `/brand/briefs/${invitation.briefId}`,
    });
    return success();
  }

  const brief = invitation.brief;
  const order = await createOrderWithConversation({
    brandProfileId: brief.brandProfile.id,
    creatorProfileId: creator.id,
    brandUserId: brief.brandProfile.userId,
    creatorUserId: session.user.id,
    title: brief.title,
    requirements: `${brief.productDescription}\n\n${brief.deliverables}`,
    videoCount: brief.videoCount,
    pricePerVideo: brief.budgetPerVideo,
    deadlineDays: brief.deadlineDays,
    briefId: brief.id,
    shipsProduct: brief.shipsProduct,
  });

  await db.$transaction([
    db.invitation.update({
      where: { id: invitationId },
      data: { status: "ACCEPTED" },
    }),
  ]);

  await notify({
    userId: brief.brandProfile.userId,
    type: "application.accepted",
    key: "invitationAccepted",
    params: { title: brief.title, creator: creator.displayName },
    link: `/brand/orders/${order.id}`,
  });
  return success({ orderId: order.id });
}

// ─── Direct hire ─────────────────────────────────────────────────────────────

export async function directHireAction(
  input: unknown,
): Promise<ActionResult<{ orderId: string }>> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "BRAND") {
    return fail("form.errors.forbidden");
  }
  const parsed = directHireSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const data = parsed.data;

  const brand = await db.brandProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!brand) return fail("form.errors.forbidden");
  const creator = await db.creatorProfile.findUnique({
    where: { id: data.creatorProfileId },
    select: { id: true, userId: true },
  });
  if (!creator) return fail("form.errors.notFound");

  const order = await createOrderWithConversation({
    brandProfileId: brand.id,
    creatorProfileId: creator.id,
    brandUserId: session.user.id,
    creatorUserId: creator.userId,
    title: data.title,
    requirements: data.requirements,
    videoCount: data.videoCount,
    pricePerVideo: data.pricePerVideo,
    deadlineDays: data.deadlineDays,
    shipsProduct: data.shipsProduct,
  });
  return success({ orderId: order.id });
}
