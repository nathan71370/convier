import { test } from "node:test";
import assert from "node:assert/strict";
import { isPublicPath } from "./public-path.ts";

test("PWA files are served without a session", () => {
  for (const path of [
    "/manifest.webmanifest",
    "/sw.js",
    "/offline.html",
    "/favicon.ico",
    "/icon.svg",
    "/apple-icon.png",
    "/icons/icon-192.png",
    "/icons/icon-512.png",
    "/icons/maskable-512.png",
  ]) {
    assert.equal(isPublicPath(path), true, path);
  }
});

test("the container healthcheck and the /login hand-over are public", () => {
  assert.equal(isPublicPath("/api/health"), true);
  assert.equal(isPublicPath("/login"), true);
});

test("pages and API routes need a session", () => {
  for (const path of [
    "/",
    "/profil",
    "/e/une-soiree",
    "/e/une-soiree/manage",
    "/e/une-soiree/share",
    "/api/e/une-soiree/ics",
    "/api/e/une-soiree/messages",
  ]) {
    assert.equal(isPublicPath(path), false, path);
  }
});

test("a public name is not a prefix that opens other paths", () => {
  for (const path of ["/login/x", "/api/health/x", "/api/healthz", "/sw.js.map", "/icons", "/iconsX/a.png", "/e/icons/a"]) {
    assert.equal(isPublicPath(path), false, path);
  }
});
