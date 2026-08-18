import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
test("sign-in is a real server-side Supabase password action, not a placeholder", () => {
  const action = read("src/app/auth/sign-in/actions.ts"); const page = read("src/app/auth/sign-in/page.tsx");
  assert.match(action, /signInWithPassword/); assert.match(action, /redirect\("\/dashboard"\)/); assert.match(page, /type="password"/); assert.match(page, /form action=\{action\}/); assert.doesNotMatch(page, /Authentication will be enabled/);
});
test("Playwright runs responsive projects and keeps destructive workflows behind disposable credentials", () => {
  const config = read("playwright.config.ts"); const spec = read("e2e/product.spec.ts");
  assert.match(config, /iPhone 13/); assert.match(config, /iPad \(gen 7\)/); assert.match(config, /Desktop Chrome/); assert.match(spec, /test\.skip\(!configured/); assert.match(spec, /E2E_CUSTOMER_EMAIL/); assert.match(spec, /unauthenticated visitors cannot access admin routes/);
});
test("QA documentation distinguishes automated coverage from live-provider acceptance", () => {
  const qa = read("docs/QA.md"); assert.match(qa, /Razorpay Test Mode/); assert.match(qa, /WhatsApp test recipient/); assert.match(qa, /Never use production accounts/);
});
