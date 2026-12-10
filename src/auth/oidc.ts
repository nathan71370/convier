import { createOidcAuth, readConfig, type OidcAuth } from "oidc-app-auth";
import { avatarUrl } from "./identity";

export { isPublicPath } from "./public-path";

let instance: OidcAuth | undefined;

/**
 * The OpenID Connect sign-in of the app. Built on first use, never at import:
 * `next build` loads every module, and the Docker build stage has no runtime
 * environment (`readConfig` throws, naming what is missing).
 */
export function oidc(): OidcAuth {
  return (instance ??= createOidcAuth({ config: readConfig(), appName: "Convier" }));
}

/**
 * Absolute address of a cached avatar path. Resolved on the server: the photo
 * is served by the provider, on its own origin, to a browser signed in there.
 */
export function photoUrl(avatarPath: string | null | undefined): string | null {
  return avatarUrl(avatarPath, oidc().config.issuer);
}
