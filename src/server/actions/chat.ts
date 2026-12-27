"use server";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { headers } from "next/headers";
import { chatMessageSchema } from "@/lib/schemas";
import { fail, success, zodError, type ActionResult } from "./helpers";

/**
 * Chat: server actions for sending; message polling happens through
 * /api/chat/[conversationId] (TanStack Query, 5s while a thread is open,
 * 30s for the unread badge).
 */

export async function sendMessageAction(params: {
  conversationId: string;
  body: string;
  attachmentKey?: string;
}): Promise<ActionResult<{ messageId: string }>> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");

  const parsed = chatMessageSchema.safeParse({
    conversationId: params.conversationId,
    body: params.body || " ",
  });
  if (!parsed.success) return fail(zodError(parsed.error));
  if (!params.body.trim() && !params.attachmentKey) {
    return fail("form.errors.required");
  }

  const rl = rateLimit(
    `chat:${session.user.id}:${clientIp(await headers())}`,
    60,
    60_000,
  );
  if (!rl.ok) return fail("form.errors.tooManyAttempts");

  const participant = await db.conversationParticipant.findUnique({
    where: {
      conversationId_userId: {
        conversationId: params.conversationId,
        userId: session.user.id,
      },
    },
  });
  if (!participant) return fail("form.errors.forbidden");

  const message = await db.message.create({
    data: {
      conversationId: params.conversationId,
      senderUserId: session.user.id,
      body: params.body.trim(),
      attachmentKey: params.attachmentKey ?? null,
    },
  });
  return success({ messageId: message.id });
}

export async function markConversationReadAction(
  conversationId: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) return fail("form.errors.mustSignIn");
  await db.conversationParticipant.update({
    where: {
      conversationId_userId: { conversationId, userId: session.user.id },
    },
    data: { lastReadAt: new Date() },
  });
  return success();
}
