import { ready } from "@/db";

/**
 * Sonde du HEALTHCHECK Docker, dont dépend le routage Traefik : un conteneur
 * « unhealthy » n'est plus servi du tout.
 *
 * Elle ne passe donc pas par la connexion. `/` redirige vers le SSO sans
 * session, et une panne du SSO doit afficher « La connexion est en panne »,
 * pas faire disparaître Invitrr derrière un 404 de Traefik. Elle vérifie
 * seulement ce qui est à Invitrr : le processus répond et la base s'ouvre.
 */
export async function GET() {
  try {
    await ready();
    return new Response("ok", { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response("base indisponible", { status: 503 });
  }
}
