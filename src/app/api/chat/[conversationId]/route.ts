import { db } from "@/server/db";
import { auth } from "@/server/auth";

/**
 * Chat polling endpoint (TanStack Query, refetchInterval: 5s when a thread
 * is open). Returns messages created after `after` plus the read state.
 */

export async function GET(
  req: Request,
  ctx: { params: Promise<{ conversationId: string }> },
): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id) return new Response("Unauthorized", { status: 401 });

  const { conversationId } = await ctx.params;
  const participant = await db.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId: session.user.id } },
  });
  if (!participant) return new Response("Forbidden", { status: 403 });

  const url = new URL(req.url);
  const afterParam = url.searchParams.get("after");
  const after = afterParam ? new Date(afterParam) : null;

  const messages = await db.message.findMany({
    where: { conversationId, ...(after && !Number.isNaN(after.getTime()) ? { createdAt: { gt: after } } : {}) },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: { sender: { select: { id: true } } },
  });

  const others = await db.conversationParticipant.findMany({
    where: { conversationId, userId: { not: session.user.id } },
    select: { lastReadAt: true },
  });
  const partnerLastReadAt = others.reduce<Date | null>(
    (max, p) => (!max || p.lastReadAt > max ? p.lastReadAt : max),
    null,
  );

  return Response.json({
    messages: messages.map((m) => ({
      id: m.id,
      senderId: m.sender.id,
      mine: m.sender.id === session.user.id,
      body: m.body,
      attachmentKey: m.attachmentKey,
      createdAt: m.createdAt.toISOString(),
    })),
    partnerLastReadAt: partnerLastReadAt?.toISOString() ?? null,
    now: new Date().toISOString(),
  });
}

export const dynamic = "force-dynamic";
