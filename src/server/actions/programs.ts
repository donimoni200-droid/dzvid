"use server";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { formatDZD } from "@/lib/formatting";
import { notify } from "@/server/notifications";
import {
  calcProgramCommission,
  generatePromoCode,
  ledgerEntriesForProgramSale,
  programAvailableBalance,
} from "@/server/programs/commission";
import { assertEntriesSumToZero } from "@/server/ledger";
import { objectExists } from "@/server/storage";
import {
  confirmSaleSchema,
  programSchema,
  programVideoFeedbackSchema,
  sampleRequestSchema,
  sampleStatusSchema,
} from "@/lib/schemas";
import { fail, success, zodError, type ActionResult } from "./helpers";

/**
 * Programs — the Trybe-style performance layer.
 *
 * Brand: creates a program with products + commission rules, tops up funds
 * via Chargily, confirms sales (tracked by each member's unique promo code)
 * and approves submitted videos.
 *
 * Creator: joins in one tap (gets a promo code), submits videos, requests
 * product samples, earns commission per confirmed sale.
 */

export async function createProgramAction(
  input: unknown,
): Promise<ActionResult<{ programId: string }>> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "BRAND") {
    return fail("form.errors.forbidden");
  }
  const parsed = programSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const data = parsed.data;

  const brand = await db.brandProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!brand) return fail("form.errors.forbidden");

  if (data.commissionType === "PERCENT_OF_PRODUCT" && data.commissionValue >= 100) {
    return fail("programs.errors.commissionPercent");
  }

  const settings = await db.platformSetting.findUnique({ where: { id: "main" } });
  const platformCommissionPercent = settings?.programCommissionPercent ?? 10;

  const program = await db.$transaction(async (tx) => {
    const created = await tx.program.create({
      data: {
        brandProfileId: brand.id,
        title: data.title,
        description: data.description,
        guidelines: data.guidelines,
        niche: data.niche ?? null,
        commissionType: data.commissionType,
        commissionValue: data.commissionValue,
        platformCommissionPercent,
        offersSamples: data.offersSamples,
        status: "OPEN",
        products: {
          create: data.products.map((p) => ({
            name: p.name,
            price: p.price,
            description: p.description || null,
          })),
        },
      },
    });
    // One group conversation per program (brand + every joined creator).
    await tx.conversation.create({
      data: {
        type: "PROGRAM",
        programId: created.id,
        participants: { create: [{ userId: session.user!.id }] },
      },
    });
    return created;
  });
  return success({ programId: program.id });
}

export async function setProgramStatusAction(
  programId: string,
  status: "OPEN" | "PAUSED" | "CLOSED",
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const program = await db.program.findUnique({
    where: { id: programId },
    include: { brandProfile: { select: { userId: true } } },
  });
  if (!program) return fail("form.errors.notFound");
  if (program.brandProfile.userId !== session.user.id) {
    return fail("form.errors.forbidden");
  }
  await db.program.update({ where: { id: programId }, data: { status } });
  return success();
}

export async function joinProgramAction(programId: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CREATOR") {
    return fail("form.errors.forbidden");
  }
  const creator = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!creator) return fail("creators.errors.noProfile");

  const program = await db.program.findUnique({
    where: { id: programId },
    include: { brandProfile: { select: { id: true, userId: true } } },
  });
  if (!program || program.status !== "OPEN") return fail("programs.errors.notOpen");

  const existing = await db.programMember.findUnique({
    where: { programId_creatorProfileId: { programId, creatorProfileId: creator.id } },
  });
  if (existing) return fail("programs.errors.alreadyMember");

  const conversation = await db.conversation.findUnique({ where: { programId } });

  // Promo codes are unique platform-wide — retry on the (unlikely) collision.
  let joined = false;
  for (let attempt = 0; attempt < 5 && !joined; attempt++) {
    try {
      await db.$transaction(async (tx) => {
        await tx.programMember.create({
          data: {
            programId,
            creatorProfileId: creator.id,
            promoCode: generatePromoCode(),
          },
        });
        if (conversation) {
          await tx.conversationParticipant.upsert({
            where: {
              conversationId_userId: {
                conversationId: conversation.id,
                userId: session.user!.id,
              },
            },
            update: {},
            create: { conversationId: conversation.id, userId: session.user!.id },
          });
        }
      });
      joined = true;
    } catch (err) {
      // P2002 on the unique promo code → regenerate and retry.
      if ((err as { code?: string }).code !== "P2002" || attempt === 4) {
        if ((err as { code?: string }).code === "P2002") {
          return fail("programs.errors.alreadyMember");
        }
        throw err;
      }
    }
  }

  await notify({
    userId: program.brandProfile.userId,
    type: "program.joined",
    key: "programJoined",
    params: { title: program.title, creator: creator.displayName },
    link: `/brand/programs/${programId}`,
  });
  return success();
}

