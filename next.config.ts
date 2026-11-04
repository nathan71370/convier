import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emits .next/standalone: a self-contained server with only the traced
  // dependencies, so the runtime image carries no build toolchain.
  output: "standalone",

  async headers() {
    return [
      {
        // Toujours revalidé : un service worker resté en cache garderait chaque
        // appareil sur une ancienne version, sans moyen de l'en sortir.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
