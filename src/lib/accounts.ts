import { eq, inArray } from "drizzle-orm";
import { fetchMembers } from "limperiam-auth-client";
import { db, ready } from "@/db";
import { type UserRow, users } from "@/db/schema";
import { newId } from "./ids";

type Identity = { pseudo: string; avatarPath: string | null };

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
  email: string,
  identity: Identity,
): Promise<UserRow> {
  await ready();
  const now = Date.now();
  const fields = { ...identity, lastSeenAt: now };

  const [byAuthId] = await db
    .select()
    .from(users)
    .where(eq(users.authUserId, authUserId))
    .limit(1);

  if (byAuthId) {
    await db.update(users).set(fields).where(eq(users.id, byAuthId.id));
    return { ...byAuthId, ...fields };
  }

  const normalized = email.trim().toLowerCase();
  const [byEmail] = await db.select().from(users).where(eq(users.email, normalized)).limit(1);

  if (byEmail) {
    await db.update(users).set({ authUserId, ...fields }).where(eq(users.id, byEmail.id));
    return { ...byEmail, authUserId, ...fields };
  }

  const id = newId();
  await db.insert(users).values({ id, email: normalized, authUserId, ...fields });

  const [created] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!created) throw new Error("Compte local introuvable après création.");
  return created;
}

/**
 * Remet à jour le pseudo et la photo de tous les membres connus, depuis le
 * service. Appelée au rendu d'un événement : sans elle, le visage de
 * quelqu'un ne changerait ici qu'à sa prochaine visite, alors qu'il l'a
 * changé une fois pour toutes dans son profil.
 *
 * Une panne du service est avalée : la liste d'invités s'affiche avec le
 * cache, ce qui est exactement ce pour quoi il existe.
 */
export async function syncMembers(token: string | null, app: string): Promise<void> {
  if (!token) return;

  let members: { userId: number; pseudo: string; avatarPath: string | null }[];
  try {
    members = await fetchMembers(token, app);
  } catch {
    return;
  }
  if (members.length === 0) return;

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
}
