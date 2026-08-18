-- Automated payment-reminder scheduling.  The application calls these functions
-- with the service role; no browser role can enqueue a financial reminder.

create table public.notification_cron_runs (
  id uuid primary key default gen_random_uuid(),
  job_type text not null,
  run_at timestamptz not null default now(),
  business_date date not null,
  eligible_customers integer not null default 0 check (eligible_customers >= 0),
  queued_notifications integer not null default 0 check (queued_notifications >= 0),
  successful_deliveries integer not null default 0 check (successful_deliveries >= 0),
  failed_deliveries integer not null default 0 check (failed_deliveries >= 0),
  skipped_duplicates integer not null default 0 check (skipped_duplicates >= 0),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index notification_cron_runs_job_date_idx on public.notification_cron_runs (job_type, business_date desc);
alter table public.notification_cron_runs enable row level security;
create policy "admins can read notification cron runs" on public.notification_cron_runs for select using (public.is_admin());

insert into public.business_settings (key, value) values
  ('weekly_payment_reminders_enabled', 'false'::jsonb),
  ('weekly_payment_due_weekday', '0'::jsonb)
on conflict (key) do nothing;

create or replace function public.queue_month_end_payment_reminder(
  p_customer_id uuid,
  p_period text,
  p_due_date date,
  p_payment_url text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles%rowtype;
  v_balance bigint;
  v_notification_id uuid;
  v_event_key text := 'MONTH_END_REMINDER:' || p_period || ':' || p_customer_id::text;
  v_body text;
begin
  select * into v_profile from public.profiles where id = p_customer_id and role = 'CUSTOMER' and is_active = true;
  if not found then return jsonb_build_object('status', 'ineligible'); end if;

  select coalesce(sum(amount_paise), 0) into v_balance from public.ledger_entries where customer_id = p_customer_id;
  if v_balance <= 0 then return jsonb_build_object('status', 'ineligible'); end if;

  v_body := format('Hello %s, your outstanding balance is ₹%s. Please pay by %s.', v_profile.full_name, to_char(v_balance / 100.0, 'FM999999999990.00'), to_char(p_due_date, 'DD Mon YYYY'));
  insert into public.notifications (customer_id, kind, type, template_identifier, title, body, payload, event_key)
  values (
    p_customer_id, 'PAYMENT_REMINDER', 'PAYMENT_REMINDER', 'payment_reminder', 'Payment reminder', v_body,
    jsonb_build_object('customer_name', v_profile.full_name, 'outstanding_amount_paise', v_balance, 'outstanding_amount', '₹' || to_char(v_balance / 100.0, 'FM999999999990.00'), 'due_date', p_due_date::text, 'payment_url', p_payment_url, 'billing_period', p_period),
    v_event_key
  ) on conflict (event_key) where event_key is not null do nothing returning id into v_notification_id;

  if v_notification_id is null then return jsonb_build_object('status', 'duplicate'); end if;

  if coalesce((v_profile.notification_preferences ->> 'email')::boolean, true) and v_profile.email is not null then
    insert into public.notification_deliveries (notification_id, channel, recipient, status) values (v_notification_id, 'EMAIL', v_profile.email, 'PENDING') on conflict (notification_id, channel) do nothing;
  end if;
  if coalesce((v_profile.notification_preferences ->> 'whatsapp')::boolean, true) and v_profile.phone_e164 is not null then
    insert into public.notification_deliveries (notification_id, channel, recipient, status) values (v_notification_id, 'WHATSAPP', v_profile.phone_e164, 'PENDING') on conflict (notification_id, channel) do nothing;
  end if;
  return jsonb_build_object('status', 'queued', 'notification_id', v_notification_id);
end;
$$;

revoke all on function public.queue_month_end_payment_reminder(uuid, text, date, text) from public, anon, authenticated;
grant execute on function public.queue_month_end_payment_reminder(uuid, text, date, text) to service_role;
