"use server";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import {
  avatarKey,
  chatAttachmentKey,
  createUploadTarget,
  isAllowedFile,
  logoKey,
  portfolioVideoKey,
  programVideoKey,
  submissionVideoKey,
} from "@/server/storage";
import { fail, success, type ActionResult } from "./helpers";

/**
 * Issues a pre-validated upload target. The client flow is:
 *   1. call this action with the file metadata (name + size + kind + context)
 *   2. PUT the file bytes to the returned uploadUrl
 *      (or POST it to /api/uploads/direct in local-storage dev mode)
 *   3. call the matching finalize action (submission / program video / portfolio …)
 */

export interface UploadTicket {
  mode: "presigned" | "direct";
  key: string;
  uploadUrl: string;
  method: "PUT" | "POST";
}

function extOf(fileName: string): string {
  const parts = fileName.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

export async function requestSubmissionUploadAction(params: {
  orderId: string;
  version: number;
  fileName: string;
  sizeBytes: number;
}): Promise<ActionResult<UploadTicket>> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");

  const order = await db.order.findUnique({
    where: { id: params.orderId },
    include: {
      creatorProfile: { select: { userId: true } },
      brandProfile: { select: { userId: true } },
    },
  });
  if (!order) return fail("form.errors.notFound");
  if (order.creatorProfile.userId !== session.user.id) return fail("form.errors.forbidden");
  if (!["IN_PROGRESS", "REVISION_REQUESTED"].includes(order.status)) {
    return fail("orders.errors.cannotSubmit");
  }

  const ext = extOf(params.fileName);
  if (!isAllowedFile(ext, params.sizeBytes, "video")) {
    return fail("uploads.errors.videoInvalid");
  }
  const key = submissionVideoKey(order.id, params.version, ext);
  const target = await createUploadTarget(key);
  return success({
    mode: target.mode,
    key: target.key,
    uploadUrl: target.uploadUrl,
    method: target.method,
  });
}

export async function requestProgramVideoUploadAction(params: {
  programId: string;
  version: number;
  fileName: string;
  sizeBytes: number;
}): Promise<ActionResult<UploadTicket>> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");

  const profile = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!profile) return fail("form.errors.forbidden");

  const member = await db.programMember.findUnique({
    where: {
      programId_creatorProfileId: {
        programId: params.programId,
        creatorProfileId: profile.id,
      },
    },
  });
  if (!member) return fail("programs.errors.notMember");

  const program = await db.program.findUnique({
    where: { id: params.programId },
    select: { status: true },
  });
  if (!program || program.status !== "OPEN") return fail("programs.errors.notOpen");

  const ext = extOf(params.fileName);
  if (!isAllowedFile(ext, params.sizeBytes, "video")) {
    return fail("uploads.errors.videoInvalid");
  }
  const key = programVideoKey(params.programId, profile.id, params.version, ext);
  const target = await createUploadTarget(key);
  return success({
    mode: target.mode,
    key: target.key,
    uploadUrl: target.uploadUrl,
    method: target.method,
  });
}

export async function requestPortfolioUploadAction(params: {
  fileName: string;
  sizeBytes: number;
}): Promise<ActionResult<UploadTicket>> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CREATOR") {
    return fail("form.errors.forbidden");
  }
  const profile = await db.creatorProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!profile) return fail("form.errors.forbidden");

  const ext = extOf(params.fileName);
  if (!isAllowedFile(ext, params.sizeBytes, "video")) {
    return fail("uploads.errors.videoInvalid");
  }
  const target = await createUploadTarget(portfolioVideoKey(profile.id, ext));
  return success({
    mode: target.mode,
    key: target.key,
    uploadUrl: target.uploadUrl,
    method: target.method,
  });
}

export async function requestImageUploadAction(params: {
  kind: "avatar" | "logo";
  fileName: string;
  sizeBytes: number;
}): Promise<ActionResult<UploadTicket>> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");

  const ext = extOf(params.fileName);
  if (!isAllowedFile(ext, params.sizeBytes, "image")) {
    return fail("uploads.errors.imageInvalid");
  }

  let key: string;
  if (params.kind === "avatar") {
    const profile = await db.creatorProfile.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });
    if (!profile) return fail("form.errors.forbidden");
    key = avatarKey(profile.id, ext);
  } else {
    const profile = await db.brandProfile.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });
    if (!profile) return fail("form.errors.forbidden");
    key = logoKey(profile.id, ext);
  }
  const target = await createUploadTarget(key);
  return success({
    mode: target.mode,
    key: target.key,
    uploadUrl: target.uploadUrl,
    method: target.method,
  });
}

export async function requestChatAttachmentUploadAction(params: {
  conversationId: string;
  fileName: string;
  sizeBytes: number;
}): Promise<ActionResult<UploadTicket>> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");

  const participant = await db.conversationParticipant.findUnique({
    where: {
      conversationId_userId: {
        conversationId: params.conversationId,
        userId: session.user.id,
      },
    },
  });
  if (!participant) return fail("form.errors.forbidden");

  const ext = extOf(params.fileName);
  if (!isAllowedFile(ext, params.sizeBytes, "chat")) {
    return fail("uploads.errors.attachmentInvalid");
  }
  const target = await createUploadTarget(
    chatAttachmentKey(params.conversationId, ext),
  );
  return success({
    mode: target.mode,
    key: target.key,
    uploadUrl: target.uploadUrl,
    method: target.method,
  });
}