/** Creator uploaded a program video: create the row, the brand reviews it. */
export async function finalizeProgramVideoAction(params: {
  programId: string;
  version: number;
  videoKey: string;
}): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");

  const creator = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!creator) return fail("form.errors.forbidden");

  const program = await db.program.findUnique({
    where: { id: params.programId },
    include: { brandProfile: { select: { userId: true } } },
  });
  if (!program || program.status !== "OPEN") return fail("programs.errors.notOpen");

  const member = await db.programMember.findUnique({
    where: {
      programId_creatorProfileId: {
        programId: params.programId,
        creatorProfileId: creator.id,
      },
    },
  });
  if (!member) return fail("programs.errors.notMember");

  const expectedPrefix = `programs/${params.programId}/videos/${creator.id}/${params.version}/`;
  if (!params.videoKey.startsWith(expectedPrefix)) return fail("form.errors.forbidden");
  if (!(await objectExists(params.videoKey))) return fail("uploads.errors.notUploaded");

  const existing = await db.programVideo.findUnique({
    where: {
      programId_creatorProfileId_version: {
        programId: params.programId,
        creatorProfileId: creator.id,
        version: params.version,
      },
    },
  });
  if (existing) return fail("orders.errors.versionExists");

  await db.programVideo.create({
    data: {
      programId: params.programId,
      creatorProfileId: creator.id,
      version: params.version,
      videoKey: params.videoKey,
      status: "PENDING_REVIEW",
      processingStatus: "UPLOADED",
    },
  });
  await notify({
    userId: program.brandProfile.userId,
    type: "program.video_submitted",
    key: "programVideoSubmitted",
    params: { title: program.title, creator: member.promoCode },
    link: `/brand/programs/${params.programId}`,
  });
  return success();
}

export async function reviewProgramVideoAction(
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const parsed = programVideoFeedbackSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const { videoId, approve, feedback } = parsed.data;

  const video = await db.programVideo.findUnique({
    where: { id: videoId },
    include: {
      program: { include: { brandProfile: { select: { userId: true } } } },
      creatorProfile: { select: { userId: true } },
    },
  });
  if (!video) return fail("form.errors.notFound");
  if (video.program.brandProfile.userId !== session.user.id) {
    return fail("form.errors.forbidden");
  }
  if (video.status !== "PENDING_REVIEW") return fail("programs.errors.alreadyReviewed");

  if (!approve && !feedback) return fail("programs.errors.feedbackRequired");

  await db.programVideo.update({
    where: { id: videoId },
    data: { status: approve ? "APPROVED" : "REJECTED", feedback: feedback || null },
  });
  await notify({
    userId: video.creatorProfile.userId,
    type: approve ? "program.video_approved" : "program.video_rejected",
    key: approve ? "programVideoApproved" : "programVideoRejected",
    params: { title: video.program.title },
    link: `/creator/programs/${video.programId}`,
    email: true,
  });
  return success();
}

