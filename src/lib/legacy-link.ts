import { normalizeEmail } from "./email.ts";

export type UnlinkedAccount = { id: string; email: string };
export type DirectoryEntry = {
  userId: number;
  email: string;
  pseudo: string;
  avatarPath: string | null;
};
export type LegacyLink = {
  id: string;
  authUserId: number;
  pseudo: string;
  avatarPath: string | null;
};

/**
 * Rapproche les comptes locaux nés avant le SSO de leur identité dans le
 * service, par adresse — le seul lien qu'on ait avec eux tant qu'ils ne se
 * sont pas reconnectés.
 *
 * `taken` : identités du SSO déjà portées par un compte local. Elles sont
 * écartées, l'index unique sur `auth_user_id` refuserait de toute façon une
 * seconde ligne ; mieux vaut laisser ce compte-là se rattacher seul, par
 * `linkAccount`, que faire échouer tout le lot.
 */
export function planLegacyLinks(
  unlinked: UnlinkedAccount[],
  directory: DirectoryEntry[],
  taken: ReadonlySet<number>,
): LegacyLink[] {
  const byEmail = new Map<string, DirectoryEntry>();
  for (const entry of directory) {
    const email = normalizeEmail(entry.email);
    if (email) byEmail.set(email, entry);
  }
  const claimed = new Set(taken);
  const links: LegacyLink[] = [];

  for (const account of unlinked) {
    const email = normalizeEmail(account.email);
    const entry = email ? byEmail.get(email) : undefined;
    if (!entry || claimed.has(entry.userId)) continue;
    claimed.add(entry.userId);
    links.push({
      id: account.id,
      authUserId: entry.userId,
      pseudo: entry.pseudo,
      avatarPath: entry.avatarPath ?? null,
    });
  }
  return links;
}
