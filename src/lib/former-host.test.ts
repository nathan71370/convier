import assert from "node:assert/strict";
import { test } from "node:test";
import { formerHostTarget } from "./former-host.ts";

const env = { FORMER_HOSTS: "old.example.com, older.example.com", APP_URL: "https://new.example.com" };

test("a request on a former host goes to the same path at the new address", () => {
  assert.equal(formerHostTarget("old.example.com", "/e/abc?x=1", env), "https://new.example.com/e/abc?x=1&moved=1");
  assert.equal(formerHostTarget("OLDER.example.com:443", "/", env), "https://new.example.com/?moved=1");
});

test("the current host and unknown hosts are left alone", () => {
  assert.equal(formerHostTarget("new.example.com", "/e/abc", env), null);
  assert.equal(formerHostTarget("other.example.com", "/", env), null);
  assert.equal(formerHostTarget(null, "/", env), null);
});

test("nothing happens without FORMER_HOSTS or APP_URL", () => {
  assert.equal(formerHostTarget("old.example.com", "/", { APP_URL: env.APP_URL }), null);
  assert.equal(formerHostTarget("old.example.com", "/", { FORMER_HOSTS: env.FORMER_HOSTS }), null);
});

test("a path cannot send the visitor to another site, nor loop", () => {
  assert.equal(formerHostTarget("old.example.com", "//evil.example/x", env), "https://new.example.com/evil.example/x?moved=1");
  assert.equal(formerHostTarget("old.example.com", "/", { FORMER_HOSTS: "old.example.com", APP_URL: "https://old.example.com" }), null);
});
