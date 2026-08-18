-- Durable, idempotent notification jobs. Delivery failures never affect business-state transactions.
alter type public.delivery_status add value if not exists 'SENDING';
alter table public.notifications add column type text not null default 'SYSTEM';
alter table public.notifications add column payment_id uuid references public.payments(id) on delete restrict;
alter table public.notifications add column template_identifier text not null default 'system';
alter table public.notifications add column payload jsonb not null default '{}'::jsonb;
alter table public.notifications add column event_key text;
create unique index notifications_event_key_unique on public.notifications (event_key) where event_key is not null;
alter table public.notification_deliveries add column failed_at timestamptz;
alter table public.notification_deliveries add column failure_reason text;

create or replace function public.queue_order_notification(p_order_id uuid, p_customer_id uuid, p_kind text, p_title text, p_body text) returns void language plpgsql security definer set search_path = public as $$
declare v_notification_id uuid; v_profile public.profiles; v_order public.orders; v_event_key text;
begin
  select * into v_order from public.orders where id = p_order_id; v_event_key := 'order:' || p_order_id::text || ':' || p_kind;
  insert into public.notifications (customer_id, order_id, kind, type, title, body, template_identifier, payload, event_key)
  values (p_customer_id, p_order_id, p_kind, p_kind, p_title, p_body, lower(p_kind), jsonb_build_object('order_number', v_order.order_number, 'order_total_paise', v_order.total_paise), v_event_key)
  on conflict (event_key) where event_key is not null do update set title = excluded.title, body = excluded.body, payload = excluded.payload
  returning id into v_notification_id;
  select * into v_profile from public.profiles where id = p_customer_id;
  if coalesce((v_profile.notification_preferences->>'email')::boolean, true) and v_profile.email is not null then insert into public.notification_deliveries (notification_id, channel, recipient) values (v_notification_id, 'EMAIL', v_profile.email) on conflict (notification_id, channel) do nothing; end if;
  if coalesce((v_profile.notification_preferences->>'whatsapp')::boolean, true) and v_profile.phone_e164 is not null then insert into public.notification_deliveries (notification_id, channel, recipient) values (v_notification_id, 'WHATSAPP', v_profile.phone_e164) on conflict (notification_id, channel) do nothing; end if;
end $$;

create function public.claim_notification_delivery(p_delivery_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_delivery public.notification_deliveries; v_notification public.notifications;
begin
  select * into v_delivery from public.notification_deliveries where id = p_delivery_id for update;
  if not found or v_delivery.status = 'SENT' then return null; end if;
  update public.notification_deliveries set status = 'SENDING', attempts = attempts + 1, failed_at = null, failure_reason = null where id = p_delivery_id returning * into v_delivery;
  select * into v_notification from public.notifications where id = v_delivery.notification_id;
  return jsonb_build_object('delivery', to_jsonb(v_delivery), 'notification', to_jsonb(v_notification));
end $$;
revoke all on function public.claim_notification_delivery(uuid) from public, anon, authenticated;
grant execute on function public.claim_notification_delivery(uuid) to service_role;

create function public.notify_order_placed() returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.queue_order_notification(new.id, new.customer_id, 'ORDER_PLACED', 'Order placed', 'Your order #' || new.order_number || ' has been placed.'); return new; end $$;
create trigger orders_notification_placed after insert on public.orders for each row execute function public.notify_order_placed();

create function public.notify_payment_received() returns trigger language plpgsql security definer set search_path = public as $$
declare v_notification_id uuid; v_profile public.profiles; v_event_key text;
begin
  if new.status <> 'PAID' or old.status = 'PAID' then return new; end if;
  v_event_key := 'payment:' || new.id::text || ':PAYMENT_RECEIVED';
  insert into public.notifications (customer_id, payment_id, kind, type, title, body, template_identifier, payload, event_key)
  values (new.customer_id, new.id, 'PAYMENT_RECEIVED', 'PAYMENT_RECEIVED', 'Payment received', 'We received your payment.', 'payment_received', jsonb_build_object('amount_paise', new.amount_paise), v_event_key)
  on conflict (event_key) where event_key is not null do nothing returning id into v_notification_id;
  if v_notification_id is null then return new; end if; select * into v_profile from public.profiles where id = new.customer_id;
  if coalesce((v_profile.notification_preferences->>'email')::boolean, true) then insert into public.notification_deliveries (notification_id, channel, recipient) values (v_notification_id, 'EMAIL', v_profile.email); end if;
  if coalesce((v_profile.notification_preferences->>'whatsapp')::boolean, true) and v_profile.phone_e164 is not null then insert into public.notification_deliveries (notification_id, channel, recipient) values (v_notification_id, 'WHATSAPP', v_profile.phone_e164); end if;
  return new;
end $$;
create trigger payments_notification_received after update of status on public.payments for each row execute function public.notify_payment_received();

create function public.queue_payment_reminder(p_customer_id uuid, p_due_date date, p_payment_url text default null) returns uuid language plpgsql security definer set search_path = public as $$
declare v_profile public.profiles; v_amount bigint; v_notification_id uuid; v_event_key text;
begin
  select * into v_profile from public.profiles where id = p_customer_id; select coalesce(sum(amount_paise), 0) into v_amount from public.ledger_entries where customer_id = p_customer_id;
  if v_amount <= 0 then return null; end if; v_event_key := 'payment-reminder:' || p_customer_id::text || ':' || p_due_date::text;
  insert into public.notifications (customer_id, kind, type, title, body, template_identifier, payload, event_key)
  values (p_customer_id, 'PAYMENT_REMINDER', 'PAYMENT_REMINDER', 'Payment reminder', 'Your account has an outstanding balance.', 'payment_reminder', jsonb_build_object('customer_name', v_profile.full_name, 'outstanding_amount', '₹' || (v_amount / 100)::text || '.' || lpad((v_amount % 100)::text, 2, '0'), 'due_date', p_due_date::text, 'payment_url', p_payment_url), v_event_key)
  on conflict (event_key) where event_key is not null do update set payload = excluded.payload returning id into v_notification_id;
  if coalesce((v_profile.notification_preferences->>'email')::boolean, true) then insert into public.notification_deliveries (notification_id, channel, recipient) values (v_notification_id, 'EMAIL', v_profile.email) on conflict (notification_id, channel) do nothing; end if;
  if coalesce((v_profile.notification_preferences->>'whatsapp')::boolean, true) and v_profile.phone_e164 is not null then insert into public.notification_deliveries (notification_id, channel, recipient) values (v_notification_id, 'WHATSAPP', v_profile.phone_e164) on conflict (notification_id, channel) do nothing; end if;
  return v_notification_id;
end $$;
revoke all on function public.queue_payment_reminder(uuid, date, text) from public, anon, authenticated;
grant execute on function public.queue_payment_reminder(uuid, date, text) to service_role;
