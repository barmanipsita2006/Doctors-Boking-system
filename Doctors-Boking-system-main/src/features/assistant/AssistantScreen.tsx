"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertOctagon,
  ArrowRight,
  MessageSquarePlus,
  PhoneCall,
  Send,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { http } from "@/lib/api";
import { qk } from "@/lib/queryKeys";
import { revealOnScroll, useMotionContext } from "@/lib/motion";
import { friendlyMessage, getErrorCode } from "@/lib/errors";
import { useRealtime } from "@/lib/realtime";
import { formatInr } from "@/lib/format";
import type { AiChatResponse, AiConversation, AiConversationDetail, DoctorCardDto } from "@/lib/types";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Rating } from "@/components/ui/Rating";
import { ErrorState } from "@/components/ui/ErrorState";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  emergency?: boolean;
  doctors?: DoctorCardDto[];
}

const PROMPTS = [
  "I have had a fever for 3 days — which doctor should I see?",
  "Show me dermatologists in Kolkata with video consultations",
  "What should I ask a cardiologist at my first visit?",
];

const TRANSPORT_LABEL: Record<string, string> = {
  sse: "Live · SSE stream",
  socket: "Live · stream",
  connecting: "Connecting to the live stream…",
  polling: "Live · polling every 30s",
  idle: "Offline updates",
};

