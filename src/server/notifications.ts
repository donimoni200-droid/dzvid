import { getTranslations } from "next-intl/server";

import { db } from "@/server/db";
import { sendEventEmail } from "@/server/emails";

/**
 * In-app notifications (+ optional transactional email).
 * The title/body live under the "notifications" namespace of each locale
 * file and are resolved in the RECIPIENT's language.
 */

export type NotificationType =
  | "account.verified"
  | "account.rejected"
  | "order.funded"
  | "order.shipped"
  | "order.started"
  | "order.submitted"
  | "order.revision"
  | "order.approved"
  | "order.completed"
  | "order.auto_approved"
  | "order.cancelled"
  | "order.disputed"
  | "dispute.resolved"
  | "application.received"
  | "application.accepted"
  | "application.rejected"
  | "invitation.received"
  | "invitation.declined"
  | "program.joined"
  | "program.video_submitted"
  | "program.video_approved"
  | "program.video_rejected"
  | "program.sale_confirmed"
  | "program.sample_shipped"
  | "payout.paid"
  | "payout.rejected"
  | "message.received";

export interface NotifyOptions {
  userId: string;
  type: NotificationType;
  /** Key inside the "notifications" namespace, e.g. "orderFunded". */
  key: string;
  /** ICU params for the body (values must already be formatted strings). */
  params?: Record<string, string | number>;
  /** App path WITHOUT the locale prefix, e.g. "/creator/orders/123". */
  link?: string;
  /** Also send the title/body as a transactional email. */
  email?: boolean;
}

export async function notify(opts: NotifyOptions): Promise<void> {
  const user = await db.user.findUnique({
    where: { id: opts.userId },
    select: { locale: true, email: true },
  });
  if (!user) return;

  const t = await getTranslations({
    locale: user.locale,
    namespace: "notifications",
  });
  const title = t(`${opts.key}.title`);
  const body = t(`${opts.key}.body`, opts.params);
  const link = opts.link ? `/${user.locale}${opts.link}` : undefined;

  await db.notification.create({
    data: {
      userId: opts.userId,
      type: opts.type,
      title,
      body,
      link: link ?? null,
    },
  });

  if (opts.email) {
    const appUrl = process.env.APP_URL ?? "http://localhost:3000";
    await sendEventEmail({
      to: user.email,
      locale: user.locale,
      title,
      body,
      linkUrl: link ? `${appUrl}${link}` : undefined,
    });
  }
}

/** Convenience: notify several users with the same translated message. */
export async function notifyMany(
  opts: Omit<NotifyOptions, "userId"> & { userIds: string[] },
): Promise<void> {
  for (const userId of opts.userIds) {
    await notify({ ...opts, userId });
  }
}
