"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Inbox, MessageSquare, Send } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { http } from "@/lib/api";
import { friendlyMessage } from "@/lib/errors";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import type { ChatMessage, ConversationDto } from "../types";
import { dk } from "../lib/keys";
import { useDoctorSession } from "../lib/session";
import { subscribeStream } from "../components/usePortalStream";
import { PageHeader } from "../components/PageHeader";

function clockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export default function DoctorChatPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const session = useDoctorSession();
  const meId = session.data?.id;

  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [typingFrom, setTypingFrom] = useState<string | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);

  const conversations = useQuery({
    queryKey: dk.conversations,
    queryFn: () => http.get<ConversationDto[]>("/messages/conversations"),
    staleTime: 15_000,
  });

  // Support /doctor/chat?c=<id> deep links without pulling `useSearchParams`
  // (and its Suspense requirement) into the page module.
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("c");
    if (fromUrl) setActiveId(fromUrl);
  }, []);

  const thread = useQuery({
    queryKey: dk.thread(activeId ?? "none"),
    queryFn: () =>
      http.get<ChatMessage[]>(`/messages/conversations/${activeId}/messages`),
    enabled: activeId !== null,
  });

  /* ── Live: `message` + `typing` SSE events ─────────────────────────── */
  useEffect(() => {
    const unsubscribe = subscribeStream((event) => {
      if (event.type === "message") {
        const message = event.payload;
        if (activeId && message.conversationId === activeId) {
          queryClient.setQueryData<ChatMessage[]>(dk.thread(activeId), (old) => {
            if (!old) return old;
            if (old.some((row) => row.id === message.id)) return old;
            return [...old, message];
          });
        }
        void queryClient.invalidateQueries({ queryKey: dk.conversations });
        return;
      }
      if (event.type === "typing") {
        const typing = event.payload;
        if (typing.conversationId !== activeId) return;
        if (meId && typing.userId === meId) return;
        setTypingFrom(typing.isTyping ? typing.userId : null);
      }
    });
    return unsubscribe;
  }, [activeId, meId, queryClient]);

  useEffect(() => {
    setTypingFrom(null);
  }, [activeId]);

  useEffect(() => {
    const node = threadRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [thread.data, typingFrom]);

  const send = useMutation({
    mutationFn: (body: string) =>
      http.post<ChatMessage>(`/messages/conversations/${activeId}/messages`, { body }),
    onSuccess: (created) => {
      setDraft("");
      if (created?.conversationId) {
        queryClient.setQueryData<ChatMessage[]>(dk.thread(created.conversationId), (old) => {
          if (!old) return old;
          if (old.some((row) => row.id === created.id)) return old;
          return [...old, created];
        });
      }
      void queryClient.invalidateQueries({ queryKey: dk.conversations });
    },
    onError: (error) => toast.error("Message not sent", friendlyMessage(error)),
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !activeId || send.isPending) return;
    send.mutate(body);
  };

  const rows = conversations.data ?? [];
  const active = useMemo(
    () => rows.find((row) => row.id === activeId) ?? null,
    [rows, activeId]
  );
  const messages = thread.data ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Secure messaging"
        title="Patient conversations"
        description="Messages arrive over the platform stream the moment they are sent. Conversations open from an appointment — only patients can start one."
      />

      <div className="grid gap-4 lg:grid-cols-[21rem_minmax(0,1fr)]">
        {/* Inbox */}
        <section
          className={cn("doc-panel overflow-hidden", activeId && "hidden lg:block")}
          aria-label="Conversations"
        >
          <div className="doc-panel-head">
            <p className="label-eyebrow">Inbox</p>
            <span className="font-mono text-[0.63rem] uppercase tracking-[0.14em] text-muted">
              {conversations.isLoading ? "loading…" : `${rows.length} threads`}
            </span>
          </div>

          <div className="max-h-[62vh] overflow-y-auto">
            {conversations.isLoading ? (
              <div className="space-y-2 p-3" aria-hidden="true">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="flex items-center gap-3 rounded-xl border border-line p-3">
                    <Skeleton className="h-9 w-9 rounded-full" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-1/2" />
                      <Skeleton className="h-3 w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : conversations.isError ? (
              <div className="p-3">
                <ErrorState
                  error={conversations.error}
                  onRetry={() => conversations.refetch()}
                  compact
                />
              </div>
            ) : rows.length === 0 ? (
              <div className="p-3">
                <EmptyState
                  icon={<MessageSquare className="h-6 w-6" aria-hidden="true" />}
                  title="No conversations yet"
                  description="When a patient messages you from an appointment, the thread appears here."
                  className="border-0 shadow-none"
                />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {rows.map((row, index) => (
                  <li key={row.id} className="doc-rise" style={{ "--i": Math.min(index, 8) } as CSSProperties}>
                    <button
                      type="button"
                      onClick={() => setActiveId(row.id)}
                      aria-current={row.id === activeId ? "true" : undefined}
                      className={cn(
                        "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors",
                        row.id === activeId ? "bg-primary-soft/70" : "hover:bg-surface-2/70"
                      )}
                    >
                      <Avatar name={row.patient.fullName} src={row.patient.avatarUrl} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-medium text-ink">
                            {row.patient.fullName}
                          </span>
                          <span className="shrink-0 font-mono text-[0.6rem] uppercase tracking-[0.1em] text-muted">
                            {row.lastMessageAt ? relativeTime(row.lastMessageAt) : ""}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted">
                          {row.lastMessage?.body ?? "No messages yet"}
                        </span>
                      </span>
                      {row.unreadCount > 0 ? (
                        <span className="mt-1 h-4 min-w-[1.05rem] shrink-0 rounded-pill bg-accent px-1 text-center font-mono text-[0.6rem] leading-4 text-white">
                          {row.unreadCount}
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Thread */}
        <section
          className={cn("doc-panel flex min-h-[26rem] flex-col overflow-hidden", !activeId && "hidden lg:flex")}
          aria-label="Conversation"
        >
          {activeId === null ? (
            <div className="m-auto p-6">
              <EmptyState
                icon={<Inbox className="h-6 w-6" aria-hidden="true" />}
                title="Pick a conversation"
                description="Choose a patient on the left to read and reply."
                className="border-0 shadow-none"
              />
            </div>
          ) : (
            <>
              <div className="doc-panel-head">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveId(null)}
                    aria-label="Back to the inbox"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:text-ink lg:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <Avatar name={active?.patient.fullName ?? "Patient"} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {active?.patient.fullName ?? "Conversation"}
                    </p>
                    <p className="truncate font-mono text-[0.6rem] uppercase tracking-[0.14em] text-muted">
                      {typingFrom ? "typing…" : active?.appointmentId ? "linked to an appointment" : "general thread"}
                    </p>
                  </div>
                </div>
                {active?.appointmentId ? (
                  <Link
                    href={`/doctor/appointments/${active.appointmentId}`}
                    className="text-sm font-medium text-primary-ink hover:underline"
                  >
                    View appointment
                  </Link>
                ) : null}
              </div>

              <div ref={threadRef} className="doc-thread min-h-0 flex-1 overflow-y-auto bg-surface-2/40">
                {thread.isLoading ? (
                  <div className="space-y-3" aria-hidden="true">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <Skeleton
                        key={index}
                        className={cn("h-10 rounded-2xl", index % 2 ? "ml-auto w-1/2" : "w-2/3")}
                      />
                    ))}
                  </div>
                ) : thread.isError ? (
                  <ErrorState error={thread.error} onRetry={() => thread.refetch()} compact />
                ) : messages.length === 0 ? (
                  <EmptyState
                    title="No messages yet"
                    description="Say hello — the patient is notified straight away."
                    className="mt-6 border-0 shadow-none"
                  />
                ) : (
                  messages.map((message, index) => {
                    const mine = meId ? message.senderId === meId : false;
                    return (
                      <div
                        key={message.id}
                        className={cn("doc-bubble doc-rise", mine && "self-end")}
                        data-mine={mine}
                        style={{ "--i": Math.min(index, 8) } as CSSProperties}
                      >
                        {message.body}
                        <span className="doc-bubble-time">
                          {message.sender && !mine ? `${message.sender.fullName} · ` : ""}
                          {clockTime(message.createdAt)}
                        </span>
                      </div>
                    );
                  })
                )}

                {typingFrom ? (
                  <p className="self-start px-1 text-xs italic text-muted" role="status" aria-live="polite">
                    The patient is typing…
                  </p>
                ) : null}
              </div>

              <form
                onSubmit={onSubmit}
                className="flex items-end gap-2 border-t border-line bg-surface p-3"
              >
                <div className="flex-1">
                  <Input
                    label="Message"
                    labelHidden
                    placeholder="Type your reply…"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    maxLength={4000}
                  />
                </div>
                <Button
                  type="submit"
                  loading={send.isPending}
                  disabled={!draft.trim()}
                  iconLeft={<Send className="h-4 w-4" aria-hidden="true" />}
                >
                  Send
                </Button>
              </form>
            </>
          )}
        </section>
      </div>
    </>
  );
}
