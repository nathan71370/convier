import { test } from "node:test";
import assert from "node:assert/strict";
import { authUserIdFromSub, avatarPathFromPicture, avatarUrl, decideLink } from "./identity.ts";

test("sub: the provider's numeric id, as the old client returned it", () => {
  assert.equal(authUserIdFromSub("1"), 1);
  assert.equal(authUserIdFromSub("42"), 42);
  assert.equal(authUserIdFromSub("123456789012345"), 123456789012345);
});

test("sub: anything that is not a plain positive integer is refused", () => {
  for (const sub of ["", "0", "07", "-1", "+1", "1.0", "1e3", " 1", "1 ", "0x10", "abc", "1234567890123456", "١", "1\n"]) {
    assert.equal(authUserIdFromSub(sub), null, JSON.stringify(sub));
  }
  assert.equal(authUserIdFromSub(undefined), null);
  assert.equal(authUserIdFromSub(7 as unknown as string), null);
});

const ISSUER = "https://auth.example.com";

test("picture → the relative path the cache has always stored", () => {
  assert.equal(avatarPathFromPicture(`${ISSUER}/avatars/7.jpg`, ISSUER), "/avatars/7.jpg");
  assert.equal(avatarPathFromPicture(`${ISSUER}/avatars/7.jpg?v=3`, ISSUER), "/avatars/7.jpg?v=3");
  // A trailing slash on the configured issuer changes nothing.
  assert.equal(avatarPathFromPicture(`${ISSUER}/avatars/7.jpg`, `${ISSUER}/`), "/avatars/7.jpg");
});

test("picture: absent, or not served by the provider → no photo", () => {
  assert.equal(avatarPathFromPicture(undefined, ISSUER), null);
  assert.equal(avatarPathFromPicture("", ISSUER), null);
  assert.equal(avatarPathFromPicture("https://elsewhere.example/avatars/7.jpg", ISSUER), null);
  assert.equal(avatarPathFromPicture("https://auth.example.com.evil.test/avatars/7.jpg", ISSUER), null);
  assert.equal(avatarPathFromPicture(`${ISSUER}//evil.test/a.jpg`, ISSUER), null);
  assert.equal(avatarPathFromPicture(ISSUER, ISSUER), null);
});

test("avatarUrl resolves a stored relative path against the issuer", () => {
  assert.equal(avatarUrl("/avatars/7.jpg", ISSUER), `${ISSUER}/avatars/7.jpg`);
  assert.equal(avatarUrl("/avatars/7.jpg", `${ISSUER}/`), `${ISSUER}/avatars/7.jpg`);
  assert.equal(avatarUrl(null, ISSUER), null);
  assert.equal(avatarUrl(undefined, ISSUER), null);
  assert.equal(avatarUrl("", ISSUER), null);
});

test("avatarUrl and avatarPathFromPicture are inverse of each other", () => {
  const picture = `${ISSUER}/avatars/12.webp`;
  assert.equal(avatarUrl(avatarPathFromPicture(picture, ISSUER), ISSUER), picture);
});

test("link: a row already carrying this identity wins, whatever the email", () => {
  assert.deepEqual(decideLink({ id: "a" }, { id: "b", authUserId: null }, "x@x.fr"), { kind: "known", id: "a" });
  assert.deepEqual(decideLink({ id: "a" }, undefined, undefined), { kind: "known", id: "a" });
});

test("link: a pre-SSO row with the same address is attached, once", () => {
  assert.deepEqual(decideLink(undefined, { id: "b", authUserId: null }, "x@x.fr"), { kind: "link", id: "b" });
});

test("link: an address held by a row linked to someone else is never taken over", () => {
  assert.deepEqual(decideLink(undefined, { id: "b", authUserId: 9 }, "x@x.fr"), { kind: "conflict" });
});

test("link: nobody known → a new row, which needs an address", () => {
  assert.deepEqual(decideLink(undefined, undefined, "x@x.fr"), { kind: "create" });
  assert.deepEqual(decideLink(undefined, undefined, undefined), { kind: "no-email" });
});
