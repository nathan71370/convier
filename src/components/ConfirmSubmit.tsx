"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * A submit button that asks once before it fires. The question appears in
 * place rather than in a browser dialog: it reads the same on every device,
 * and a thumb that slipped gets a second chance.
 */
export function ConfirmSubmit({
  label,
  confirmLabel,
  formAction,
  className,
  confirmClassName = "border-no bg-no inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold text-(--surface)",
}: {
  label: string;
  confirmLabel: string;
  formAction?: (form: FormData) => void | Promise<void>;
  className: string;
  confirmClassName?: string;
}) {
  const [armed, setArmed] = useState(false);
  const { pending } = useFormStatus();

  // Left alone, the question goes away: a red button waiting forever is a trap.
  useEffect(() => {
    if (!armed || pending) return;
    const timer = setTimeout(() => setArmed(false), 6000);
    return () => clearTimeout(timer);
  }, [armed, pending]);

  if (!armed) {
    return (
      <button type="button" onClick={() => setArmed(true)} className={className}>
        {label}
      </button>
    );
  }

  return (
    <span className="animate-rise inline-flex flex-wrap items-center gap-2">
      <button
        type="submit"
        formAction={formAction}
        formNoValidate
        disabled={pending}
        className={confirmClassName}
      >
        {pending ? "Un instant…" : confirmLabel}
      </button>
      <button
        type="button"
        onClick={() => setArmed(false)}
        disabled={pending}
        className="text-ink-soft inline-flex min-h-11 items-center px-2 text-sm font-semibold underline underline-offset-4"
      >
        Annuler
      </button>
    </span>
  );
}
