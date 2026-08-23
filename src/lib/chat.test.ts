import assert from "node:assert/strict";
import test, { describe } from "node:test";
import {
  conversationVersion,
  groupReactions,
  isReaction,
  MAX_BODY,
  REACTIONS,
} from "./chat.ts";

const r = (messageId: string, userId: string, emoji: string) => ({
  messageId,
  userId,
  emoji,
});

describe("isReaction", () => {
  test("accepte ce que propose la palette", () => {
    for (const emoji of REACTIONS) assert.equal(isReaction(emoji), true);
  });

  test("refuse tout le reste", () => {
    for (const value of ["🍕", "", "a", "<script>", "👍👍"]) {
      assert.equal(isReaction(value), false, `${value} devrait être refusé`);
    }
  });
});

describe("groupReactions", () => {
  test("rend une liste vide quand personne n'a réagi", () => {
    assert.deepEqual(groupReactions([], "m1", "u1"), []);
  });

  test("compte les réactions d'un même emoji", () => {
    const groups = groupReactions(
      [r("m1", "u1", "👍"), r("m1", "u2", "👍"), r("m1", "u3", "👍")],
      "m1",
      "u9",
    );
    assert.deepEqual(groups, [{ emoji: "👍", count: 3, mine: false }]);
  });

  test("signale celles de l'utilisateur courant", () => {
    const groups = groupReactions([r("m1", "u1", "👍"), r("m1", "u2", "👍")], "m1", "u2");
    assert.equal(groups[0].mine, true);
  });

  test("ignore les réactions des autres messages", () => {
    const groups = groupReactions([r("m1", "u1", "👍"), r("m2", "u1", "❤️")], "m1", "u1");
    assert.deepEqual(groups, [{ emoji: "👍", count: 1, mine: true }]);
  });

  test("range les emoji dans l'ordre de la palette, pas d'arrivée", () => {
    const groups = groupReactions(
      [r("m1", "u1", "🎉"), r("m1", "u2", "👍"), r("m1", "u3", "❤️")],
      "m1",
      "u1",
    );
    assert.deepEqual(
      groups.map((g) => g.emoji),
      ["👍", "❤️", "🎉"],
    );
  });
});

describe("conversationVersion", () => {
  test("change quand un message arrive", () => {
    assert.notEqual(conversationVersion("m1", 1, 0), conversationVersion("m2", 2, 0));
  });

  test("change quand une réaction est ajoutée ou retirée", () => {
    assert.notEqual(conversationVersion("m1", 1, 0), conversationVersion("m1", 1, 1));
  });

  test("change quand un message est supprimé au milieu", () => {
    // Le dernier message ne bouge pas, mais le compte si.
    assert.notEqual(conversationVersion("m9", 5, 2), conversationVersion("m9", 4, 2));
  });

  test("reste identique tant que rien ne bouge", () => {
    assert.equal(conversationVersion("m1", 3, 4), conversationVersion("m1", 3, 4));
  });

  test("sait décrire une conversation vide", () => {
    assert.equal(typeof conversationVersion(null, 0, 0), "string");
  });
});

describe("limites", () => {
  test("un message a une longueur maximale utilisable", () => {
    assert.ok(MAX_BODY >= 500);
  });

  test("la palette tient sur une ligne", () => {
    assert.ok(REACTIONS.length <= 10);
  });
});
