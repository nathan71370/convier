"use client";

import { useEffect, useState } from "react";

export function CopyField({
  value,
  label,
  hint,
  tone = "default",
}: {
  value: string;
  label: string;
  hint?: string;
  tone?: "default" | "secret";
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard blocked (insecure context, denied permission): fall back to
      // selecting the text so the user can copy it by hand.
      const node = document.getElementById(`copy-${label}`);
      if (node) window.getSelection()?.selectAllChildren(node);
    }
  }

  return (
    <div>
      <p className="eyebrow flex items-baseline gap-2">
        {label}
        {hint ? <span className="hint">{hint}</span> : null}
      </p>
      <div className={`copy ${tone === "secret" ? "border-dashed" : ""}`}>
        <code id={`copy-${label}`} className="min-w-0 flex-1 truncate font-mono text-[13px]">
          {value}
        </code>
        <button type="button" onClick={() => void copy()} className="btn btn-sm shrink-0">
          {copied ? "Copié ✓" : "Copier"}
        </button>
      </div>
    </div>
  );
}
