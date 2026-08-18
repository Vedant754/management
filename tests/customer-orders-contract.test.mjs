import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const list = readFileSync("src/app/orders/page.tsx", "utf8");
const detail = readFileSync("src/app/orders/[id]/page.tsx", "utf8");
const customerAuth = readFileSync("src/lib/customer-orders.ts", "utf8");

test("order screens require an authenticated active customer", () => {
  assert.match(customerAuth, /auth\.getUser\(\)/);
  assert.match(customerAuth, /profile\.role !== "CUSTOMER"/);
  assert.match(customerAuth, /!profile\.is_active/);
});

test("order list and detail scope records to the current customer", () => {
  assert.match(list, /\.eq\("customer_id", user\.id\)/);
  assert.match(detail, /\.eq\("id", id\)\.eq\("customer_id", user\.id\)/);
});

test("detail distinguishes fulfilment and payment while rendering the required lifecycle", () => {
  assert.match(detail, /"Order placed"/);
  assert.match(detail, /"Accepted"/);
  assert.match(detail, /"Ready"/);
  assert.match(detail, /"Completed"/);
  assert.match(detail, /order\.payment_mode === "PAY_NOW"/);
  assert.match(detail, /Remaining business-account balance/);
});
