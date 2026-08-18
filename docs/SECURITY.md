# Security and integrity review

Reviewed: authentication and authorization boundaries, Supabase RLS, trusted server operations, checkout/payment integrity, webhooks, Cron, notifications, input handling, logging, PII, and duplicate submission controls.

## Controls in place

- Browser clients use the Supabase anon key only. The service-role client, Razorpay helpers, and notification providers are server-only modules; service-role and payment/provider secrets are ignored by Git and must never use `NEXT_PUBLIC_` names.
- RLS limits customers to their own profiles, orders, payments, ledger entries, notifications, and related rows. Order detail, payment, and ledger pages additionally filter by the authenticated customer ID to prevent IDOR through changed URLs. Customer SQL privileges permit updates only to safe profile fields, not `role` or `is_active`.
- Checkout trusts only menu-item IDs and quantities. The locked database transaction recomputes prices/totals, validates menu availability and quantity, and uses a customer/idempotency-key lock to prevent duplicate orders.
- Admin server actions authenticate an active admin and use service-only transactional RPCs for state changes, payments, ledger adjustments, and setting changes. Financial and administrative operations record audit logs.
- Razorpay callbacks require an HMAC signature; webhooks validate the raw request body signature before processing. Database event IDs and provider IDs make settlement idempotent and the gateway amount must match the server-created payment intent.
- Cron and internal dispatch endpoints require a timing-safe Bearer-secret comparison, have a process-local rate-limit backstop, and return generic errors rather than internal database/provider error text. Deploy distributed rate limiting/WAF rules at Vercel for multi-instance enforcement.
- Notification adapters never log credentials. Production refuses missing provider credentials rather than silently using mock delivery. Admin views contain PII only behind the admin authorization boundary.
- Catalogue image values are URLs only and are restricted to `https:` or `http:`; no upload pipeline exists, so there is no application file ingestion surface.

## Operational requirements

- Set strong, distinct `CRON_SECRET`, `NOTIFICATION_DISPATCH_SECRET`, Razorpay, Supabase service-role, Resend, and WhatsApp environment variables in the deployment platform only.
- Restrict Vercel Cron access, configure WAF/rate limits for public webhook paths, and rotate secrets after any suspected exposure.
- Retain Supabase migration/RLS tests in database CI. Next.js server actions rely on framework origin protections; production deployments should retain same-origin settings and HTTPS.
- Do not put access tokens, passwords, API keys, full webhook payloads, or full payment details into logs, audit metadata, or support tickets.

## Findings fixed in this pass

1. Privileged endpoint error responses could expose internal errors. They now return generic public failures.
2. Secret-bearing modules did not explicitly prevent client imports. They now use `server-only`.
3. Protected Bearer comparisons were direct strings. They now use timing-safe comparison.
4. Catalogue image validation accepted non-web schemes. It now permits HTTP(S) only.
