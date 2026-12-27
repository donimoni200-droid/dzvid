import { db } from "@/server/db";
import { auth } from "@/server/auth";

/**
 * Unread notification count for the header badge
 * (TanStack Query, refetchInterval: 30s).
 */

export async function GET(): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ count: 0 });
  }
  const count = await db.notification.count({
    where: { userId: session.user.id, readAt: null },
  });
  return Response.json({ count });
}

export const dynamic = "force-dynamic";
