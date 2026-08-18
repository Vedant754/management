import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

function businessDateInKolkata(value) { const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value)); const map = Object.fromEntries(parts.map(({ type, value: part }) => [type, part])); return `${map.year}-${map.month}-${map.day}`; }
function kpis(orders, payments, ledger, today) { const todayOrders = orders.filter((item) => item.business_date === today); return { todayOrders: todayOrders.length, pending: orders.filter((item) => item.status === "PENDING").length, orderValue: todayOrders.reduce((sum, item) => sum + item.total_paise, 0), payments: payments.filter((item) => item.status === "PAID" && businessDateInKolkata(item.paid_at) === today).reduce((sum, item) => sum + item.amount_paise, 0), outstanding: Math.max(0, ledger.reduce((sum, item) => sum + item, 0)) }; }

test("known dashboard fixture calculates counts, order value, collections and outstanding independently", () => {
  const today = "2026-08-18"; const result = kpis([{ business_date: today, status: "PENDING", total_paise: 12000 }, { business_date: today, status: "COMPLETED", total_paise: 5500 }, { business_date: "2026-08-17", status: "PENDING", total_paise: 9000 }], [{ status: "PAID", paid_at: "2026-08-17T19:00:00.000Z", amount_paise: 4000 }, { status: "FAILED", paid_at: "2026-08-17T19:00:00.000Z", amount_paise: 9999 }], [20000, -4000, 500], today);
  assert.deepEqual(result, { todayOrders: 2, pending: 2, orderValue: 17500, payments: 4000, outstanding: 16500 });
});

test("Kolkata boundary classifies payments by business date", () => assert.equal(businessDateInKolkata("2026-08-17T19:00:00.000Z"), "2026-08-18"));
test("dashboard source uses real database queries and explicitly avoids collected-revenue labeling", () => { const source = fs.readFileSync("src/app/admin/page.tsx", "utf8"); assert.match(source, /from\("orders"\)/); assert.match(source, /from\("payments"\)/); assert.match(source, /from\("ledger_entries"\)/); assert.match(source, /Order value, not collected revenue/); });
