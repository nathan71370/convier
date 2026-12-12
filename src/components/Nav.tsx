"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_NAME } from "@/lib/app";
import { Avatar } from "./Avatar";

/** Side menu on wide screens, bottom tab bar on phones (see `.nav` in Inkrr). */
export function Nav({ pseudo, photo }: { pseudo: string; photo: string | null }) {
  const path = usePathname() ?? "";
  const onEvents = path === "/" || path.startsWith("/e/");

  return (
    <nav className="nav" aria-label="Navigation">
      <Link href="/" className="wordmark">
        {APP_NAME}
      </Link>
      <ul>
        <li>
          <Link href="/" aria-current={onEvents ? "page" : undefined}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="4" y="5" width="16" height="15" rx="2" />
              <path d="M4 10h16M9 3v4M15 3v4" />
            </svg>
            <span className="wide">Mes événements</span>
            <span className="narrow">Événements</span>
          </Link>
        </li>
        <li className="nav-add">
          <Link href="/#creer">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 5v14M5 12h14" />
            </svg>
            Créer
          </Link>
        </li>
      </ul>
      <Link
        href="/profil"
        className="nav-me"
        aria-label={`Mon profil (${pseudo})`}
        aria-current={path.startsWith("/profil") ? "page" : undefined}
      >
        <Avatar name={pseudo} photo={photo} />
        <span className="wide">{pseudo}</span>
        <span className="narrow">Profil</span>
      </Link>
    </nav>
  );
}
