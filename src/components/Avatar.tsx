"use client";

import { useState } from "react";
import { initials } from "@/lib/photo";

export function Avatar({
  name,
  photo,
  size,
  mine = false,
}: {
  name: string;
  photo?: string | null;
  /** In pixels. Left out, the stylesheet decides (the menu's own entry). */
  size?: number;
  /** Rings the viewer's own picture in a list. */
  mine?: boolean;
}) {
  // Photos are served by the identity provider, on another origin, and only
  // to a valid session. A session that expired while the page stayed open, or
  // a provider that is briefly unreachable, would otherwise show a broken
  // image in place of every face. Initials depend on nothing.
  const [failed, setFailed] = useState<string | null>(null);

  const style = size ? { width: size, height: size } : undefined;
  const ring = mine ? " avatar-mine" : "";

  if (photo && failed !== photo) {
    return (
      // next/image would go through a proxy of the app, which does not carry
      // the browser's cookie: the provider would answer "signed out".
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt={name}
        style={style}
        onError={() => setFailed(photo)}
        className={`avatar-photo${ring}`}
      />
    );
  }

  return (
    <span
      aria-hidden
      style={size ? { ...style, fontSize: Math.round(size * 0.4) } : undefined}
      className={`avatar${ring}`}
    >
      {initials(name)}
    </span>
  );
}
