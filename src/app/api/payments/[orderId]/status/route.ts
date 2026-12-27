import { db } from "@/server/db";
import { auth } from "@/server/auth";

/** Lightweight order-status poll for the payment success page. */
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ orderId: string }> },
): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { orderId } = await ctx.params;
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { status: true, brandProfile: { select: { userId: true } } },
  });
  if (!order || order.brandProfile.userId !== session.user.id) {
    return new Response("Not found", { status: 404 });
  }
  return Response.json({ status: order.status });
}

export const dynamic = "force-dynamic";
