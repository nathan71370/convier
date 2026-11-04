"use client";

import { useEffect } from "react";

/**
 * Enregistre `public/sw.js`. En développement, il se mettrait entre le
 * rechargement à chaud et le serveur : on ne l'enregistre qu'en production.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Sans service worker, Convier marche comme avant : rien à signaler.
    });
  }, []);
  return null;
}
