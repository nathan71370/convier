import type { MetadataRoute } from "next";

/**
 * Rend Convier installable sur l'écran d'accueil. Servi en
 * `/manifest.webmanifest`, sans session : le navigateur le lit sans cookie.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Convier",
    short_name: "Convier",
    description: "Invitations entre amis : un lien, une réponse, et c'est dans ton agenda.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // Le papier du thème clair, pour que l'écran de lancement ne flashe pas.
    background_color: "#f4ede0",
    theme_color: "#f4ede0",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
