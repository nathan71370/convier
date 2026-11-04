import { test } from "node:test";
import assert from "node:assert/strict";
import { planLegacyLinks } from "./legacy-link.ts";

const dir = [
  { userId: 1, email: "Alice@X.fr", pseudo: "Alice", avatarPath: "/avatars/1.jpg" },
  { userId: 2, email: "bob@x.fr", pseudo: "Bob", avatarPath: null },
];

test("rattache par adresse, sans tenir compte de la casse", () => {
  assert.deepEqual(planLegacyLinks([{ id: "a", email: "alice@x.fr " }], dir, new Set()), [
    { id: "a", authUserId: 1, pseudo: "Alice", avatarPath: "/avatars/1.jpg" },
  ]);
});

test("ignore une adresse inconnue du SSO", () => {
  assert.deepEqual(planLegacyLinks([{ id: "z", email: "zoe@x.fr" }], dir, new Set()), []);
});

test("n'attribue pas une identité déjà portée par un autre compte local", () => {
  assert.deepEqual(planLegacyLinks([{ id: "b", email: "bob@x.fr" }], dir, new Set([2])), []);
});

test("une identité ne sert qu'une fois dans un même lot", () => {
  const links = planLegacyLinks(
    [
      { id: "b1", email: "bob@x.fr" },
      { id: "b2", email: "BOB@x.fr" },
    ],
    dir,
    new Set(),
  );
  assert.deepEqual(links.map((l) => l.id), ["b1"]);
});

test("deux adresses invalides ne se rapprochent pas l'une de l'autre", () => {
  const broken = [{ userId: 9, email: "pas-une-adresse", pseudo: "X", avatarPath: null }];
  assert.deepEqual(planLegacyLinks([{ id: "q", email: "n'importe quoi" }], broken, new Set()), []);
});
