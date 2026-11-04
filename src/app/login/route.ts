import { NextResponse, type NextRequest } from "next/server";
import { loginUrl } from "limperiam-auth-client";

/**
 * `/login?next=/e/une-soiree` → page de connexion de limperiam-auth.
 *
 * Adresse de retour construite depuis l'en-tête `Host` et non `request.url`,
 * qui vaut `0.0.0.0:3000` dans le conteneur. Toujours en https hors
 * développement : derrière Traefik la requête arrive en clair, mais c'est en
 * https que le navigateur doit revenir.
 */
export function GET(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "convier.limperiam.com";
  // `localhost` comme `convier.localhost` : le cookie du SSO en développement
  // vit sur `.localhost`, donc les applications locales en sont des
  // sous-domaines, servis en http.
  const proto = /(^|\.)localhost(:\d+)?$/.test(host) ? "http" : "https";
  const next = request.nextUrl.searchParams.get("next") ?? "/";
  const path = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  return NextResponse.redirect(loginUrl(`${proto}://${host}${path}`));
}
