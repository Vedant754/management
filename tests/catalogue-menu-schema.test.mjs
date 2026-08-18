import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const schema = readFileSync("supabase/migrations/20260818170000_catalogue_and_menu_management.sql", "utf8");
const actions = readFileSync("src/app/admin/menu/actions.ts", "utf8");

test("catalogue and daily-menu migration retains independent historical pricing", () => {
  assert.match(schema, /add column image_url text/i);
  assert.match(schema, /add column is_vegetarian boolean/i);
  assert.match(schema, /add column available_quantity integer/i);
  assert.match(schema, /add column is_sold_out boolean/i);
  assert.match(schema, /order_items\.unit_price_paise is 'Immutable price/i);
  assert.doesNotMatch(schema, /alter table public\.order_items[\s\S]*update/i);
});

test("daily-menu mutations require server authorization and validate input", () => {
  assert.match(actions, /await requireAdmin\(\)/);
  assert.match(actions, /dailyMenuSchema\.parse/);
  assert.match(actions, /dailyMenuItemSchema\.parse/);
  assert.match(actions, /businessDateToday\(\)/);
});
