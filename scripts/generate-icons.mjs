// Génère les icônes de l'application installable à partir d'un seul dessin :
// l'étoile ✦ vermillon de l'en-tête, sur le papier du thème. Dessinée en
// tracé plutôt qu'avec le glyphe, pour ne dépendre d'aucune police.
//
//   node scripts/generate-icons.mjs
//
// Les PNG produits sont versionnés : ce script ne sert qu'à les refaire.
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const PAPER = "#f4ede0";
const VERMILION = "#c2452a";

/** Étoile à quatre branches aux flancs incurvés, centrée sur 512×512. */
function star(radius) {
  const c = 256;
  const k = radius * 0.13;
  return `M ${c} ${c - radius}
    Q ${c + k} ${c - k} ${c + radius} ${c}
    Q ${c + k} ${c + k} ${c} ${c + radius}
    Q ${c - k} ${c + k} ${c - radius} ${c}
    Q ${c - k} ${c - k} ${c} ${c - radius} Z`;
}

/**
 * `radius` : taille de l'étoile. `rounded` : coins arrondis pour l'icône
 * classique ; l'icône « maskable » reste pleine, le système y découpe sa
 * propre forme et ne garde sûrement que le disque central (80 %).
 */
function svg({ radius, rounded }) {
  const rx = rounded ? 112 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${rx}" fill="${PAPER}"/>
  <path d="${star(radius)}" fill="${VERMILION}"/>
</svg>`;
}

const outputs = [
  { file: "public/icons/icon-192.png", size: 192, radius: 190, rounded: true },
  { file: "public/icons/icon-512.png", size: 512, radius: 190, rounded: true },
  { file: "public/icons/maskable-512.png", size: 512, radius: 150, rounded: false },
  // iOS arrondit lui-même et refuse la transparence : carré plein.
  { file: "src/app/apple-icon.png", size: 180, radius: 170, rounded: false },
];

for (const { file, size, radius, rounded } of outputs) {
  await sharp(Buffer.from(svg({ radius, rounded })))
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(file);
  console.info(file);
}

// Favicon vectoriel, servi par Next depuis `src/app/icon.svg`.
writeFileSync("src/app/icon.svg", svg({ radius: 210, rounded: true }));
console.info("src/app/icon.svg");
