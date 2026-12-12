import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/app";

/**
 * Rend l'application installable sur l'écran d'accueil. Servi en
 * `/manifest.webmanifest`, sans session : le navigateur le lit sans cookie.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: APP_NAME,
    short_name: APP_NAME,
    description: "Invitations entre amis : un lien, une réponse, et c'est dans ton agenda.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // Black like the icon: the launch screen is the icon on its own square.
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