export function AssistantScreen() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { transport } = useRealtime();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [emergency, setEmergency] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const conversationsQuery = useQuery({
    queryKey: qk.ai.conversations,
    queryFn: () => http.get<AiConversation[] | { data: AiConversation[] }>("/ai/conversations"),
    select: (value) => (Array.isArray(value) ? value : (value?.data ?? [])),
  });

  const detailQuery = useQuery({
    queryKey: qk.ai.conversation(activeId ?? "new"),
    queryFn: () => http.get<AiConversationDetail>(`/ai/conversations/${activeId}`),
    enabled: activeId !== null,
  });

  // Loading a stored conversation replaces the local transcript.
  useEffect(() => {
    const detail = detailQuery.data;
    if (!detail || !Array.isArray(detail.messages)) return;
    setMessages(
      detail.messages
        .filter((message) => message.role !== "system")
        .map((message) => ({
          id: message.id,
          role: message.role === "assistant" ? "assistant" : "user",
          content: message.content,
        }))
    );
  }, [detailQuery.data]);

  useEffect(() => {
    const node = logRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages.length, detailQuery.isPending]);

  const send = useMutation({
    mutationFn: (message: string) =>
      http.post<AiChatResponse>("/ai/chat", {
        message,
        ...(activeId ? { conversationId: activeId } : {}),
      }),
    onSuccess: (response) => {
      setMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: response.reply,
          emergency: response.emergency === true,
          doctors: response.sources?.doctors ?? [],
        },
      ]);
      if (response.emergency === true) setEmergency(true);
      if (response.conversationId && response.conversationId !== activeId) {
        setActiveId(response.conversationId);
      }
      setError(null);
      void queryClient.invalidateQueries({ queryKey: qk.ai.conversations });
    },
    onError: (err) => {
      const rateLimited = getErrorCode(err) === "RATE_LIMITED";
      setError(
        rateLimited
          ? "You have sent a lot of messages recently — wait a moment before asking again."
          : friendlyMessage(err, "The assistant could not answer that.")
      );
      setMessages((current) => current.slice(0, -1));
    },
  });

  const removeConversation = useMutation({
    mutationFn: (id: string) => http.delete<unknown>(`/ai/conversations/${id}`),
    onSuccess: (_result, id) => {
      if (id === activeId) startNewChat();
      void queryClient.invalidateQueries({ queryKey: qk.ai.conversations });
      toast.success("Conversation deleted");
    },
    onError: (err) => toast.error("Couldn't delete", friendlyMessage(err)),
  });

  const startNewChat = () => {
    setActiveId(null);
    setMessages([]);
    setEmergency(false);
    setError(null);
    setDraft("");
    inputRef.current?.focus();
  };

  const submit = (text: string) => {
    const message = text.trim();
    if (!message || send.isPending) return;
    setMessages((current) => [
      ...current,
      { id: `user-${Date.now()}`, role: "user", content: message },
    ]);
    setDraft("");
    setError(null);
    send.mutate(message);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(draft);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit(draft);
    }
  };

  useMotionContext(() => {
    const tweens = revealOnScroll("[data-assistant-reveal]");
    return () => tweens.forEach((tween) => tween.kill());
  }, []);

  const conversations = conversationsQuery.data ?? [];
  const streamLabel = TRANSPORT_LABEL[transport] ?? transport;

  const welcomeEmpty = useMemo(() => messages.length === 0, [messages]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
      <div data-assistant-reveal className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <p className="label-eyebrow">AI health assistant</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Ask anything about your care
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Symptom triage, speciality guidance and booking help. It suggests — your doctor
            decides. In an emergency it tells you to call.
          </p>
        </div>
        <p className="tabular font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
          {streamLabel}
        </p>
      </div>

      {emergency ? <EmergencyBanner /> : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-[16rem_1fr] lg:items-start">
        <aside data-assistant-reveal aria-label="Conversations" className="card p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="label-eyebrow">Conversations</h2>
            <Button
              variant="secondary"
              size="sm"
              onClick={startNewChat}
              iconLeft={<MessageSquarePlus className="h-4 w-4" aria-hidden="true" />}
            >
              New
            </Button>
          </div>

          <div className="mt-3">
            {conversationsQuery.isPending ? (
              <div aria-hidden="true" className="space-y-2">
                <div className="h-8 rounded bg-bone" />
                <div className="h-8 rounded bg-bone" />
                <div className="h-8 rounded bg-bone" />
              </div>
            ) : conversationsQuery.isError ? (
              <ErrorState
                compact
                error={conversationsQuery.error}
                onRetry={() => void conversationsQuery.refetch()}
              />
            ) : conversations.length === 0 ? (
              <p className="text-sm text-muted">No past conversations yet.</p>
            ) : (
              <ul className="max-h-[22rem] space-y-1 overflow-y-auto">
                {conversations.map((conversation) => (
                  <li key={conversation.id} className="group flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setActiveId(conversation.id)}
                      aria-current={activeId === conversation.id ? "true" : undefined}
                      className={cn(
                        "min-w-0 flex-1 truncate rounded-lg px-3 py-2 text-left text-sm transition",
                        activeId === conversation.id
                          ? "bg-primary-soft font-medium text-primary-ink"
                          : "text-ink hover:bg-surface-2"
                      )}
                    >
                      {conversation.title || "Untitled conversation"}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete conversation ${conversation.title || conversation.id}`}
                      onClick={() => removeConversation.mutate(conversation.id)}
                      className="rounded p-1.5 text-muted opacity-0 transition hover:text-accent-ink focus-visible:opacity-100 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <section aria-label="Chat" className="card flex min-h-[32rem] flex-col p-4 sm:p-5">
          <div
            ref={logRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            className="max-h-[55vh] min-h-[18rem] flex-1 space-y-4 overflow-y-auto pr-1"
          >
            {welcomeEmpty ? (
              <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary-ink">
                  <Sparkles className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="max-w-sm space-y-1">
                  <h2 className="font-display text-lg font-semibold text-ink">
                    What can I help with?
                  </h2>
                  <p className="text-sm text-muted">
                    Describe symptoms, ask which speciality fits, or request doctors for a city.
                  </p>
                </div>
                <ul className="flex w-full max-w-md flex-col gap-2">
                  {PROMPTS.map((prompt) => (
                    <li key={prompt}>
                      <button
                        type="button"
                        onClick={() => submit(prompt)}
                        className="w-full rounded-card border border-line bg-surface-2 px-4 py-2.5 text-left text-sm text-ink transition hover:border-primary/45 hover:text-primary-ink"
                      >
                        {prompt}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              messages.map((message) => <MessageBubble key={message.id} message={message} />)
            )}

            {send.isPending ? (
              <div className="flex items-center gap-2 text-sm text-muted" role="status">
                <span className="inline-flex gap-1" aria-hidden="true">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:300ms]" />
                </span>
                The assistant is thinking…
              </div>
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="mt-3 rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-sm text-accent-ink">
              {error}
            </p>
          ) : null}

          <form onSubmit={onSubmit} className="mt-4 flex items-end gap-2 border-t border-line pt-4">
            <div className="flex-1">
              <label htmlFor="assistant-input" className="sr-only">
                Message the AI assistant
              </label>
              <textarea
                id="assistant-input"
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={onKeyDown}
                rows={2}
                maxLength={4000}
                placeholder="Describe what you are feeling…"
                className="w-full resize-none rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 transition-colors hover:border-primary/40 focus:border-primary focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              />
            </div>
            <Button
              type="submit"
              loading={send.isPending}
              disabled={!draft.trim()}
              aria-label="Send message"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Send
            </Button>
          </form>

          <p className="mt-2 text-xs text-muted">
            Educational guidance only — not a diagnosis. Rate limit: 20 messages / 15 minutes.
          </p>
        </section>
      </div>
    </div>
  );
}

/* ── Pieces ───────────────────────────────────────────────────────────── */

function MessageBubble({ message }: { message: ChatMessage }) {
  const mine = message.role === "user";
  return (
    <article className={cn("rise-in flex flex-col", mine ? "items-end" : "items-start")}>
      <p className="label-eyebrow mb-1">{mine ? "You" : "MediAI"}</p>
      <div className={cn("chat-bubble max-w-[85%] text-ink", mine && "chat-bubble--mine")}>
        {message.content}
      </div>

      {message.doctors && message.doctors.length > 0 ? (
        <div className="mt-3 w-full space-y-2">
          <p className="label-eyebrow">Suggested doctors</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {message.doctors.map((doctor) => (
              <li
                key={doctor.id}
                className="rise-in flex items-center gap-3 rounded-card border border-line bg-surface-2 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{doctor.fullName}</p>
                  <p className="truncate text-xs text-muted">
                    {doctor.specialization.name} · {doctor.city ?? "Online"}
                  </p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <Rating value={doctor.rating} size="sm" />
                    <span className="tabular text-xs text-muted">{formatInr(doctor.onlineFee)}</span>
                  </div>
                </div>
                <Link
                  href={`/doctors/${doctor.id}`}
                  className={cn(buttonClasses("primary", "sm"), "shrink-0")}
                  aria-label={`Book ${doctor.fullName}`}
                >
                  Book
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {message.emergency ? (
        <p className="mt-2 rounded-lg border border-accent/40 bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent-ink">
          <Star className="mr-1 inline h-3 w-3" aria-hidden="true" />
          The assistant flagged this as an emergency.
        </p>
      ) : null}
    </article>
  );
}

/** Persistent112 banner — assertive, accent-coloured, never auto-dismissed. */
function EmergencyBanner() {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="emergency-banner mt-5 flex flex-wrap items-center justify-between gap-3 rounded-card px-4 py-4 sm:px-5"
    >
      <p className="flex items-start gap-2.5 text-sm font-medium text-accent-ink">
        <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-semibold">This may be an emergency.</strong> Do not wait for an
          appointment — stop reading and call emergency services now.
        </span>
      </p>
      <a
        href="tel:112"
        className="tabular inline-flex items-center gap-2 rounded-lg border border-accent bg-surface px-5 py-2.5 font-mono text-base font-bold text-accent-ink transition hover:bg-accent hover:text-white"
      >
        <PhoneCall className="h-4 w-4" aria-hidden="true" />
        Call 112
      </a>
    </div>
  );
}

export { EmergencyBanner };

/** Small badge row used above the chat when the stream drops. */
export function StreamBadge({ transport }: { transport: string }) {
  return <Badge variant={TRANSPORT_LABEL[transport] ? "neutral" : "accent"}>{streamText(transport)}</Badge>;
}

function streamText(transport: string): string {
  return TRANSPORT_LABEL[transport] ?? transport;
}
