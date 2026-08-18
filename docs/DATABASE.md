# Database and access control

## Data model

All primary business IDs are UUIDs; amounts ending in `_paise` are `BIGINT` integer paise. `business_date` is calculated in `Asia/Kolkata`. Transactional rows are retained and progress through states rather than being deleted.

| Table | Purpose |
| --- | --- |
| `profiles` | Auth-user extension: identity/contact data, role, active status and notification preferences. |
| `catalog_items` | Reusable kitchen product catalogue, including optional image URL, category, vegetarian marker, active state and base price. |
| `daily_menus` | A business-date menu and publishing/cut-off state. |
| `daily_menu_items` | A catalogue item offered on a menu, including that day’s price, available quantity, availability/sold-out state and display order. |
| `orders` | Customer purchase, independent fulfilment and payment states, totals and operational timestamps. |
| `order_items` | Immutable item name/price/quantity snapshots for an order. |
| `order_status_history` | Append-only operational transition history. |
| `payments` | Received or attempted customer payments; provider references are unique. |
| `payment_allocations` | Amount of one payment applied to one order. |
| `ledger_entries` | Append-only customer receivable accounting: positive debits, negative credits/refunds, and signed adjustments. |
| `payment_webhook_events` | Idempotent raw payment-provider event store for server processing. |
| `notifications` | Business notification intent for a customer/order. |
| `notification_deliveries` | Channel-specific dispatch attempts and provider outcomes. |
| `audit_logs` | Administrative audit trail with before/after JSON values. |
| `business_settings` | Key/value business configuration, seeded with timezone, currency and credit policy. |

## Integrity and workflow

`orders.status` is distinct from `orders.payment_status`. The schema checks non-negative totals, requires a rejection reason for rejected orders, ensures acceptance actor/timestamp are paired, and makes order-line totals equal quantity × unit price. `order_status_history` is written by a trigger whenever an order is created or its status changes. The `order_number` trigger produces a readable `GKK-YYYYMMDD-XXXXXX` value when a trusted server workflow does not provide one. Catalogue price changes cannot affect historic orders because `order_items.unit_price_paise` and `product_name` are immutable snapshots; a daily menu separately snapshots its offered price.

Indexes cover the customer order/payment/ledger history, admin work queues by order and payment state, business-date queues, published menus, and audit/history lookup.

Checkout uses the server-only `create_order_from_cart` transaction. It accepts a customer ID, idempotency UUID, menu-item IDs and quantities only; it locks today’s menu rows, rechecks published/cutoff/active/sold-out/quantity state, uses the daily-menu price to calculate totals, writes immutable order items, decrements finite availability, and then creates the order. A customer-scoped idempotency index plus an advisory transaction lock returns the same order for retries. The browser’s cart price and total are presentation values only.

## RLS and permissions

Every table has RLS enabled. `is_admin()` reads an active `profiles.role` through a security-definer function. The function is only an authorization predicate; it does not grant role elevation.

- Customers can select only their own profile, orders, order items/history, payments, payment allocations, ledger entries, notifications, and notification deliveries.
- Customers can read only active catalogue items and published menus/menu items.
- No customer `INSERT`, `UPDATE`, or `DELETE` policy exists for orders or order-state history. Checkout, payment reconciliation and fulfilment run in a trusted server-side transaction.
- Profile table grants permit a customer to update only their own safe contact/preference columns. `role`, `is_active`, and `id` cannot be changed by an authenticated browser role.
- Admin policies grant operational access to the business tables. Role provisioning remains a server-only task.
- Webhook payloads and audit logs have no public/client access. `payment_webhook_events` has no client policy at all.

Customer dashboard and order-detail queries also explicitly constrain `orders.customer_id` to the authenticated user as a defence-in-depth check on top of RLS. Dashboard outstanding balance is the signed sum of the customer’s ledger entries; a pay-later order’s remaining balance is the signed ledger sum for that order. Payment mode/status remain distinct from the order fulfilment timeline.

Admin order operations use the server-only `admin_transition_order` transaction. It takes an order row lock, permits only `PENDING → ACCEPTED|REJECTED`, `ACCEPTED → READY`, and `READY → COMPLETED`, and returns idempotently if a retry asks for an already-reached target state. The status-history trigger receives the verified admin actor ID; the transaction also writes an audit log. Unique `(order_id, kind)` notifications and `(notification_id, channel)` delivery constraints prevent duplicate email/WhatsApp jobs. Pay Later creates its positive `DEBIT` only on the first Ready transition.

