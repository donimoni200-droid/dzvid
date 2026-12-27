import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { MessageSquare } from "lucide-react";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { getLocale } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("chat");
  return { title: t("listTitle") };
}

export default async function MessagesPage() {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user?.id) redirect(`/${locale}/login`);
  const t = await getTranslations("chat");

  const conversations = await db.conversationParticipant.findMany({
    where: { userId: session.user.id },
    include: {
      conversation: {
        include: {
          messages: { orderBy: { createdAt: "desc" }, take: 1 },
          application: { select: { brief: { select: { title: true } } } },
          invitation: { select: { brief: { select: { title: true } } } },
          program: { select: { title: true } },
        },
      },
    },
    orderBy: { conversation: { createdAt: "desc" } },
    take: 50,
  });

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10">
      <h1 className="text-2xl font-extrabold">{t("listTitle")}</h1>
      {conversations.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title={t("empty")}
          description={t("emptyHint")}
        />
      ) : (
        <div className="bg-card overflow-hidden rounded-2xl border shadow-sm">
          <ul className="divide-y">
            {conversations.map(({ conversation }) => {
              const last = conversation.messages[0];
              const title =
                conversation.application?.brief.title ??
                conversation.invitation?.brief.title ??
                conversation.program?.title ??
                t("orderChat");
              return (
                <li key={conversation.id}>
                  <Link
                    href={`/messages/${conversation.id}`}
                    className="hover:bg-accent/40 flex items-center justify-between gap-3 px-5 py-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{title}</p>
                      <p className="text-muted-foreground truncate text-xs">
                        {last ? last.body : t("noMessages")}
                      </p>
                    </div>
                    <span className="text-muted-foreground shrink-0 text-xs">
                      {t(`types.${conversation.type}`)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
