"use client";

import { useState } from "react";
import { inkFor, initials } from "@/lib/photo";

export function Avatar({
  name,
  photo,
  size = 44,
  ring,
}: {
  name: string;
  photo?: string | null;
  size?: number;
  ring?: string;
}) {
  // Les photos sont servies par limperiam-auth, sur une autre origine, et
  // seulement à qui présente une session valide. Une session expirée pendant
  // que la page reste ouverte, ou un service momentanément injoignable, ferait
  // sinon apparaître une image cassée à la place de chaque visage. On retombe
  // sur les initiales, qui ne dépendent de rien.
  const [failed, setFailed] = useState<string | null>(null);

  const style = {
    width: size,
    height: size,
    boxShadow: ring ? `0 0 0 2px var(--surface-raised), 0 0 0 3.5px ${ring}` : undefined,
  };

  if (photo && failed !== photo) {
    return (
      // next/image passerait par un proxy de Convier, qui n'a pas le cookie
      // du navigateur : la route du SSO lui répondrait non connecté.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt={name}
        style={style}
        onError={() => setFailed(photo)}
        className="shrink-0 rounded-full object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden
      style={{ ...style, background: inkFor(name) }}
      className="flex shrink-0 items-center justify-center rounded-full text-[0.8em] font-bold text-white"
    >
      {initials(name)}
    </span>
  );
}
