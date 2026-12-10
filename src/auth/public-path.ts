const PUBLIC = new Set([
  // `/login` only redirects to `/auth/login` (see its route).
  "/login",
  // The Docker HEALTHCHECK, which Traefik's routing depends on: it must answer
  // without a session, and whether or not the provider is reachable.
  "/api/health",
  // PWA files: the browser may fetch them without cookies, and a redirect to
  // sign-in would make the install (or the offline fallback) fail.
  "/manifest.webmanifest",
  "/sw.js",
  "/offline.html",
  "/favicon.ico",
  "/icon.svg",
  "/apple-icon.png",
]);

/** Paths served without a session: nothing sensitive, or their own check. */
export function isPublicPath(path: string): boolean {
  return PUBLIC.has(path) || path.startsWith("/icons/");
}
