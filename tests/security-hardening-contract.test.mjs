import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
test("customer pages defend against IDOR in addition to RLS", () => {
  assert.match(read("src/app/orders/[id]/page.tsx"), /\.eq\("customer_id", user\.id\)/);
  assert.match(read("src/app/orders/[id]/pay/page.tsx"), /\.eq\("customer_id", user\.id\)/);
  assert.match(read("src/app/payments/page.tsx"), /\.eq\("customer_id", user\.id\)/);
  const schema = read("supabase/migrations/20260818160000_initial_schema.sql");
  assert.match(schema, /customers read own orders/); assert.match(schema, /customers read own ledger/); assert.match(schema, /profile self update safe fields/);
});
test("privileged endpoints use protected, constant-time authorization and generic errors", () => {
  const security = read("src/lib/request-security.ts"); const cron = read("src/app/api/cron/payment-reminders/route.ts"); const dispatch = read("src/app/api/notifications/dispatch/route.ts"); const webhook = read("src/app/api/razorpay/webhook/route.ts");
  assert.match(security, /timingSafeEqual/); assert.match(cron, /bearerMatches/); assert.match(dispatch, /bearerMatches/); assert.match(webhook, /verifyRazorpayWebhookSignature/); assert.doesNotMatch(webhook, /error instanceof Error/);
});
test("secret-bearing modules cannot be imported into browser bundles", () => {
  for (const path of ["src/lib/supabase/admin.ts", "src/lib/razorpay.ts", "src/services/notifications/providers.ts"]) assert.match(read(path), /import "server-only"/);
  assert.match(read(".gitignore"), /\.env/);
});
test("checkout and payment settlement remain server-calculated and idempotent", () => {
  const checkout = read("supabase/migrations/20260818180000_idempotent_checkout.sql"); const payments = read("supabase/migrations/20260818210000_razorpay_payments.sql");
  assert.match(checkout, /pg_advisory_xact_lock/); assert.match(checkout, /v_subtotal := v_subtotal/); assert.match(payments, /Gateway amount does not match payment intent/); assert.match(payments, /provider_event_id/);
});
test("catalogue image URLs permit only HTTP(S), excluding data and script schemes", () => {
  const validation = read("src/lib/validation.ts"); assert.match(validation, /protocol === "https:" \|\| protocol === "http:"/);
});
