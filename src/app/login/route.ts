import { NextResponse, type NextRequest } from "next/server";
import { noAuth } from "@/auth/mode";
import { oidc } from "@/auth/oidc";

/**
 * `/login?next=/e/une-soiree` hands over to the OpenID Connect sign-in. Kept
 * as a route so every existing `redirect("/login?next=…")` in pages and
 * actions still works unchanged.
 *
 * The address is built on the configured public address (`APP_URL`), never on
 * `request.url`: inside the container the standalone server listens on
 * `0.0.0.0:3000`.
 */
export function GET(request: NextRequest) {
  if (noAuth()) return new Response(null, { status: 307, headers: { location: "/" } });
  const auth = oidc();
  // `loginPath` keeps local paths only.
  return NextResponse.redirect(new URL(auth.loginPath(request.nextUrl.searchParams.get("next") ?? "/"), auth.config.appUrl));
}
