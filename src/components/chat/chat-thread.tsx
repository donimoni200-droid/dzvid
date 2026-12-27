"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { sendMessageAction, markConversationReadAction } from "@/server/actions/chat";
import { useI18nError } from "@/lib/form-errors";
import { cn } from "@/lib/utils";

interface ChatMessageView {
  id: string;
  senderId: string;
  mine: boolean;
  body: string;
  attachmentKey: string | null;
  createdAt: string;
}

/**
 * Live chat thread — polls /api/chat/[id] every 5s while open
 * (TanStack Query refetchInterval).
 */
export function ChatThread({
  conversationId,
  myUserId,
}: {
  conversationId: string;
  myUserId: string;
}) {
  const t = useTranslations("chat");
  const tErr = useI18nError();
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["chat", conversationId],
    queryFn: async () => {
      const res = await fetch(`/api/chat/${conversationId}`, { cache: "no-store" });
      if (!res.ok) throw new Error("failed");
      return (await res.json()) as {
        messages: ChatMessageView[];
        partnerLastReadAt: string | null;
      };
    },
    refetchInterval: 5000,
  });

  useEffect(() => {
    void markConversationReadAction(conversationId);
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [data?.messages.length]);

  return (
    <div className="flex h-[70vh] flex-col">
      <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto px-1 py-2">
        {isLoading ? (
          <div className="text-muted-foreground flex h-full items-center justify-center">
            <Loader2 className="size-6 animate-spin" />
          </div>
        ) : (
          <>
            {(data?.messages ?? []).map((m) => (
              <div
                key={m.id}
                className={cn("flex", m.mine ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm",
                    m.mine
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground",
                  )}
                >
                  <p className="whitespace-pre-line">{m.body}</p>
                  <p
                    className={cn(
                      "mt-1 text-[10px] opacity-70",
                    )}
                    dir="ltr"
                  >
                    {new Date(m.createdAt).toLocaleTimeString("en-GB", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Africa/Algiers",
                    })}
                  </p>
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      <form
        className="mt-3 flex items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!body.trim()) return;
          setBusy(true);
          const res = await sendMessageAction({ conversationId, body });
          setBusy(false);
          if (!res.ok) {
            toast.error(tErr(res.error));
            return;
          }
          setBody("");
          void queryClient.invalidateQueries({ queryKey: ["chat", conversationId] });
        }}
      >
        <Textarea
          rows={1}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("messagePlaceholder")}
          maxLength={2000}
          className="min-h-11 flex-1 resize-none"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <Button type="submit" size="icon" variant="cta" disabled={busy || !body.trim()}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4 rtl:rotate-180" />}
        </Button>
      </form>
    </div>
  );
}
