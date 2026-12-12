"use client";

import { useActionState, useId, useRef, useState, useTransition } from "react";
import { type FormState, submitRsvp, withdrawRsvp } from "@/app/actions";
import { FieldError, Label } from "./Field";
import type { RsvpStatus } from "@/db/schema";
import { MAX_PLUS_ONES } from "@/lib/validation";

const CHOICES: { value: RsvpStatus; label: string; mark: string }[] = [
  { value: "yes", label: "Je serai là", mark: "✓" },
  { value: "maybe", label: "Je ne sais pas encore", mark: "?" },
  { value: "no", label: "Je ne pourrai pas", mark: "✕" },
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
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (status) save({ status, plusOnes });
        else messageRef.current?.blur();
      }}
    >
      <fieldset>
        <legend className="sr-only">Ta réponse</legend>
        {/* Stacked, not side by side: the block sits in a narrow column and
            three-across squeezes every label onto three lines. */}
        <div className="grid gap-2.5">
          {CHOICES.map((choice) => {
            const active = status === choice.value;
            return (
              <button
                key={choice.value}
                type="button"
                aria-pressed={active}
                data-dim={answered && !active ? "" : undefined}
                onClick={() => choose(choice.value)}
                className="choice"
              >
                <span aria-hidden className="choice-mark">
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
        <p className="mt-3 text-sm font-semibold empty:hidden" role="status" aria-live="polite">
          {busy ? (
            <span className="text-muted font-normal">Un instant…</span>
          ) : withdrawn ? (
            <span className="text-muted">Réponse retirée.</span>
          ) : state.ok && answered ? (
            <span>
              ✓ C&apos;est noté — tu peux changer d&apos;avis quand tu veux.
            </span>
          ) : !answered ? (
            <span className="text-muted font-normal">
              Un appui suffit, ta réponse est enregistrée tout de suite.
            </span>
          ) : null}
        </p>
      </fieldset>

      {status === "yes" ? (
        <div className="">
          <span className="eyebrow">Tu viens accompagné ?</span>
          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              aria-label="Un accompagnant de moins"
              disabled={plusOnes === 0}
              className="btn btn-quiet btn-round"
              onClick={() => changePlusOnes(Math.max(0, plusOnes - 1))}
            >
              −
            </button>
            <span className="subtitle min-w-24 text-center" aria-live="polite">
              {plusOnes === 0 ? "Seul·e" : `+ ${plusOnes}`}
            </span>
            <button
              type="button"
              aria-label="Un accompagnant de plus"
              disabled={plusOnes >= MAX_PLUS_ONES}
              className="btn btn-quiet btn-round"
              onClick={() => changePlusOnes(Math.min(MAX_PLUS_ONES, plusOnes + 1))}
            >
              +
            </button>
          </div>
        </div>
      ) : null}

      {answered ? (
        <div className="">
          <Label htmlFor={`${id}-message`} hint="facultatif">
            Un mot
          </Label>
          <div className="mt-1.5 flex items-end gap-2">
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
              <button type="submit" className="btn" disabled={busy}>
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
          className="link text-muted hover:text-danger min-h-11"
        >
          Retirer ma réponse
        </button>
      ) : null}
    </form>
  );
}
