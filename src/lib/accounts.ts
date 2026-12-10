import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, ready } from "@/db";
import { type UserRow, users } from "@/db/schema";
import { decideLink } from "@/auth/identity";
import { oidc } from "@/auth/oidc";
import { newId } from "./ids";

type Identity = { pseudo: string; avatarPath: string | null };

/** The person cannot be given a local account (see `decideLink`). */
export class AccountLinkError extends Error {}

/**
 * Retrouve — ou crée — le compte local miroir d'une identité du SSO, et
 * rafraîchit au passage le cache de son pseudo et de sa photo.
 *
 * L'appariement se fait d'abord sur `authUserId`, qui est stable, et seulement
 * ensuite sur l'adresse. Ce second chemin ne sert qu'une fois par personne :
 * il rattache les comptes nés avant le SSO, du temps où Convier gérait ses
 * propres connexions, pour que leurs réponses et leurs messages restent les
 * leurs. Une fois `auth_user_id` écrit, l'adresse n'est plus consultée — elle
 * peut donc changer dans le service sans rien détacher ici.
 */
export async function linkAccount(
  authUserId: number,
  email: string | undefined,
  identity: Identity,
): Promise<UserRow> {
  await ready();
  const now = Date.now();
  const fields = { ...identity, lastSeenAt: now };

  const findByAuthId = async () =>
    (await db.select().from(users).where(eq(users.authUserId, authUserId)).limit(1))[0];

  const byAuthId = await findByAuthId();

  if (byAuthId) {
    await db.update(users).set(fields).where(eq(users.id, byAuthId.id));
    return { ...byAuthId, ...fields };
  }

  const normalized = email?.trim().toLowerCase() || undefined;
  const byEmail = normalized
    ? (await db.select().from(users).where(eq(users.email, normalized)).limit(1))[0]
    : undefined;

  const decision = decideLink(undefined, byEmail, normalized);
  if (decision.kind === "no-email") {
    throw new AccountLinkError("the provider sent no email address (is the `email` scope granted?)");
  }
  if (decision.kind === "conflict") {
    throw new AccountLinkError("this email address belongs to a local account linked to another identity");
  }

  if (decision.kind === "link") {
    await db
      .update(users)
      .set({ authUserId, ...fields })
      // `IS NULL` again in the statement: a row linked in the meantime is not rewritten.
      .where(and(eq(users.id, decision.id), isNull(users.authUserId)));
  } else if (decision.kind === "create") {
    // `onConflictDoNothing`: two first requests from the same person would
    // both try to insert; whoever wins, the row is read back below.
    await db
      .insert(users)
      .values({ id: newId(), email: normalized!, authUserId, ...fields })
      .onConflictDoNothing();
  }

  // Read back by identity, never by address: what is returned is, for
  // certain, the row of the person signing in.
  const linked = await findByAuthId();
  if (!linked) throw new AccountLinkError("could not create or link the local account");
  return linked;
}

type Member = { userId: number; pseudo: string; avatarPath: string | null };

const MEMBERS_TIMEOUT_MS = 3000;

function isMember(value: unknown): value is Member {
  if (typeof value !== "object" || value === null) return false;
  const m = value as Record<string, unknown>;
  return (
    Number.isSafeInteger(m.userId) &&
    typeof m.pseudo === "string" &&
    (m.avatarPath === null || typeof m.avatarPath === "string")
  );
}

/**
 * Remet à jour le pseudo et la photo de tous les membres connus, depuis le
 * service. Appelée au rendu d'un événement : sans elle, le visage de
 * quelqu'un ne changerait ici qu'à sa prochaine visite, alors qu'il l'a
 * changé une fois pour toutes dans son profil.
 *
 * Une panne du service est avalée : la liste d'invités s'affiche avec le
 * cache, ce qui est exactement ce pour quoi il existe.
 *
 * `signedOut`: the provider refused the access token (401) — the caller
 * sends the person back to sign-in.
 */
export async function syncMembers(accessToken: string | null): Promise<"ok" | "signedOut" | "skipped"> {
  if (!accessToken) return "skipped";

  // The provider's own API takes the person's access token, and answers only
  // for the app that token was issued to.
  const { issuer, clientId } = oidc().config;
  let members: Member[];
  try {
    const res = await fetch(`${issuer}/api/members?app=${encodeURIComponent(clientId)}`, {
      headers: { authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      // A silent network failure must not hold the page for minutes.
      signal: AbortSignal.timeout(MEMBERS_TIMEOUT_MS),
    });
    // The token is refused: the session ended at the provider.
    if (res.status === 401) return "signedOut";
    if (!res.ok) return "skipped";
    const body = (await res.json()) as { members?: unknown };
    if (!Array.isArray(body.members)) return "skipped";
    members = body.members.filter(isMember);
  } catch {
    return "skipped";
  }
  if (members.length === 0) return "ok";

  await ready();
  const known = await db
    .select({ id: users.id, authUserId: users.authUserId })
    .from(users)
    .where(
      inArray(
        users.authUserId,
        members.map((m) => m.userId),
      ),
    );

  const localId = new Map(known.map((row) => [row.authUserId, row.id]));

  for (const member of members) {
    const id = localId.get(member.userId);
    // Pas de création ici : quelqu'un qui n'a jamais ouvert Convier n'a aucune
    // réponse ni message à afficher, donc aucune ligne à porter.
    if (!id) continue;
    await db
      .update(users)
      .set({ pseudo: member.pseudo, avatarPath: member.avatarPath })
      .where(eq(users.id, id));
  }
  return "ok";
}
