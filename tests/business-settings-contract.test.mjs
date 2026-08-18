import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync("supabase/migrations/20260818260000_business_settings.sql", "utf8");
const actions = fs.readFileSync("src/app/admin/settings/actions.ts", "utf8");
const page = fs.readFileSync("src/app/admin/settings/page.tsx", "utf8");

test("business-setting updates are admin-only, allowlisted, and audited", () => {
  assert.match(migration, /Active administrator required/);
  assert.match(migration, /v_allowed text\[\]/);
  assert.match(migration, /BUSINESS_SETTING_UPDATED/);
  assert.match(migration, /grant execute.*service_role/);
  assert.match(actions, /requireAdmin\(\)/);
});
test("settings action validates business-critical fields before persistence", () => {
  assert.match(actions, /z\.literal\("Asia\/Kolkata"\)/);
  assert.match(actions, /z\.literal\("INR"\)/);
  assert.match(actions, /Maximum order must be greater/);
  assert.match(actions, /weeklyBillingDay/);
});
test("settings UI exposes only provider configuration status, never secrets", () => {
  assert.match(page, /Notification sender status/);
  assert.match(page, /Configured/);
  assert.doesNotMatch(page, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(page, /value=\{process\.env/);
  assert.doesNotMatch(page, /defaultValue=\{process\.env/);
});
