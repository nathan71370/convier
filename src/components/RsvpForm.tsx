"use client";

import { useActionState, useId, useRef, useState, useTransition } from "react";
import { type FormState, submitRsvp, withdrawRsvp } from "@/app/actions";
import { FieldError, Label } from "./Field";
import type { RsvpStatus } from "@/db/schema";
import { MAX_PLUS_ONES } from "@/lib/validation";

const CHOICES: { value: RsvpStatus; label: string; mark: string; tint: string }[] = [
  { value: "yes", label: "Je serai là", mark: "✓", tint: "var(--color-yes)" },
  { value: "maybe", label: "Je ne sais pas encore", mark: "?", tint: "var(--color-maybe)" },
  { value: "no", label: "Je ne pourrai pas", mark: "✕", tint: "var(--color-no)" },
];

type Mine = {
  status: RsvpStatus;
  plusOnes: number;
  message: string | null;
} | null;

/**
 * Answering is one press: choosing a line saves it. The companions and the
 * note are refinements of an answer that already exists, so nobody leaves the
 * page believing they replied when they only selected something.
 */
export function RsvpForm({ slug, mine }: { slug: string; mine: Mine }) {
  const [state, formAction, saving] = useActionState<FormState, FormData>(submitRsvp, {});
  const [withdrawing, startWithdraw] = useTransition();
  const [, startSave] = useTransition();
  const id = useId();
  const errors = state.errors ?? {};

  const [status, setStatus] = useState<RsvpStatus | null>(mine?.status ?? null);
  const [plusOnes, setPlusOnes] = useState(mine?.plusOnes ?? 0);
  const [savedMessage, setSavedMessage] = useState(mine?.message ?? "");
  const [message, setMessage] = useState(mine?.message ?? "");
  /** What the last press was about, so the confirmation can sit next to it. */
  const [withdrawn, setWithdrawn] = useState(false);
  const messageRef = useRef<HTMLInputElement>(null);

  const busy = saving || withdrawing;
  const answered = status !== null;
  const messageDirty = message.trim() !== savedMessage.trim();

  function save(next: { status: RsvpStatus; plusOnes: number }) {
    const form = new FormData();
    form.set("slug", slug);
    form.set("status", next.status);
    form.set("plusOnes", String(next.plusOnes));
    form.set("message", message);
    setWithdrawn(false);
    setSavedMessage(message);
    startSave(() => formAction(form));
  }

  function choose(value: RsvpStatus) {
    setStatus(value);
    save({ status: value, plusOnes });
  }

  function changePlusOnes(next: number) {
    setPlusOnes(next);
    save({ status: "yes", plusOnes: next });
  }

  function withdraw() {
    const form = new FormData();
    form.set("slug", slug);
    startWithdraw(async () => {
      await withdrawRsvp(form);
      setStatus(null);
      setPlusOnes(0);
      setMessage("");
      setSavedMessage("");
      setWithdrawn(true);
    });
  }

  return (
    <form
      className="space-y-7"
      onSubmit={(event) => {
        event.preventDefault();
        if (status) save({ status, plusOnes });
        else messageRef.current?.blur();
      }}
    >
      <fieldset>
        <legend className="sr-only">Ta réponse</legend>
        {/* Stacked, not side by side: the card sits in a narrow column and
            three-across squeezes every label onto three lines. */}
        <div className="grid gap-2.5">
          {CHOICES.map((choice) => {
            const active = status === choice.value;
            return (
              <button
                key={choice.value}
                type="button"
                aria-pressed={active}
                onClick={() => choose(choice.value)}
                style={
                  active
                    ? {
                        borderColor: choice.tint,
                        color: choice.tint,
                        background: `color-mix(in srgb, ${choice.tint} 9%, var(--surface))`,
                      }
                    : undefined
                }
                className={`border-(--rule) flex min-h-14 items-center gap-3 rounded-full border px-4 py-3 text-left font-bold transition-all active:scale-[0.985] ${
                  active
                    ? "shadow-sm"
                    : answered
                      ? "hover:border-ink-faint opacity-60 hover:opacity-100"
                      : "hover:border-ink-faint bg-(--surface)"
                }`}
              >
                <span
                  aria-hidden
                  style={{
                    background: active ? choice.tint : "transparent",
                    color: active ? "var(--surface)" : choice.tint,
                    borderColor: active ? "transparent" : choice.tint,
                  }}
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full border text-base ${
                    active ? "animate-stamp" : ""
                  }`}
                >
                  {choice.mark}
                </span>
                <span className="flex-1">{choice.label}</span>
              </button>
            );
          })}
        </div>
        <FieldError message={errors.status} />

        {/* The region stays mounted so a screen reader hears it change; it
            only takes room when it has something to say. */}
        <p className="text-sm font-bold empty:hidden mt-3" role="status" aria-live="polite">
          {busy ? (
            <span className="text-ink-soft font-normal">Un instant…</span>
          ) : withdrawn ? (
            <span className="text-ink-soft">Réponse retirée.</span>
          ) : state.ok && answered ? (
            <span className="text-yes animate-rise inline-block">
              ✓ C&apos;est noté — tu peux changer d&apos;avis quand tu veux.
            </span>
          ) : !answered ? (
            <span className="text-ink-soft font-normal">
              Un appui suffit, ta réponse est enregistrée tout de suite.
            </span>
          ) : null}
        </p>
      </fieldset>

      {status === "yes" ? (
        <div className="animate-rise">
          <span className="eyebrow">Tu viens accompagné ?</span>
          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              aria-label="Un accompagnant de moins"
              disabled={plusOnes === 0}
              className="btn-quiet size-11 justify-center p-0 text-lg disabled:opacity-40"
              onClick={() => changePlusOnes(Math.max(0, plusOnes - 1))}
            >
              −
            </button>
            <span className="font-title min-w-24 text-center text-lg" aria-live="polite">
              {plusOnes === 0 ? "Seul·e" : `+ ${plusOnes}`}
            </span>
            <button
              type="button"
              aria-label="Un accompagnant de plus"
              disabled={plusOnes >= MAX_PLUS_ONES}
              className="btn-quiet size-11 justify-center p-0 text-lg disabled:opacity-40"
              onClick={() => changePlusOnes(Math.min(MAX_PLUS_ONES, plusOnes + 1))}
            >
              +
            </button>
          </div>
        </div>
      ) : null}

      {answered ? (
        <div className="animate-rise">
          <Label htmlFor={`${id}-message`} hint="facultatif">
            Un mot
          </Label>
          <div className="mt-1 flex items-end gap-2">
            <input
              ref={messageRef}
              id={`${id}-message`}
              name="message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={280}
              enterKeyHint="send"
              placeholder="J'arriverai vers 21h, je ramène le dessert"
              className="field min-w-0 flex-1"
            />
            {messageDirty ? (
              <button type="submit" className="btn-ink animate-rise px-4 py-3 text-sm" disabled={busy}>
                Enregistrer
              </button>
            ) : null}
          </div>
          <FieldError message={errors.message} />
        </div>
      ) : null}

      <FieldError message={errors.form} />

      {answered ? (
        <button
          type="button"
          onClick={withdraw}
          disabled={busy}
          className="text-ink-soft hover:text-no inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4 transition-colors"
        >
          Retirer ma réponse
        </button>
      ) : null}
    </form>
  );
}
