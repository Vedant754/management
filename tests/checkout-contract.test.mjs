import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync("supabase/migrations/20260818180000_idempotent_checkout.sql", "utf8");
const action = readFileSync("src/app/checkout/actions.ts", "utf8");

test("checkout ignores browser price and total fields to prevent price tampering", () => {
  assert.match(action, /p_items: values\.items/);
  assert.doesNotMatch(action, /subtotalPaise|totalPaise|unitPricePaise/);
  assert.match(migration, /v_subtotal := v_subtotal \+ v_item\.price_paise \* v_requested/);
});

test("checkout rejects sold-out items and excessive quantities while holding inventory locks", () => {
  assert.match(migration, /for update of dmi/);
  assert.match(migration, /not v_item\.is_available or v_item\.is_sold_out/);
  assert.match(migration, /v_requested > v_item\.available_quantity/);
});

test("checkout is idempotent and validates cart quantities", () => {
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /orders_customer_idempotency_idx/);
  assert.match(migration, /if v_order_id is not null then return v_order_id/);
  assert.match(migration, /v_item\.quantity < 1 or v_item\.quantity > 50/);
});
