# End-to-end QA

Run unit/integration contracts with `npm test` and browser tests with `npm run test:e2e`. Playwright uses mobile, tablet, and desktop projects. Install dependencies and browsers first with `npm install` and `npx playwright install --with-deps`.

The E2E suite is intentionally skipped unless `E2E_CUSTOMER_EMAIL`, `E2E_CUSTOMER_PASSWORD`, `E2E_ADMIN_EMAIL`, and `E2E_ADMIN_PASSWORD` are configured. Point `E2E_BASE_URL` at a disposable Supabase-backed deployment containing a published menu and test orders. Never use production accounts or live payment/provider credentials.

The automated contracts cover server-calculated totals, sold-out/expired menus, duplicate order/state/webhook handling, payment success/failure, ledger integrity, notification retry behavior, month-end duplicate reminders, authorization, RLS, and invalid input. Playwright exercises real authentication, menu/cart/checkout payment options, admin operations surfaces, unauthorized admin/customer access, responsive projects, semantic headings, keyboard focus, and labelled quantity controls.

## Acceptance matrix

Use a disposable seeded project to run these browser scenarios in order: customer sign-in; published-menu viewing; add/increase/decrease cart lines; PAY_NOW checkout and pending confirmation; admin accept; customer payment-required state; Razorpay Test Mode success; admin Ready; customer Ready state; admin completion. Repeat checkout with `PAY_LATER_WEEKLY` and `PAY_LATER_MONTHLY`, then verify the READY ledger debit and balance page.

For administration, create/publish a menu, verify incoming order, reject one order with a reason, accept another, mark it Ready and Completed, inspect the customer ledger, record a manual payment, and queue a reminder. Exercise sold-out and expired menus, invalid form values, repeated checkout, double Accept, double Ready, duplicate webhook, failed Razorpay payment, failed email/WhatsApp delivery, unauthorized `/admin` access, cross-customer order/ledger URLs, and repeated month-end Cron invocation. The repository contract tests already cover the server-side integrity outcomes for these failure cases; execute the browser matrix after installing Playwright and configuring E2E accounts.

Full live-provider verification still requires a Razorpay Test Mode account, Resend sandbox/domain, and WhatsApp test recipient. The repository’s integration tests mock the signed Razorpay flow and safe development notification adapters; perform live gateway/provider acceptance testing outside production before enabling them.
