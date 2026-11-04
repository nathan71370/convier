import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  AuthUnavailableError,
  SESSION_COOKIE,
  avatarUrl,
  fetchSession,
} from "limperiam-auth-client";
import type { UserRow } from "@/db/schema";
import { linkAccount } from "./accounts";

export function appSlug(): string {
  return process.env.AUTH_APP_SLUG?.trim() || "convier";
}

/**
 * - `ok`          connecté, et Convier fait partie de ses applications
 * - `noAccess`    connecté, sans droit sur Convier
 * - `signedOut`   pas de session valide
 * - `unavailable` limperiam-auth ne répond pas : on échoue fermé
 *
 * Les deux derniers états ne doivent jamais être confondus : rediriger vers
 * une page de connexion servie par un service en panne enverrait tout le
 * monde dans une boucle sans message.
 */
export type AuthState =
  | { status: "ok"; user: UserRow; pseudo: string; avatarSrc: string | null; isAdmin: boolean }
  | { status: "noAccess"; pseudo: string }
  | { status: "signedOut" }
  | { status: "unavailable" };

/**
 * Dédupliqué par requête, jamais d'une requête à l'autre : le jeton est
 * opaque et vérifié en base à chaque appel, c'est ce qui permet de couper un
 * compte et de le déconnecter partout immédiatement.
 */
export const getAuthState = cache(async (): Promise<AuthState> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? null;

  let payload;
  try {
    payload = await fetchSession(token);
  } catch (err) {
    if (err instanceof AuthUnavailableError) {
      console.error("[convier] limperiam-auth injoignable :", err);
      return { status: "unavailable" };
    }
    throw err;
  }

  if (!payload) return { status: "signedOut" };
  if (!payload.isAdmin && !payload.apps.includes(appSlug())) {
    return { status: "noAccess", pseudo: payload.pseudo };
  }

  // Le compte local n'est qu'un miroir : il existe pour que les réponses, les
  // messages et les événements aient une clé étrangère stable, pas pour
  // porter une identité. Le pseudo et la photo viennent du service.
  const user = await linkAccount(payload.userId, payload.email, {
    pseudo: payload.pseudo,
    avatarPath: payload.avatarPath,
  });

  return {
    status: "ok",
    user,
    pseudo: payload.pseudo,
    avatarSrc: avatarUrl(payload.avatarPath),
    isAdmin: payload.isAdmin,
  };
});

/** Le jeton brut, pour les appels relayés au service (annuaire des membres). */
export async function sessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export async function currentUser(): Promise<UserRow | null> {
  const auth = await getAuthState();
  return auth.status === "ok" ? auth.user : null;
}

/**
 * Pour les pages : redirige vers la connexion du service. `noAccess` et
 * `unavailable` ne redirigent pas — ils doivent s'afficher, et c'est à la
 * page de les rendre.
 */
export async function requireUser(next: string): Promise<UserRow> {
  const auth = await getAuthState();
  if (auth.status === "ok") return auth.user;
  if (auth.status === "signedOut") redirect(`/login?next=${encodeURIComponent(next)}`);
  // Une action serveur qui arrive ici n'a rien à écrire.
  throw new Error(auth.status === "noAccess" ? "NO_ACCESS" : "AUTH_UNAVAILABLE");
}

export type PageAuth = Extract<AuthState, { status: "ok" }>;

/**
 * Pour les pages : `ok`, ou bien une redirection vers la connexion, ou bien
 * l'état à afficher tel quel. La page rend `AuthProblem` quand on lui rend
 * autre chose qu'un `PageAuth`.
 */
export async function pageAuth(
  next: string,
): Promise<PageAuth | { status: "noAccess"; pseudo: string } | { status: "unavailable" }> {
  const auth = await getAuthState();
  if (auth.status === "signedOut") redirect(`/login?next=${encodeURIComponent(next)}`);
  return auth;
}