/** Brand confirms a sale made with a member's promo code. */
export async function confirmSaleAction(
  input: unknown,
): Promise<ActionResult<{ commission: number }>> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const parsed = confirmSaleSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const data = parsed.data;

  const program = await db.program.findUnique({
    where: { id: data.programId },
    include: { brandProfile: { select: { userId: true } } },
  });
  if (!program) return fail("form.errors.notFound");
  if (program.brandProfile.userId !== session.user.id) {
    return fail("form.errors.forbidden");
  }

  const member = await db.programMember.findUnique({
    where: { promoCode: data.promoCode },
    include: { creatorProfile: { select: { id: true, userId: true } } },
  });
  if (!member || member.programId !== program.id) {
    return fail("programs.errors.unknownPromoCode");
  }

  if (data.productId) {
    const product = await db.programProduct.findUnique({
      where: { id: data.productId },
    });
    if (!product || product.programId !== program.id) {
      return fail("form.errors.notFound");
    }
  }

  const breakdown = calcProgramCommission(
    {
      commissionType: program.commissionType,
      commissionValue: program.commissionValue,
      platformCommissionPercent: program.platformCommissionPercent,
    },
    data.saleAmount,
    data.quantity,
  );

  if (programAvailableBalance(program) < breakdown.commission) {
    return fail("programs.errors.insufficientFunds");
  }

  const entries = ledgerEntriesForProgramSale({
    program,
    creatorProfileId: member.creatorProfile.id,
    creatorNet: breakdown.creatorNet,
    platformFee: breakdown.platformFee,
    promoCode: member.promoCode,
  });
  assertEntriesSumToZero(entries);

  await db.$transaction(async (tx) => {
    await tx.ledgerEntry.createMany({
      data: entries.map((e) => ({
        ...e,
        programId: program.id,
        creatorProfileId: e.creatorProfileId ?? null,
      })),
    });
    await tx.programSale.create({
      data: {
        programId: program.id,
        creatorProfileId: member.creatorProfile.id,
        productId: data.productId || null,
        quantity: data.quantity,
        saleAmount: data.saleAmount,
        commission: breakdown.commission,
        platformFee: breakdown.platformFee,
        creatorNet: breakdown.creatorNet,
        promoCode: member.promoCode,
        note: data.note || null,
        confirmedByUserId: session.user!.id,
      },
    });
    await tx.program.update({
      where: { id: program.id },
      data: { commissionsPaidTotal: { increment: breakdown.commission } },
    });
  });

  await notify({
    userId: member.creatorProfile.userId,
    type: "program.sale_confirmed",
    key: "programSaleConfirmed",
    params: {
      title: program.title,
      amount: formatDZD(breakdown.creatorNet),
      code: member.promoCode,
    },
    link: `/creator/programs/${program.id}`,
    email: true,
  });
  return success({ commission: breakdown.commission });
}

// ─── Sample requests ─────────────────────────────────────────────────────────

export async function requestSampleAction(
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const parsed = sampleRequestSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const data = parsed.data;

  const creator = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!creator) return fail("creators.errors.noProfile");

  const program = await db.program.findUnique({
    where: { id: data.programId },
    include: { brandProfile: { select: { userId: true } } },
  });
  if (!program || !program.offersSamples || program.status !== "OPEN") {
    return fail("programs.errors.noSamples");
  }

  const member = await db.programMember.findUnique({
    where: {
      programId_creatorProfileId: {
        programId: program.id,
        creatorProfileId: creator.id,
      },
    },
  });
  if (!member) return fail("programs.errors.notMember");

  const openRequest = await db.sampleRequest.findFirst({
    where: { programId: program.id, creatorProfileId: creator.id, status: "REQUESTED" },
  });
  if (openRequest) return fail("programs.errors.samplePending");

  await db.sampleRequest.create({
    data: {
      programId: program.id,
      creatorProfileId: creator.id,
      productId: data.productId || null,
      fullName: data.fullName,
      phone: data.phone,
      wilayaId: data.wilayaId,
      addressNote: data.addressNote,
      status: "REQUESTED",
    },
  });
  await notify({
    userId: program.brandProfile.userId,
    type: "program.joined",
    key: "sampleRequested",
    params: { title: program.title, creator: creator.displayName },
    link: `/brand/programs/${program.id}`,
  });
  return success();
}

export async function updateSampleStatusAction(
  input: unknown,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  const parsed = sampleStatusSchema.safeParse(input);
  if (!parsed.success) return fail(zodError(parsed.error));
  const { sampleId, status, trackingNumber } = parsed.data;

  const request = await db.sampleRequest.findUnique({
    where: { id: sampleId },
    include: {
      program: { include: { brandProfile: { select: { userId: true } } } },
      creatorProfile: { select: { userId: true } },
    },
  });
  if (!request) return fail("form.errors.notFound");
  if (request.program.brandProfile.userId !== session.user.id) {
    return fail("form.errors.forbidden");
  }
  if (status === "SHIPPED" && !trackingNumber) {
    return fail("programs.errors.trackingRequired");
  }

  await db.sampleRequest.update({
    where: { id: sampleId },
    data: { status, trackingNumber: trackingNumber || null },
  });
  if (status === "SHIPPED") {
    await notify({
      userId: request.creatorProfile.userId,
      type: "program.sample_shipped",
      key: "sampleShipped",
      params: { title: request.program.title, tracking: trackingNumber ?? "" },
      link: `/creator/programs/${request.programId}`,
      email: true,
    });
  }
  return success();
}
