import { APP_NAME } from "@/lib/app";

// Built once: nothing in it depends on the request.
export const dynamic = "force-static";

/**
 * The page the service worker falls back to when a navigation fails. It is
 * self-contained (no stylesheet, no font to fetch: there is no network), so
 * it carries Inkrr's colours itself and follows the device's theme.
 */
const page = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">
  <title>Hors ligne — ${APP_NAME}</title>
  <style>
    :root { color-scheme: light dark; --paper: #ffffff; --ink: #0a0a0a; --muted: #666666; }
    @media (prefers-color-scheme: dark) { :root { --paper: #000000; --ink: #ffffff; --muted: #a3a3a3; } }
    body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px;
      background: var(--paper); color: var(--ink); font: 15px/1.45 system-ui, sans-serif; text-align: center; }
    b { font-size: 26px; font-weight: 800; letter-spacing: -0.03em; }
    h1 { font-size: 26px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.05; margin: 28px 0 8px; }
    p { color: var(--muted); margin: 0 0 24px; }
    button { font: 600 15px system-ui, sans-serif; color: var(--paper); background: var(--ink);
      border: 0; border-radius: 10px; min-height: 44px; padding: 10px 18px; cursor: pointer; }
  </style>
</head>
<body>
  <main>
    <b>${APP_NAME}</b>
    <h1>Pas de connexion</h1>
    <p>${APP_NAME} a besoin d'internet pour afficher tes invitations à jour.</p>
    <button type="button" onclick="location.reload()">Réessayer</button>
  </main>
</body>
</html>
`;

export function GET(): Response {
  return new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } });
}
