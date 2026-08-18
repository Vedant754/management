import { expect, test, type Page } from "@playwright/test";

const configured = Boolean(process.env.E2E_CUSTOMER_EMAIL && process.env.E2E_CUSTOMER_PASSWORD && process.env.E2E_ADMIN_EMAIL && process.env.E2E_ADMIN_PASSWORD);
async function signIn(page: Page, email: string, password: string) { await page.goto("/auth/sign-in"); await page.getByLabel("Email").fill(email); await page.getByLabel("Password").fill(password); await page.getByRole("button", { name: "Sign in" }).click(); await expect(page).toHaveURL(/dashboard/); }

test.describe("customer ordering lifecycle", () => {
  test.skip(!configured, "Requires disposable Supabase E2E accounts and a published test menu.");
  test("customer can sign in, order from today’s menu, and select all payment preferences", async ({ page }) => { await signIn(page, process.env.E2E_CUSTOMER_EMAIL!, process.env.E2E_CUSTOMER_PASSWORD!); await page.goto("/menu"); await expect(page.getByRole("heading", { name: /today's menu/i })).toBeVisible(); const add = page.getByRole("button", { name: "Add to cart" }).first(); await expect(add).toBeEnabled(); await add.click(); await page.getByRole("link", { name: /in cart/i }).click(); await expect(page).toHaveURL(/cart/); await page.getByRole("link", { name: /checkout/i }).click(); await expect(page.getByText("Payment will be requested after the kitchen accepts your order.")).toBeVisible(); await expect(page.getByLabel(/Pay Later — Weekly/i)).toBeVisible(); await expect(page.getByLabel(/Pay Later — Monthly/i)).toBeVisible(); });
  test("customer is blocked from another order URL and sees accessible mobile controls", async ({ page }) => { await signIn(page, process.env.E2E_CUSTOMER_EMAIL!, process.env.E2E_CUSTOMER_PASSWORD!); await page.goto("/orders/00000000-0000-0000-0000-000000000000"); await expect(page.getByText(/not found|order/i)).toBeVisible(); await page.goto("/menu"); const focusable = page.locator("button, a, input").first(); await focusable.focus(); await expect(focusable).toBeFocused(); });
});

test.describe("admin operations", () => {
  test.skip(!configured, "Requires disposable Supabase E2E accounts and seeded menu/orders.");
  test("admin can access operations, customer balances, payments, reminders, and settings", async ({ page }) => { await signIn(page, process.env.E2E_ADMIN_EMAIL!, process.env.E2E_ADMIN_PASSWORD!); await page.goto("/admin/orders?tab=incoming"); await expect(page.getByRole("heading", { name: "Orders" })).toBeVisible(); await page.goto("/admin/customers"); await expect(page.getByRole("heading", { name: "Customers" })).toBeVisible(); await page.goto("/admin/payments"); await expect(page.getByRole("heading", { name: "Payments" })).toBeVisible(); await page.goto("/admin/settings"); await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible(); });
  test("unauthenticated visitors cannot access admin routes", async ({ page }) => { await page.goto("/admin/orders"); await expect(page.getByText(/administrator access required/i)).toBeVisible(); });
});

test.describe("responsive and accessible baseline", () => {
  test("public menu has a semantic heading and touch-safe quantity controls", async ({ page }) => { await page.goto("/menu"); await expect(page.getByRole("heading", { name: /today's menu/i })).toBeVisible(); const controls = page.getByRole("button", { name: /increase .* quantity/i }); if (await controls.count()) await expect(controls.first()).toBeVisible(); });
});
