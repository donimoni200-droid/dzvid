import { db } from "@/server/db";
import { auth } from "@/server/auth";

/** CSV export of the whole ledger (admin only). */
export async function GET(): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return new Response("Forbidden", { status: 403 });
  }

  const entries = await db.ledgerEntry.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      createdAt: true,
      account: true,
      amount: true,
      description: true,
      creatorProfileId: true,
      orderId: true,
      programId: true,
      payoutRequestId: true,
    },
  });

  const header =
    "date,account,amount_dzd,description,creator_profile_id,order_id,program_id,payout_request_id";
  const rows = entries.map((e) =>
    [
      e.createdAt.toISOString(),
      e.account,
      String(e.amount),
      `"${e.description.replace(/"/g, '""')}"`,
      e.creatorProfileId ?? "",
      e.orderId ?? "",
      e.programId ?? "",
      e.payoutRequestId ?? "",
    ].join(","),
  );

  return new Response([header, ...rows].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="dzvid-ledger.csv"',
    },
  });
}

export const dynamic = "force-dynamic";
