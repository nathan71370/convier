import assert from "node:assert/strict";
import test, { describe } from "node:test";
import { linkify } from "./linkify.ts";

const texts = (input: string) => linkify(input).map((s) => s.value);
const links = (input: string) =>
  linkify(input).filter((s) => s.type === "link").map((s) => s.value);

describe("linkify", () => {
  test("rend le texte sans lien en un seul segment", () => {
    assert.deepEqual(linkify("On se retrouve à 20h"), [
      { type: "text", value: "On se retrouve à 20h" },
    ]);
  });

  test("reconnaît une URL isolée", () => {
    assert.deepEqual(linkify("https://exemple.fr"), [
      { type: "link", value: "https://exemple.fr" },
    ]);
  });

  test("sépare le texte autour du lien", () => {
    assert.deepEqual(linkify("voir https://exemple.fr pour la carte"), [
      { type: "text", value: "voir " },
      { type: "link", value: "https://exemple.fr" },
      { type: "text", value: " pour la carte" },
    ]);
  });

  test("reconnaît plusieurs liens dans un même message", () => {
    assert.deepEqual(links("a https://un.fr b http://deux.fr c"), [
      "https://un.fr",
      "http://deux.fr",
    ]);
  });

  test("laisse la ponctuation finale hors du lien", () => {
    for (const [input, expected] of [
      ["regarde https://exemple.fr.", "https://exemple.fr"],
      ["regarde https://exemple.fr,", "https://exemple.fr"],
      ["regarde https://exemple.fr !", "https://exemple.fr"],
      ["(https://exemple.fr)", "https://exemple.fr"],
    ] as const) {
      assert.equal(links(input)[0], expected, `pour ${input}`);
    }
  });

  test("garde un chemin et une requête complets", () => {
    const url = "https://exemple.fr/salle/2?heure=20h30&t=1";
    assert.equal(links(`ici ${url} voilà`)[0], url);
  });

  test("garde une parenthèse interne, comme sur Wikipédia", () => {
    const url = "https://fr.wikipedia.org/wiki/Raclette_(fromage)";
    assert.equal(links(url)[0], url);
  });

  // Le cœur du sujet : rien d'autre que http/https ne doit devenir cliquable.
  test("ne rend jamais cliquable un schéma dangereux", () => {
    for (const input of [
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      "data:text/html;base64,PHNjcmlwdD4=",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
    ]) {
      assert.deepEqual(links(input), [], `${input} ne doit pas être un lien`);
    }
  });

  test("conserve le texte intégral, quoi qu'il arrive", () => {
    for (const input of [
      "<script>alert(1)</script>",
      "a https://exemple.fr b javascript:alert(1) c",
      "\"><img src=x onerror=alert(1)>",
      "",
    ]) {
      assert.equal(texts(input).join(""), input, `texte perdu pour ${input}`);
    }
  });

  test("ne reconnaît pas un schéma collé à un mot", () => {
    assert.deepEqual(links("nothttps://exemple.fr"), []);
  });

  test("rend une liste vide pour une chaîne vide", () => {
    assert.deepEqual(linkify(""), []);
  });

  test("traverse les retours à la ligne sans avaler la suite", () => {
    assert.deepEqual(links("https://un.fr\nhttps://deux.fr"), [
      "https://un.fr",
      "https://deux.fr",
    ]);
  });
});
