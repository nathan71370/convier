/**
 * The provider's `sub` is its numeric user id as a string — the very number
 * the previous sign-in returned as `userId`, stored in `users.auth_user_id`.
 * Anything that is not a plain positive integer is refused (`null`): a lenient
 * `Number()` would map "07", "7.0" or " 7" onto account 7.
 */
export function authUserIdFromSub(sub: unknown): number | null {
  return typeof sub === "string" && /^[1-9]\d{0,14}$/.test(sub) ? Number(sub) : null;
}

const base = (issuer: string): string => issuer.replace(/\/+$/, "");

/**
 * The `picture` claim is an absolute URL (`<issuer>/avatars/<file>`); the
 * local cache (`users.avatar_path`) has always held the path relative to the
 * provider, and existing rows still do. Brings the claim back to that form.
 * `null` when there is no photo, or when it is not served by the provider.
 */
export function avatarPathFromPicture(picture: string | null | undefined, issuer: string): string | null {
  if (!picture) return null;
  const prefix = base(issuer);
  if (!picture.startsWith(`${prefix}/`)) return null;
  const path = picture.slice(prefix.length);
  // `//host/…` would be read as another origin once resolved.
  return path.startsWith("//") ? null : path;
}

/** Absolute address of a stored avatar path, served by the provider. */
export function avatarUrl(avatarPath: string | null | undefined, issuer: string): string | null {
  if (!avatarPath) return null;
  return `${base(issuer)}${avatarPath}`;
}

export type LinkDecision =
  /** A local row already carries this identity. */
  | { kind: "known"; id: string }
  /** A row born before the SSO, recognised by its address: attach it. */
  | { kind: "link"; id: string }
  | { kind: "create" }
  /** The address belongs to a row linked to another identity. */
  | { kind: "conflict" }
  /** Nothing to recognise the person by, and nothing to create a row with. */
  | { kind: "no-email" };

/**
 * Which local row belongs to the person signing in.
 *
 * The identity (`auth_user_id`) decides first. The address is only looked at
 * for someone not linked yet, and only attaches a row nobody is linked to: a
 * row that already carries another identity is never handed over, even when
 * the addresses match (the cached address may be stale).
 */
export function decideLink(
  byAuthId: { id: string } | undefined,
  byEmail: { id: string; authUserId: number | null } | undefined,
  email: string | undefined,
): LinkDecision {
  if (byAuthId) return { kind: "known", id: byAuthId.id };
  if (email === undefined) return { kind: "no-email" };
  if (!byEmail) return { kind: "create" };
  return byEmail.authUserId === null ? { kind: "link", id: byEmail.id } : { kind: "conflict" };
}
