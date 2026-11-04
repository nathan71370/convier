import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { fetchDirectory, fetchMembers } from "limperiam-auth-client";
import { db, ready } from "@/db";
import { type UserRow, users } from "@/db/schema";
import { newId } from "./ids";
import { planLegacyLinks } from "./legacy-link";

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

/**
 * Rattache d'un coup les comptes nés avant le SSO qui ne se sont pas encore
 * reconnectés. Sans cela, chacun resterait sous son ancien prénom et sans
 * photo jusqu'à sa prochaine visite.
 *
 * Seul un admin peut lire l'annuaire avec les adresses, qui est le seul lien
 * avec ces comptes : la fonction ne fait donc rien pour les autres. Et rien
 * non plus, sans appel au service, une fois tout le monde rattaché — c'est
 * le cas courant, qui ne doit rien coûter. Une panne du service n'empêche
 * pas la page de s'afficher.
 */
export async function linkLegacyAccounts(token: string | null, isAdmin: boolean): Promise<void> {
  if (!token || !isAdmin) return;

  await ready();
  const unlinked = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(isNull(users.authUserId));
  if (unlinked.length === 0) return;

  let directory;
  try {
    directory = await fetchDirectory(token);
  } catch {
    return;
  }
  if (!directory) return;

  const linked = await db
    .select({ authUserId: users.authUserId })
    .from(users)
    .where(isNotNull(users.authUserId));
  const taken = new Set(linked.map((row) => row.authUserId as number));

  for (const link of planLegacyLinks(unlinked, directory, taken)) {
    try {
      await db
        .update(users)
        .set({ authUserId: link.authUserId, pseudo: link.pseudo, avatarPath: link.avatarPath })
        // Rejoué par une requête concurrente, ne réécrit pas un compte qu'elle
        // vient de rattacher.
        .where(and(eq(users.id, link.id), isNull(users.authUserId)));
    } catch {
      // La personne s'est rattachée elle-même entre la lecture et l'écriture :
      // l'index unique refuse le doublon, et son compte est déjà bon.
    }
  }
}
