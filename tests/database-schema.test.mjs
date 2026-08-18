import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schema = readFileSync("supabase/migrations/20260818160000_initial_schema.sql", "utf8");

test("schema defines every required business table", () => {
  for (const table of ["profiles", "catalog_items", "daily_menus", "daily_menu_items", "orders", "order_items", "order_status_history", "payments", "payment_allocations", "ledger_entries", "payment_webhook_events", "notifications", "notification_deliveries", "audit_logs", "business_settings"]) {
    assert.match(schema, new RegExp(`create table public\\.${table} \\(`));
  }
});

test("money, business defaults, and RLS guardrails are encoded in the migration", () => {
  assert.match(schema, /price_paise bigint/i);
  assert.match(schema, /subtotal_paise bigint/i);
  assert.match(schema, /\('timezone', '"Asia\/Kolkata"'\)/);
  assert.match(schema, /alter table public\.orders enable row level security/i);
  assert.match(schema, /revoke all on function public\.provision_profile/i);
  assert.doesNotMatch(schema, /create policy "customers.*" on public\.orders for update/i);
});
