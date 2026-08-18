# Deployment

1. Create a Supabase project and apply the version-controlled files in `supabase/migrations/` through the Supabase CLI migration workflow. Use `supabase db reset` locally to load `supabase/seed.sql`; never run the seed file against production.
2. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel. Keep `SUPABASE_SERVICE_ROLE_KEY`, Razorpay, Resend, and WhatsApp values server-only.
3. Install dependencies with `npm install`, run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`.
4. Create the administrator Auth user through Supabase Auth (password or identity provider is managed there), then set `ADMIN_USER_ID`, `ADMIN_EMAIL`, and `ADMIN_FULL_NAME` as server-only environment variables and run `npm run provision:admin`. The command uses the service key only in its server-side process and never stores a password.
5. Configure Razorpay webhooks and messaging provider callbacks only when their server-side adapters are implemented.

## Notifications

Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` for email, plus `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and optional `WHATSAPP_API_VERSION` for WhatsApp Business Cloud API. Set a long random `NOTIFICATION_DISPATCH_SECRET`, then invoke `POST /api/notifications/dispatch` from a trusted scheduler with `Authorization: Bearer <secret>`.

Without provider credentials, development uses log-only mock adapters with synthetic provider IDs. These adapters throw in production, so missing provider configuration cannot silently send mock messages to users. Use `/admin/notifications` to inspect failed deliveries and retry after correcting provider configuration.

## Razorpay test mode

Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` only in server-side Vercel/Supabase-compatible environment configuration. Use Razorpay Test Mode keys locally and configure a webhook for `payment.captured`, `payment.authorized`, and `payment.failed` to `https://YOUR_APP/api/razorpay/webhook`. Copy the webhook signing secret into `RAZORPAY_WEBHOOK_SECRET`.

The browser receives only the Razorpay key ID, gateway order ID, amount, currency, and local payment-record ID. The key ID is intentionally checkout-safe; it never receives the key secret or webhook secret. Test the complete flow with Razorpay test cards/UPI, retry a failed payment, and resend a webhook event to confirm idempotency before enabling Live Mode.

Never paste production secrets into source control or client-prefixed variables.
# Automated payment reminders

Configure `CRON_SECRET` as a server-only Vercel environment variable. `vercel.json` invokes `/api/cron/payment-reminders` once per day at 03:00 UTC; the route verifies `Authorization: Bearer $CRON_SECRET` and calculates the business date in `Asia/Kolkata`. It only queues monthly reminders on the date two calendar days before that month's final date. The database event key `MONTH_END_REMINDER:{YYYY-MM}:{customerId}` makes repeated Cron executions safe.

The Cron runner uses the configured Resend and WhatsApp credentials. In non-production, the existing safe adapters log mock deliveries; production requires real provider credentials. Set `weekly_payment_reminders_enabled` to `true` in `business_settings` only when the weekly reminder policy is ready to be activated; `weekly_payment_due_weekday` uses Sunday `0` through Saturday `6`.
