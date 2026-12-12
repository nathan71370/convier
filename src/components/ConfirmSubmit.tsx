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
  confirmClassName = "btn btn-danger",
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
    <span className="inline-flex flex-wrap items-center gap-2">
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
        className="link text-muted min-h-11 px-2"
      >
        Annuler
      </button>
    </span>
  );
}
