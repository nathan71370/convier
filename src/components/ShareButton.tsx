"use client";

import { useEffect, useState } from "react";

/**
 * On a phone this opens the system share sheet, which is where the group chat
 * lives. Anywhere that has none, it copies the link and says so.
 */
export function ShareButton({
  url,
  title,
  text,
  className = "btn btn-quiet",
  label = "Partager",
}: {
  url: string;
  title: string;
  text?: string;
  className?: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (cause) {
        // Closing the sheet is a choice, not a failure: nothing more to do.
        if (cause instanceof DOMException && cause.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // No share sheet and no clipboard: show the link so it can be copied by hand.
      window.prompt("Copie ce lien :", url);
    }
  }

  return (
    <button type="button" onClick={() => void share()} className={className}>
      <span aria-live="polite">{copied ? "Lien copié ✓" : label}</span>
      {copied ? null : <span aria-hidden>↗</span>}
    </button>
  );
}
