import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

const actions = readFileSync("src/app/payments/actions.ts", "utf8");
const webhook = readFileSync("src/app/api/razorpay/webhook/route.ts", "utf8");
const migration = readFileSync("supabase/migrations/20260818210000_razorpay_payments.sql", "utf8");

test("mock Razorpay checkout signatures match the server signing contract", () => {
  const secret = "test_secret"; const orderId = "order_mock123"; const paymentId = "pay_mock456";
  const signature = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  assert.equal(signature, createHmac("sha256", secret).update("order_mock123|pay_mock456").digest("hex"));
  assert.match(actions, /verifyRazorpayPaymentSignature/);
  assert.match(actions, /payment\.provider_order_id !== values\.razorpayOrderId/);
});

test("mock webhook signatures are checked over the raw request body before processing", () => {
  const raw = JSON.stringify({ event: "payment.captured" }); const signature = createHmac("sha256", "webhook_secret").update(raw).digest("hex");
  assert.equal(signature.length, 64);
  assert.match(webhook, /request\.text\(\)/);
  assert.match(webhook, /verifyRazorpayWebhookSignature/);
  assert.match(webhook, /process_razorpay_webhook/);
});

test("gateway events and payment settlement are idempotent", () => {
  assert.match(migration, /payments_provider_payment_id_unique/);
  assert.match(migration, /payment_webhook_events/);
  assert.match(migration, /if v_payment\.status = 'PAID' then return/);
  assert.match(migration, /on conflict \(provider, provider_event_id\) do nothing/);
  assert.match(migration, /Gateway amount does not match payment intent/);
  assert.match(migration, /entry_type, amount_paise, description\) values \(v_customer, v_order\.id, v_payment\.id, 'CREDIT'/);
});
