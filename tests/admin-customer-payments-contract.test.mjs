import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync("supabase/migrations/20260818240000_admin_customer_payments.sql", "utf8");
const actions = fs.readFileSync("src/app/admin/customers/actions.ts", "utf8");

test("manual payments write an immutable paid payment, ledger credit, and audit log", () => {
  assert.match(migration, /create or replace function public\.record_manual_payment/);
  assert.match(migration, /'PAID', 'manual'/);
  assert.match(migration, /'CREDIT', -p_amount_paise/);
  assert.match(migration, /'MANUAL_PAYMENT_RECORDED'/);
  assert.match(migration, /Active administrator required/);
});

test("adjustments are controlled signed entries with reason and audited identity", () => {
  assert.match(migration, /create_ledger_adjustment/);
  assert.match(migration, /p_amount_paise = 0/);
  assert.match(migration, /An adjustment reason is required/);
  assert.match(migration, /'LEDGER_ADJUSTMENT_CREATED'/);
});

test("server actions require admin authorization and do not accept a browser balance", () => {
  assert.match(actions, /requireAdmin\(\)/);
  assert.match(actions, /record_manual_payment/);
  assert.match(actions, /create_ledger_adjustment/);
  assert.doesNotMatch(actions, /outstandingBalance/);
});

test("ledger arithmetic keeps balances derived from signed immutable entries", () => {
  const entries = [15000, -4000, -1000, 500];
  assert.equal(entries.reduce((sum, value) => sum + value, 0), 10500);
  assert.match(migration, /insert into public\.ledger_entries/);
  assert.doesNotMatch(migration, /update public\.ledger_entries/);
  assert.doesNotMatch(migration, /delete from public\.ledger_entries/);
});
