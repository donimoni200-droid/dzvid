import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { MessageSquare, Receipt, Truck } from "lucide-react";

import { formatDZD, formatDate, daysUntil } from "@/lib/formatting";
import { db } from "@/server/db";
import { auth } from "@/server/auth";
import { getMediaUrl } from "@/server/storage";
import { findOrderForUser } from "@/server/orders/service";
import { StatusBadge } from "@/components/shared/status-badge";
import { OrderActions } from "@/components/orders/order-actions";
import { SubmitVersionPanel, OrderChatBox } from "@/components/orders/submit-panel";
import { ReviewForm } from "@/components/orders/review-form";
import { SubmissionVideo } from "@/components/orders/submission-video";
import { Link } from "@/i18n/navigation";

/**
 * Shared order detail for /creator/orders/[id] and /brand/orders/[id].
 * All permissions are re-verified server side; presigned media URLs are
 * generated here and passed to the client players.
 */
export async function OrderDetail({
  orderId,
  viewerRole,
}: {
  orderId: string;
  viewerRole: "brand" | "creator";
}) {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user?.id) redirect(`/${locale}/login`);

  const order = await findOrderForUser(orderId);
  if (!order) notFound();

  const isBrand = order.brandProfile.userId === session.user.id;
  const isCreator = order.creatorProfile.userId === session.user.id;
  if (!isBrand && !isCreator) notFound();
  const actualRole: "brand" | "creator" = isBrand ? "brand" : "creator";

  const t = await getTranslations("orders.detail");
  const tStatus = await getTranslations("statuses");

  const isCompleted = order.status === "COMPLETED";
  const latest = order.submissions[order.submissions.length - 1] ?? null;
  const nextVersion = (latest?.version ?? 0) + 1;

  // Presigned (or local) media URLs for every submission.
  const submissions = await Promise.all(
    order.submissions.map(async (s) => ({
      id: s.id,
      version: s.version,
      status: s.status,
      processingStatus: s.processingStatus,
      note: s.note,
      feedback: s.feedback,
      videoUrl: await getMediaUrl(s.videoKey),
      previewUrl: s.previewKey ? await getMediaUrl(s.previewKey) : null,
      thumbnailUrl: s.thumbnailKey ? await getMediaUrl(s.thumbnailKey) : null,
    })),
  );

  const brandName = order.brandProfile
    ? (await db.brandProfile.findUnique({ where: { id: order.brandProfile.id }, select: { companyName: true } }))?.companyName ?? ""
    : "";
  const creatorName = order.creatorProfile.displayName;
  void brandName;

  const paid = order.status !== "PENDING_PAYMENT";
  const canSubmit =
    actualRole === "creator" && ["IN_PROGRESS", "REVISION_REQUESTED"].includes(order.status);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-card rounded-2xl border p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold">{order.title}</h1>
              <StatusBadge status={order.status} label={tStatus(`order.${order.status}`)} />
            </div>
            <p className="text-muted-foreground mt-1 text-sm">
              {order.code} ·{" "}
              {viewerRole === "brand"
                ? t("withCreator", { name: creatorName })
                : t("withBrand", { name: brandName })}
            </p>
          </div>
          <div className="text-end">
            <p className="text-2xl font-extrabold">{formatDZD(order.total)}</p>
            <p className="text-muted-foreground text-xs">
              {t("dueDate")}:{" "}
              {order.dueAt
                ? `${formatDate(order.dueAt, locale)}${daysUntil(order.dueAt) >= 0 && !isCompleted ? ` · ${daysUntil(order.dueAt)}d` : ""}`
                : "—"}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="bg-muted/50 rounded-xl p-4 text-sm">
            <p className="text-muted-foreground mb-1 font-semibold">{t("amountsTitle")}</p>
            <dl className="space-y-1">
              <div className="flex justify-between">
                <dt>{t("subtotal")}</dt>
                <dd className="font-semibold">{formatDZD(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>{t("brandFee")}</dt>
                <dd className="font-semibold">{formatDZD(order.brandFee)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>{t("total")}</dt>
                <dd className="font-semibold">{formatDZD(order.total)}</dd>
              </div>
              <div className="flex justify-between border-t pt-1">
                <dt>{t("creatorEarnings")}</dt>
                <dd className="text-primary font-bold">{formatDZD(order.creatorEarnings)}</dd>
              </div>
            </dl>
          </div>
          <div className="bg-muted/50 space-y-2 rounded-xl p-4 text-sm">
            <p className="text-muted-foreground font-semibold">{t("detailsTitle")}</p>
            <p className="text-muted-foreground flex items-center gap-2 text-xs">
              <Receipt className="size-4" />
              {order.videoCount} × {formatDZD(order.pricePerVideo)} · {t("revisionsLeft", {
                left: Math.max(0, order.maxRevisions - order.revisionCount),
              })}
            </p>
            {order.brief?.shipsProduct ? (
              <p className="text-muted-foreground flex items-center gap-2 text-xs">
                <Truck className="size-4" />
                {order.trackingNumber
                  ? `${order.shippingCompany} · ${order.trackingNumber}`
                  : t("shippingPending")}
              </p>
            ) : null}
            <p className="text-muted-foreground whitespace-pre-line text-xs">
              {order.requirements}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <OrderActions
            orderId={order.id}
            viewerRole={actualRole}
            status={order.status}
            isPaid={paid}
            shipsProduct={Boolean(order.brief?.shipsProduct)}
            revisionCount={order.revisionCount}
            maxRevisions={order.maxRevisions}
            submittedCount={order.submissions.length}
          />
        </div>
      </div>

      {/* Payments */}
      {actualRole === "brand" && order.payments.length > 0 ? (
        <div className="bg-card rounded-2xl border p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold">{t("paymentsTitle")}</h2>
          <ul className="divide-y text-sm">
            {order.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2">
                <span className="text-muted-foreground">
                  {formatDate(p.createdAt, locale, { withTime: true })}
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-semibold">{formatDZD(p.amount)}</span>
                  <StatusBadge status={p.status} label={tStatus(`payment.${p.status}`)} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Submissions */}
        <div className="space-y-4">
          <div className="bg-card rounded-2xl border p-5 shadow-sm">
            <h2 className="mb-4 text-base font-bold">{t("videosTitle")}</h2>
            {submissions.length === 0 ? (
              <p className="text-muted-foreground py-6 text-center text-sm">
                {t("noSubmissions")}
              </p>
            ) : (
              <div className="space-y-6">
                {submissions
                  .slice()
                  .reverse()
                  .map((s) => (
                    <SubmissionVideo
                      key={s.id}
                      version={s.version}
                      status={s.status}
                      processingStatus={s.processingStatus}
                      videoUrl={s.videoUrl}
                      previewUrl={s.previewUrl}
                      thumbnailUrl={s.thumbnailUrl}
                      originalAvailable={isCompleted}
                    />
                  ))}
              </div>
            )}
          </div>

          {/* Timeline */}
          <div className="bg-card rounded-2xl border p-5 shadow-sm">
            <h2 className="mb-3 text-base font-bold">{t("timelineTitle")}</h2>
            <ol className="relative ms-3 border-s-2 ps-5">
              {order.statusHistory.map((h) => (
                <li key={h.id} className="mb-4 last:mb-0">
                  <p className="text-sm font-semibold">
                    {tStatus(`order.${h.toStatus}`)}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {formatDate(h.createdAt, locale, { withTime: true })}
                    {h.note ? ` — ${h.note}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          {canSubmit ? (
            <SubmitVersionPanel
              orderId={order.id}
              nextVersion={nextVersion}
              isRevision={order.status === "REVISION_REQUESTED"}
            />
          ) : null}

          {actualRole === "brand" && isCompleted && !order.review ? (
            <ReviewForm orderId={order.id} />
          ) : null}

          {order.review ? (
            <div className="bg-card rounded-2xl border p-5 shadow-sm">
              <h2 className="mb-2 text-base font-bold">{t("reviewTitle")}</h2>
              <p className="font-bold text-cta">{"★".repeat(order.review.rating)}</p>
              {order.review.comment ? (
                <p className="text-muted-foreground mt-1 text-sm">{order.review.comment}</p>
              ) : null}
            </div>
          ) : null}

          {order.conversation ? (
            <>
              <Link
                href={`/messages/${order.conversation.id}`}
                className="text-primary flex items-center gap-2 text-sm font-semibold hover:underline"
              >
                <MessageSquare className="size-4" />
                {t("openFullChat")}
              </Link>
              <OrderChatBox conversationId={order.conversation.id} />
            </>
          ) : null}

          {order.disputes.length > 0 ? (
            <div className="bg-destructive/5 rounded-2xl border border-destructive/30 p-5">
              <h2 className="mb-2 text-base font-bold">{t("disputeTitle")}</h2>
              {order.disputes.map((d) => (
                <div key={d.id} className="space-y-1 text-sm">
                  <StatusBadge status={d.status} label={tStatus(`dispute.${d.status}`)} />
                  <p className="text-muted-foreground">{d.reason}</p>
                  {d.resolutionNote ? (
                    <p className="font-medium">{d.resolutionNote}</p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
