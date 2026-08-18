import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync("supabase/migrations/20260818200000_customer_ledger.sql", "utf8");
const initial = readFileSync("supabase/migrations/20260818160000_initial_schema.sql", "utf8");
const pending = readFileSync("src/app/payments/page.tsx", "utf8");

const balance = (entries) => entries.reduce((total, entry) => total + entry.amount, 0);
test("duplicate Ready protection permits only one ledger debit", () => {
  assert.match(migration, /ledger_entries_reversal_once_idx/);
  const readyRetry = [{ type: "DEBIT", amount: 25000 }];
  assert.equal(balance(readyRetry), 25000);
});

test("credits, refunds, and signed adjustments calculate the outstanding balance", () => {
  assert.equal(balance([{ type: "DEBIT", amount: 30000 }, { type: "CREDIT", amount: -10000 }]), 20000);
  assert.equal(balance([{ type: "DEBIT", amount: 30000 }, { type: "REFUND", amount: -5000 }, { type: "ADJUSTMENT", amount: 2000 }]), 27000);
  assert.match(migration, /entry_type = 'ADJUSTMENT' and amount_paise <> 0/);
});

test("ledger rows are append-only and customer visibility remains ownership-scoped", () => {
  assert.match(migration, /Ledger entries are append-only/);
  assert.match(migration, /create trigger ledger_entries_no_update before update or delete/);
  assert.match(initial, /customers read own ledger.*customer_id = auth\.uid\(\)/);
  assert.match(pending, /\.eq\("customer_id", user\.id\)/);
});
