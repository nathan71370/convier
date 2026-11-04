// Exporte les photos que Convier stockait lui-même, avant que limperiam-auth
// ne s'en charge pour tout le domaine. Sortie : un JSON
// { "adresse@exemple.fr": "data:image/jpeg;base64,…" } sur la sortie standard,
// à passer à `scripts/import-avatars.ts` côté service.
//
// Auto-suffisant : l'image de production ne contient pas `src/`, seulement le
// bundle standalone — et @libsql/client, natif, qui reste dans node_modules.
//
//   docker exec CONVIER node scripts/export-photos.mjs > /tmp/photos.json

import { createClient } from "@libsql/client";

const url = process.env.DATABASE_URL ?? "file:./data/local.db";
const db = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });

async function columns(table) {
  const result = await db.execute(`PRAGMA table_info(${table})`);
  return new Set(result.rows.map((row) => String(row.name)));
}

const photos = new Map();
const isPhoto = (value) => typeof value === "string" && value.startsWith("data:image/");

// 1. Les profils de l'époque où Convier avait ses propres comptes : la photo
//    la plus délibérée, choisie sur la page de profil. Elle prime.
if ((await columns("users")).has("photo")) {
  const rows = await db.execute("SELECT email, photo FROM users WHERE photo IS NOT NULL");
  for (const row of rows.rows) {
    if (isPhoto(row.photo)) photos.set(String(row.email).toLowerCase(), row.photo);
  }
}

// 2. Les réponses d'avant les comptes, rattachées par la migration : la plus
//    récente par personne, seulement si le profil n'en avait pas.
const guestColumns = await columns("guests");
if (guestColumns.has("email") && guestColumns.has("photo")) {
  const rows = await db.execute(
    "SELECT email, photo FROM guests WHERE email IS NOT NULL AND photo IS NOT NULL ORDER BY updated_at DESC",
  );
  for (const row of rows.rows) {
    const email = String(row.email).trim().toLowerCase();
    if (!photos.has(email) && isPhoto(row.photo)) photos.set(email, row.photo);
  }
}

process.stdout.write(`${JSON.stringify(Object.fromEntries(photos), null, 2)}\n`);
// Sur la sortie d'erreur, pour ne pas polluer le JSON redirigé vers un fichier.
console.error(`${photos.size} photo(s) exportée(s).`);
