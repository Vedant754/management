-- Controlled, append-only administration of customer receivables.
alter table public.payments add column reference text;
alter table public.payments add column notes text;
create index payments_customer_paid_at_idx on public.payments (customer_id, paid_at desc);

create or replace function public.record_manual_payment(
  p_customer_id uuid, p_amount_paise bigint, p_method text, p_reference text, p_notes text, p_paid_at timestamptz, p_admin_id uuid
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_payment_id uuid;
begin
  if not exists (select 1 from public.profiles where id = p_admin_id and role = 'ADMIN' and is_active) then raise exception 'Active administrator required'; end if;
  if not exists (select 1 from public.profiles where id = p_customer_id and role = 'CUSTOMER' and is_active) then raise exception 'Active customer required'; end if;
  if p_amount_paise <= 0 then raise exception 'Payment amount must be positive'; end if;
  if p_method not in ('CASH', 'UPI', 'BANK_TRANSFER', 'OTHER') then raise exception 'Unsupported payment method'; end if;
  insert into public.payments (customer_id, amount_paise, status, provider, method, reference, notes, recorded_by, paid_at)
  values (p_customer_id, p_amount_paise, 'PAID', 'manual', p_method, nullif(btrim(p_reference), ''), nullif(btrim(p_notes), ''), p_admin_id, coalesce(p_paid_at, now())) returning id into v_payment_id;
  insert into public.ledger_entries (customer_id, payment_id, entry_type, amount_paise, description)
  values (p_customer_id, v_payment_id, 'CREDIT', -p_amount_paise, 'Manual ' || replace(p_method, '_', ' ') || ' payment');
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, after_data)
  values (p_admin_id, 'MANUAL_PAYMENT_RECORDED', 'payments', v_payment_id, jsonb_build_object('customer_id', p_customer_id, 'amount_paise', p_amount_paise, 'method', p_method, 'reference', nullif(btrim(p_reference), ''), 'paid_at', coalesce(p_paid_at, now())));
  return v_payment_id;
end $$;

create or replace function public.create_ledger_adjustment(
  p_customer_id uuid, p_amount_paise bigint, p_reason text, p_admin_id uuid
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_entry_id uuid;
begin
  if not exists (select 1 from public.profiles where id = p_admin_id and role = 'ADMIN' and is_active) then raise exception 'Active administrator required'; end if;
  if not exists (select 1 from public.profiles where id = p_customer_id and role = 'CUSTOMER') then raise exception 'Customer not found'; end if;
  if p_amount_paise = 0 then raise exception 'Adjustment amount cannot be zero'; end if;
  if nullif(btrim(p_reason), '') is null then raise exception 'An adjustment reason is required'; end if;
  insert into public.ledger_entries (customer_id, entry_type, amount_paise, description)
  values (p_customer_id, 'ADJUSTMENT', p_amount_paise, 'Adjustment: ' || btrim(p_reason)) returning id into v_entry_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, after_data)
  values (p_admin_id, 'LEDGER_ADJUSTMENT_CREATED', 'ledger_entries', v_entry_id, jsonb_build_object('customer_id', p_customer_id, 'amount_paise', p_amount_paise, 'reason', btrim(p_reason)));
  return v_entry_id;
end $$;

revoke all on function public.record_manual_payment(uuid, bigint, text, text, text, timestamptz, uuid) from public, anon, authenticated;
revoke all on function public.create_ledger_adjustment(uuid, bigint, text, uuid) from public, anon, authenticated;
grant execute on function public.record_manual_payment(uuid, bigint, text, text, text, timestamptz, uuid) to service_role;
grant execute on function public.create_ledger_adjustment(uuid, bigint, text, uuid) to service_role;

create or replace function public.queue_admin_payment_reminder(p_customer_id uuid, p_channels text[], p_admin_id uuid, p_payment_url text default null) returns uuid language plpgsql security definer set search_path = public as $$
declare v_profile public.profiles%rowtype; v_balance bigint; v_notification_id uuid; v_key text := 'admin-payment-reminder:' || gen_random_uuid()::text;
begin
  if not exists (select 1 from public.profiles where id = p_admin_id and role = 'ADMIN' and is_active) then raise exception 'Active administrator required'; end if;
  select * into v_profile from public.profiles where id = p_customer_id and role = 'CUSTOMER' and is_active; if not found then raise exception 'Active customer required'; end if;
  select coalesce(sum(amount_paise), 0) into v_balance from public.ledger_entries where customer_id = p_customer_id; if v_balance <= 0 then raise exception 'Customer has no outstanding balance'; end if;
  insert into public.notifications (customer_id, kind, type, title, body, template_identifier, payload, event_key) values (p_customer_id, 'PAYMENT_REMINDER', 'PAYMENT_REMINDER', 'Payment reminder', 'Your account has an outstanding balance.', 'payment_reminder', jsonb_build_object('customer_name', v_profile.full_name, 'outstanding_amount_paise', v_balance, 'outstanding_amount', '₹' || to_char(v_balance / 100.0, 'FM999999999990.00'), 'due_date', null, 'payment_url', p_payment_url), v_key) returning id into v_notification_id;
  if 'EMAIL' = any(p_channels) and coalesce((v_profile.notification_preferences ->> 'email')::boolean, true) and v_profile.email is not null then insert into public.notification_deliveries (notification_id, channel, recipient) values (v_notification_id, 'EMAIL', v_profile.email); end if;
  if 'WHATSAPP' = any(p_channels) and coalesce((v_profile.notification_preferences ->> 'whatsapp')::boolean, true) and v_profile.phone_e164 is not null then insert into public.notification_deliveries (notification_id, channel, recipient) values (v_notification_id, 'WHATSAPP', v_profile.phone_e164); end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, after_data) values (p_admin_id, 'PAYMENT_REMINDER_QUEUED', 'notifications', v_notification_id, jsonb_build_object('customer_id', p_customer_id, 'channels', p_channels, 'outstanding_paise', v_balance));
  return v_notification_id;
end $$;
revoke all on function public.queue_admin_payment_reminder(uuid, text[], uuid, text) from public, anon, authenticated;
grant execute on function public.queue_admin_payment_reminder(uuid, text[], uuid, text) to service_role;
