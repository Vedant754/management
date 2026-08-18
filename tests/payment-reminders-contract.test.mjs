import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

function endOfMonth(year, month) { return new Date(Date.UTC(year, month, 0)).getUTCDate(); }
function reminderDate(year, month) { return `${year}-${String(month).padStart(2, "0")}-${String(endOfMonth(year, month) - 2).padStart(2, "0")}`; }
function kolkataDate(value) { const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value)); const map = Object.fromEntries(parts.map(({ type, value: part }) => [type, part])); return `${map.year}-${map.month}-${map.day}`; }

test("monthly reminder date is two calendar days before every month end", () => {
  assert.equal(reminderDate(2026, 1), "2026-01-29");
  assert.equal(reminderDate(2026, 2), "2026-02-26");
  assert.equal(reminderDate(2024, 2), "2024-02-27");
  assert.equal(reminderDate(2026, 4), "2026-04-28");
  assert.equal(reminderDate(2026, 5), "2026-05-29");
});

test("Asia/Kolkata business day is used at the UTC boundary", () => {
  assert.equal(kolkataDate("2026-01-28T20:00:00.000Z"), "2026-01-29");
});

test("reminder migration prevents zero balance and duplicate cron messages", () => {
  const migration = fs.readFileSync("supabase/migrations/20260818230000_automated_payment_reminders.sql", "utf8");
  assert.match(migration, /if v_balance <= 0 then return jsonb_build_object\('status', 'ineligible'\)/);
  assert.match(migration, /MONTH_END_REMINDER:' \|\| p_period \|\| ':' \|\| p_customer_id/);
  assert.match(migration, /on conflict \(event_key\) where event_key is not null do nothing returning id/);
});

test("daily cron route is protected and scheduled", () => {
  const route = fs.readFileSync("src/app/api/cron/payment-reminders/route.ts", "utf8");
  const vercel = fs.readFileSync("vercel.json", "utf8");
  assert.match(route, /bearerMatches\(request, secret\)/);
  assert.match(route, /runMonthlyPaymentReminders/);
  assert.match(vercel, /payment-reminders/);
});
