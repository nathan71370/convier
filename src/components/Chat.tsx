"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { type ChatState, deleteMessage, postMessage, toggleReaction } from "@/app/chat-actions";
import { Avatar } from "./Avatar";
import { MessageBody } from "./MessageBody";
import { REACTIONS } from "@/lib/chat";
import type { Conversation, MessageView } from "@/lib/messages";
import { MAX_BODY } from "@/lib/chat";

const POLL_MS = 5000;

function formatTime(ts: number): string {
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(ts);
}

function Send() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-ink px-5 py-2.5 text-sm" disabled={pending}>
      {pending ? "…" : "Envoyer"}
    </button>
  );
}

function Message({
  message,
  slug,
  canModerate,
  onChanged,
}: {
  message: MessageView;
  slug: string;
  canModerate: boolean;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);

  async function react(emoji: string) {
    const form = new FormData();
    form.set("slug", slug);
    form.set("messageId", message.id);
    form.set("emoji", emoji);
    setOpen(false);
    await toggleReaction(form);
    onChanged();
  }

  async function remove() {
    const form = new FormData();
    form.set("slug", slug);
    form.set("messageId", message.id);
    await deleteMessage(form);
    onChanged();
  }

  return (
    <li className="group flex gap-3">
      <Avatar name={message.author} photo={message.photo} size={34} />

      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-bold">{message.author}</span>
          <span className="text-ink-faint text-xs tabular-nums">
            {formatTime(message.createdAt)}
          </span>

          {/* Kept in the flow rather than absolutely positioned: a touch screen
              has no hover, so these must be reachable by tapping. */}
          <span className="ml-auto flex items-center gap-1 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-label="Réagir à ce message"
              aria-expanded={open}
              className="text-ink-faint hover:text-vermilion px-1 text-sm"
            >
              ☺
            </button>
            {message.mine || canModerate ? (
              <button
                type="button"
                onClick={() => void remove()}
                aria-label="Supprimer ce message"
                className="text-ink-faint hover:text-no px-1 text-sm"
              >
                ✕
              </button>
            ) : null}
          </span>
        </p>

        <MessageBody body={message.body} />

        {open ? (
          <div className="border-(--rule) bg-(--surface-raised) animate-rise mt-1.5 inline-flex flex-wrap gap-0.5 rounded-full border p-1">
            {REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => void react(emoji)}
                className="hover:bg-(--surface) rounded-full px-1.5 py-0.5 text-base"
              >
                {emoji}
              </button>
            ))}
          </div>
        ) : null}

        {message.reactions.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {message.reactions.map((group) => (
              <button
                key={group.emoji}
                type="button"
                onClick={() => void react(group.emoji)}
                aria-pressed={group.mine}
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm transition-colors ${
                  group.mine
                    ? "border-vermilion text-vermilion"
                    : "border-(--rule) hover:border-ink-faint"
                }`}
              >
                <span>{group.emoji}</span>
                <span className="text-xs tabular-nums">{group.count}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </li>
  );
}

export function Chat({
  slug,
  initial,
  canModerate,
}: {
  slug: string;
  initial: Conversation;
  canModerate: boolean;
}) {
  const [conversation, setConversation] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const versionRef = useRef(initial.version);
  const formRef = useRef<HTMLFormElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  /** Whether to follow new messages down. Starts true so a fresh view opens on
   * the latest, and goes false as soon as someone scrolls up to read. */
  const followRef = useRef(true);

  const nearBottom = () => {
    const list = listRef.current;
    if (!list) return true;
    return list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  };

  useEffect(() => {
    const list = listRef.current;
    if (list && followRef.current) list.scrollTop = list.scrollHeight;
  }, [conversation]);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/e/${slug}/messages?v=${encodeURIComponent(versionRef.current)}`,
        { cache: "no-store" },
      );
      // 204 is the common case: nothing changed, so nothing re-renders.
      if (response.status === 204 || !response.ok) return;
      const next = (await response.json()) as Conversation;
      // Decided before the list changes: scrolling someone back down while
      // they are reading older messages is worse than missing the newest.
      followRef.current = nearBottom();
      versionRef.current = next.version;
      setConversation(next);
    } catch {
      // A dropped poll is not worth reporting; the next one will catch up.
    }
  }, [slug]);

  useEffect(() => {
    // Polling stops with the tab. Without this, a phone in a pocket keeps
    // asking the server all night for a conversation nobody is reading.
    let timer: ReturnType<typeof setInterval> | undefined;

    const start = () => {
      if (timer) return;
      timer = setInterval(() => void refresh(), POLL_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = undefined;
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void refresh();
        start();
      } else {
        stop();
      }
    };

    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);

  async function send(form: FormData) {
    const result: ChatState = await postMessage({}, form);
    if (result.error) {
      setError(result.error);
      return;
    }
    setError(null);
    formRef.current?.reset();
    // Your own message always pulls the view down: you just wrote it.
    await refresh();
    followRef.current = true;
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }

  return (
    <div className="card p-6 sm:p-8">
      {conversation.messages.length === 0 ? (
        <p className="text-ink-faint text-sm">
          Rien encore. Pose la première question — qui ramène quoi, à quelle
          heure vous arrivez.
        </p>
      ) : (
        <ul
          ref={listRef}
          onScroll={() => {
            followRef.current = nearBottom();
          }}
          className="max-h-96 space-y-5 overflow-y-auto pr-1 sm:max-h-[30rem]"
        >
          {conversation.messages.map((message) => (
            <Message
              key={message.id}
              message={message}
              slug={slug}
              canModerate={canModerate}
              onChanged={() => void refresh()}
            />
          ))}
        </ul>
      )}

      <form
        ref={formRef}
        action={send}
        className="border-(--rule) mt-6 flex items-end gap-3 border-t pt-5"
      >
        <input type="hidden" name="slug" value={slug} />
        <label className="sr-only" htmlFor="chat-body">
          Ton message
        </label>
        <textarea
          id="chat-body"
          name="body"
          rows={1}
          maxLength={MAX_BODY}
          required
          placeholder="Un mot pour tout le monde…"
          className="field flex-1 resize-none"
          onKeyDown={(event) => {
            // Enter sends, Shift+Enter breaks the line: what people expect from
            // a chat, and the only way to write two lines on a phone.
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <Send />
      </form>

      {error ? (
        <p className="text-no mt-2 text-sm font-semibold" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