Ledger entries are append-only. The calculated outstanding balance is the signed sum of `amount_paise`, never a manually editable field. `DEBIT`/legacy `CHARGE` increase balance; `CREDIT`, legacy `PAYMENT`, and `REFUND` reduce it; `ADJUSTMENT` is a signed correction. A cancellation/reversal creates a linked compensating `CREDIT` through `reverse_order_ledger_debits`, guarded by a unique reversal key and audit log. Update/delete triggers reject ordinary ledger mutations.

Razorpay payment requests are stored as `payments` rows with a provider order ID and context (`ORDER` or `BALANCE`). Browser callbacks require an HMAC signature check, and webhook requests require raw-body webhook-secret validation. `payment_webhook_events` has a provider/event unique key; both callback and webhook settlement invoke the same locked `apply_razorpay_payment` function. Payment allocations update order payment status, while Pay Later gateway payments create immutable ledger `CREDIT` entries for allocated balances.

Notifications are durable jobs, not direct provider calls. `notifications` stores a type, customer, order/payment reference, template identifier, payload, and idempotent event key. `notification_deliveries` stores channel, provider message ID, state, attempts, send/failure timestamps, and failure reason. Order/payment database triggers queue `ORDER_PLACED`, `ORDER_ACCEPTED`, `ORDER_REJECTED`, `ORDER_READY`, `PAYMENT_REQUIRED`, and `PAYMENT_RECEIVED` jobs; `queue_payment_reminder` creates idempotent `PAYMENT_REMINDER` jobs. A service-role claim function prevents duplicate concurrent sends; provider failures update only delivery state and cannot roll back the completed business transaction.

Supabase `service_role` bypasses RLS and is therefore never exposed in browser code. The `provision_profile` SQL function has all public/anon/authenticated execution privileges revoked and an explicit `service_role` execute grant; only a trusted server using the service-role key may call it.

## Migrations, seeds and tests

Apply [the schema migration](../supabase/migrations/20260818160000_initial_schema.sql) through the Supabase CLI migration flow. [Development seed data](../supabase/seed.sql) is local-only and creates relational placeholder Auth users without passwords; never apply it to production. Schema/RLS invariants are covered by repository tests, while a connected Supabase project should also execute the SQL tests in `supabase/tests` as part of database CI.
# Automated reminder operations

`notification_cron_runs` is an append-only execution log for scheduled notification work. It records each run's Asia/Kolkata business date, eligible customer count, queued notifications, delivery successes/failures, duplicate skips, and contextual metadata. Only administrators may read it through RLS; browser clients cannot create runs. `queue_month_end_payment_reminder` is service-role-only and re-computes an active customer's outstanding balance from immutable ledger entries before inserting a notification. Its unique event key prevents another monthly reminder for the same customer and billing period.

## Admin customer financial operations

Manual payments and adjustments are created only through service-role database functions after the server has verified the acting administrator. `record_manual_payment` creates a `PAID` manual payment, a matching negative `CREDIT` ledger entry, and an audit record atomically. `create_ledger_adjustment` writes a non-zero signed `ADJUSTMENT` with a required reason and audit record. Neither workflow updates or deletes ledger rows, and neither accepts an arbitrary outstanding-balance value from the browser. `queue_admin_payment_reminder` creates a durable notification job and honors the customer's email and WhatsApp preferences while auditing the admin action.

## Dashboard performance

The admin dashboard scopes order queries by `business_date`, which is the Asia/Kolkata business date, and paid-payment queries by the corresponding fixed-offset day bounds. Dashboard indexes support date/status order queues, paid payment ranges, and ledger trend retrieval. Order value is always separate from collected payments; collected payments are derived only from `PAID` payment records.

## Business settings

`business_settings` holds non-secret operational configuration only. The service-role-only `update_business_settings` procedure accepts an allowlisted set of keys, confirms an active admin actor, and audits each changed key with its before/after value. API credentials remain Vercel environment variables and are not database settings. The notification dispatch service reads `business_name` when it renders customer messages; the reminder service reads the monthly/weekly reminder settings.
