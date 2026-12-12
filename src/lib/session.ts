import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { currentSession } from "oidc-app-auth/next";
import type { UserRow } from "@/db/schema";
import { authUserIdFromSub, avatarPathFromPicture } from "@/auth/identity";
import { localPerson, noAuth } from "@/auth/mode";
import { oidc, photoUrl } from "@/auth/oidc";
import { AccountLinkError, linkAccount } from "./accounts";

/**
 * - `ok`          signed in (the provider only lets in people Invitrr is open to)
 * - `signedOut`   no valid session
 * - `unavailable` the provider does not answer, or the identity it sent cannot
 *                 be used: fail closed
 *
 * The last two must never be mixed up: redirecting to a sign-in page served
 * by a service that is down would send everyone into a silent loop.
 */
export type AuthState =
  | {
      status: "ok";
      user: UserRow;
      pseudo: string;
      avatarSrc: string | null;
      isAdmin: boolean;
      /** The person's access token, for calls relayed to the provider (members). */
      accessToken: string | null;
    }
  | { status: "signedOut" }
  | { status: "unavailable" };

/**
 * Deduplicated per request, never across requests. The session itself was
 * checked (and renewed if needed) by the proxy for this very request.
 */
export const getAuthState = cache(async (): Promise<AuthState> => {
  // Request time only: `next build` must not prerender a page that reads the
  // session, and has no sign-in configuration to build `oidc()` with.
  await connection();

  // No sign-in mode (local look only, see `auth/mode.ts`): one local person.
  if (noAuth()) {
    const local = localPerson();
    const user = await linkAccount(local.authUserId, local.email, { pseudo: local.name, avatarPath: null });
    return { status: "ok", user, pseudo: local.name, avatarSrc: null, isAdmin: false, accessToken: null };
  }

  const auth = oidc();
  const check = await currentSession(auth);
  if (check.status === "unavailable") return { status: "unavailable" };
  if (check.status !== "ok") return { status: "signedOut" };

  // The key that links a local row to a person is the provider's numeric user
  // id, exactly as before; a `sub` of any other shape is nobody we know.
  const authUserId = authUserIdFromSub(check.user.sub);
  if (authUserId === null) {
    console.error("[convier] sign-in refused: the provider sent a subject that is not a numeric user id");
    return { status: "unavailable" };
  }

  const avatarPath = avatarPathFromPicture(check.user.picture, auth.config.issuer);

  // Le compte local n'est qu'un miroir : il existe pour que les réponses, les
  // messages et les événements aient une clé étrangère stable, pas pour
  // porter une identité. Le pseudo et la photo viennent du service.
  let user: UserRow;
  try {
    user = await linkAccount(authUserId, check.user.email, { pseudo: check.user.name, avatarPath });
  } catch (err) {
    if (!(err instanceof AccountLinkError)) throw err;
    console.error("[convier] sign-in refused:", err.message);
    return { status: "unavailable" };
  }

  return {
    status: "ok",
    user,
    pseudo: check.user.name,
    avatarSrc: photoUrl(avatarPath),
    isAdmin: check.user.isAdmin,
    accessToken: check.accessToken ?? null,
  };
});

export async function currentUser(): Promise<UserRow | null> {
  const auth = await getAuthState();
  return auth.status === "ok" ? auth.user : null;
}

/**
 * Pour les pages : redirige vers la connexion du service. `unavailable` ne
 * redirige pas — il doit s'afficher, et c'est à la page de le rendre.
 */
export async function requireUser(next: string): Promise<UserRow> {
  const auth = await getAuthState();
  if (auth.status === "ok") return auth.user;
  if (auth.status === "signedOut") redirect(`/login?next=${encodeURIComponent(next)}`);
  // Une action serveur qui arrive ici n'a rien à écrire.
  throw new Error("AUTH_UNAVAILABLE");
}

export type PageAuth = Extract<AuthState, { status: "ok" }>;

/**
 * Pour les pages : `ok`, ou bien une redirection vers la connexion, ou bien
 * l'état à afficher tel quel. La page rend `AuthProblem` quand on lui rend
 * autre chose qu'un `PageAuth`.
 */
export async function pageAuth(next: string): Promise<PageAuth | { status: "unavailable" }> {
  const auth = await getAuthState();
  if (auth.status === "signedOut") redirect(`/login?next=${encodeURIComponent(next)}`);
  return auth;
}
