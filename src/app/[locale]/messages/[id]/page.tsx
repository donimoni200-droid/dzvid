import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ShieldAlert } from "lucide-react";

import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { ChatThread } from "@/components/chat/chat-thread";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("chat");
  return { title: t("threadTitle") };
}

export default async function ChatThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user?.id) redirect(`/${locale}/login`);
  const { id } = await params;
  const t = await getTranslations("chat");

  const participant = await db.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId: id, userId: session.user.id } },
    include: {
      conversation: {
        include: {
          application: { select: { brief: { select: { title: true } } } },
          invitation: { select: { brief: { select: { title: true } } } },
          program: { select: { title: true } },
        },
      },
    },
  });
  if (!participant) notFound();

  const title =
    participant.conversation.application?.brief.title ??
    participant.conversation.invitation?.brief.title ??
    participant.conversation.program?.title ??
    t("orderChat");

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="truncate text-xl font-extrabold">{title}</h1>
        <Link
          href="/messages"
          className="text-muted-foreground hover:text-foreground text-sm font-medium"
        >
          {t("backToList")}
        </Link>
      </div>

      <div className="bg-accent/50 text-accent-foreground flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium">
        <ShieldAlert className="size-4 shrink-0" />
        {t("safetyBanner")}
      </div>

      <div className="bg-card rounded-2xl border p-4 shadow-sm">
        <ChatThread conversationId={id} myUserId={session.user.id} />
      </div>
    </div>
  );
}
