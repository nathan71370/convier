import assert from "node:assert/strict";
import { test } from "node:test";
import { localPerson, noAuthFrom } from "./mode.ts";

test("sign-in stays on unless AUTH_MODE=none", () => {
  assert.equal(noAuthFrom({}), false);
  assert.equal(noAuthFrom({ AUTH_MODE: "oidc", NODE_ENV: "production" }), false);
  assert.equal(noAuthFrom({ AUTH_MODE: "none", NODE_ENV: "development" }), true);
});

test("AUTH_MODE=none is refused in production unless ALLOW_NO_AUTH=1", () => {
  assert.throws(() => noAuthFrom({ AUTH_MODE: "none", NODE_ENV: "production" }), /ALLOW_NO_AUTH/);
  assert.equal(noAuthFrom({ AUTH_MODE: "none", NODE_ENV: "production", ALLOW_NO_AUTH: "1" }), true);
});

test("the local person has a default name", () => {
  assert.equal(localPerson({}).name, "Owner");
  assert.equal(localPerson({ NO_AUTH_NAME: " Lou " }).name, "Lou");
});
