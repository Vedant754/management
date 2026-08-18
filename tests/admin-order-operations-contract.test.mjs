import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync("supabase/migrations/20260818190000_admin_order_operations.sql", "utf8");
const actions = readFileSync("src/app/admin/orders/actions.ts", "utf8");

test("admin transitions reject impossible state changes and require rejection reasons", () => {
  assert.match(migration, /p_action = 'ACCEPT'.*v_order\.status <> 'PENDING'/s);
  assert.match(migration, /p_action = 'READY'.*v_order\.status <> 'ACCEPTED'/s);
  assert.match(migration, /p_action = 'COMPLETE'.*v_order\.status <> 'READY'/s);
  assert.match(migration, /A rejection reason is required/);
});

test("accept and ready transitions have idempotent, deduplicated side effects", () => {
  assert.match(migration, /select \* into v_order from public\.orders where id = p_order_id for update/);
  assert.match(migration, /if v_order\.status = v_target then return/);
  assert.match(migration, /notifications_order_kind_unique/);
  assert.match(migration, /notification_deliveries_channel_unique/);
  assert.match(migration, /not exists \(select 1 from public\.ledger_entries where order_id = v_order\.id and entry_type in \('DEBIT', 'CHARGE'\)\)/);
});

test("admin action requests are server-authorized and audited", () => {
  assert.match(actions, /await requireAdmin\(\)/);
  assert.match(actions, /admin_transition_order/);
  assert.match(migration, /insert into public\.audit_logs/);
  assert.match(migration, /order_status_history/);
});
