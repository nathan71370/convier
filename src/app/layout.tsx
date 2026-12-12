import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { bootScript } from "@azrodorza/inkrr";
import { InlineScript } from "@/components/InlineScript";
import { MovedNotice } from "@/components/MovedNotice";
import { Nav } from "@/components/Nav";
import { ServiceWorker } from "@/components/ServiceWorker";
import { TopTools } from "@/components/TopTools";
import { APP_NAME, APP_STORAGE_KEY, APP_TAGLINE } from "@/lib/app";
import { getAuthState } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = {
  title: `${APP_NAME} — ${APP_TAGLINE}`,
  description:
    "Crée un événement, partage un lien. Tes invités répondent en dix secondes, retrouvent leur réponse partout et l'ajoutent à leur calendrier.",
  applicationName: APP_NAME,
  // Installed on iOS: the name under the icon and the status bar. The icons
  // come from `src/app/icon.svg` and `src/app/apple-icon.png`.
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

// The browser bar (and the installed app's) takes the page colour: white, or
// black once the inline script below has read the theme.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Shared with the page through `cache`: one call to the provider per request.
  const auth = await getAuthState();

  return (
    // suppressHydrationWarning: the inline script sets data-theme before React loads.
    <html lang="fr" suppressHydrationWarning>
      <head>
        {/* Theme only: the interface is in French, there is no language to set. */}
        <InlineScript html={bootScript(APP_STORAGE_KEY, { lang: false })} />
      </head>
      <body>
        <ServiceWorker />
        <MovedNotice />
        {auth.status === "ok" ? (
          <div className="shell">
            <Nav pseudo={auth.pseudo} photo={auth.avatarSrc} />
            <main className="main">{children}</main>
          </div>
        ) : (
          // Signed out, or the provider is down: no menu to show.
          <div className="solo">
            <header className="solo-top">
              <Link href="/" className="wordmark">
                {APP_NAME}
              </Link>
              {auth.status === "signedOut" ? (
                <Link href="/login" className="btn btn-quiet btn-sm">
                  Se connecter
                </Link>
              ) : null}
              <TopTools />
            </header>
            <main className="flex-1">{children}</main>
          </div>
        )}
      </body>
    </html>
  );
}
