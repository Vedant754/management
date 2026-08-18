import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync("supabase/migrations/20260818220000_notification_service.sql", "utf8");
const providers = readFileSync("src/services/notifications/providers.ts", "utf8");
const templates = readFileSync("src/services/notifications/templates.ts", "utf8");
const dispatch = readFileSync("src/services/notifications/dispatch.ts", "utf8");

test("notification events and deliveries have durable idempotency and retry metadata", () => {
  assert.match(migration, /notifications_event_key_unique/);
  assert.match(migration, /on conflict \(notification_id, channel\) do nothing/);
  assert.match(migration, /attempts = attempts \+ 1/);
  assert.match(migration, /failed_at/);
  assert.match(migration, /failure_reason/);
  assert.match(migration, /status = 'SENDING'/);
});

test("ready and payment-reminder templates contain the required customer information", () => {
  assert.match(templates, /Your order #\$\{orderNumber\} is ready\./);
  assert.match(templates, /customer_name/);
  assert.match(templates, /outstanding_amount/);
  assert.match(templates, /due_date/);
  assert.match(templates, /Pay securely/);
});

test("provider adapters use safe development mocks but reject missing credentials in production", () => {
  assert.match(providers, /RESEND_API_KEY/);
  assert.match(providers, /graph\.facebook\.com/);
  assert.match(providers, /if \(production\(\)\) throw new Error/);
  assert.match(dispatch, /claim_notification_delivery/);
  assert.match(dispatch, /status: "FAILED"/);
});
