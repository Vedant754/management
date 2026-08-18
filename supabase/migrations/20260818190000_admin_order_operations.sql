-- Admin order workflows are serialized per order. Repeated clicks return the same state without duplicate side effects.
create unique index notifications_order_kind_unique on public.notifications (order_id, kind) where order_id is not null;
create unique index notification_deliveries_channel_unique on public.notification_deliveries (notification_id, channel);
create index orders_admin_queue_idx on public.orders (status, created_at asc);

create or replace function public.record_order_status() returns trigger language plpgsql security definer set search_path = public as $$
declare v_actor uuid;
begin
  v_actor := coalesce(nullif(current_setting('app.actor_id', true), '')::uuid, auth.uid());
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, to_status, changed_by) values (new.id, new.status, v_actor);
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by, reason) values (new.id, old.status, new.status, v_actor, coalesce(new.rejection_reason, nullif(current_setting('app.status_reason', true), '')));
  end if;
  return new;
end $$;

create function public.queue_order_notification(p_order_id uuid, p_customer_id uuid, p_kind text, p_title text, p_body text) returns void language plpgsql security definer set search_path = public as $$
declare v_notification_id uuid; v_profile public.profiles;
begin
  insert into public.notifications (customer_id, order_id, kind, title, body)
  values (p_customer_id, p_order_id, p_kind, p_title, p_body)
  on conflict (order_id, kind) where order_id is not null do update set title = excluded.title, body = excluded.body
  returning id into v_notification_id;
  select * into v_profile from public.profiles where id = p_customer_id;
  if coalesce((v_profile.notification_preferences->>'email')::boolean, true) and v_profile.email is not null then
    insert into public.notification_deliveries (notification_id, channel, recipient) values (v_notification_id, 'EMAIL', v_profile.email) on conflict (notification_id, channel) do nothing;
  end if;
  if coalesce((v_profile.notification_preferences->>'whatsapp')::boolean, true) and v_profile.phone_e164 is not null then
    insert into public.notification_deliveries (notification_id, channel, recipient) values (v_notification_id, 'WHATSAPP', v_profile.phone_e164) on conflict (notification_id, channel) do nothing;
  end if;
end $$;

create function public.admin_transition_order(p_order_id uuid, p_admin_id uuid, p_action text, p_reason text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_order public.orders; v_before jsonb; v_target public.order_status; v_notification_kind text; v_notification_title text; v_notification_body text;
begin
  if not exists (select 1 from public.profiles where id = p_admin_id and role = 'ADMIN' and is_active) then raise exception 'Active administrator required'; end if;
  if p_action not in ('ACCEPT', 'REJECT', 'READY', 'COMPLETE') then raise exception 'Unknown order action'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  v_target := case p_action when 'ACCEPT' then 'ACCEPTED'::public.order_status when 'REJECT' then 'REJECTED'::public.order_status when 'READY' then 'READY'::public.order_status else 'COMPLETED'::public.order_status end;
  -- Idempotent success for a retry after the first call committed.
  if v_order.status = v_target then return jsonb_build_object('order_id', v_order.id, 'status', v_order.status, 'idempotent', true); end if;
  if (p_action = 'ACCEPT' and v_order.status <> 'PENDING') or (p_action = 'REJECT' and v_order.status <> 'PENDING') or (p_action = 'READY' and v_order.status <> 'ACCEPTED') or (p_action = 'COMPLETE' and v_order.status <> 'READY') then raise exception 'Illegal transition from % using %', v_order.status, p_action; end if;
  if p_action = 'REJECT' and nullif(btrim(p_reason), '') is null then raise exception 'A rejection reason is required'; end if;
  v_before := to_jsonb(v_order); perform set_config('app.actor_id', p_admin_id::text, true); perform set_config('app.status_reason', coalesce(nullif(btrim(p_reason), ''), ''), true);
  if p_action = 'ACCEPT' then update public.orders set status = 'ACCEPTED', accepted_by = p_admin_id, accepted_at = now() where id = v_order.id;
  elsif p_action = 'REJECT' then update public.orders set status = 'REJECTED', rejection_reason = btrim(p_reason) where id = v_order.id;
  elsif p_action = 'READY' then
    update public.orders set status = 'READY', ready_at = now() where id = v_order.id;
    if v_order.payment_mode <> 'PAY_NOW' and not exists (select 1 from public.ledger_entries where order_id = v_order.id and entry_type in ('DEBIT', 'CHARGE')) then
      insert into public.ledger_entries (customer_id, order_id, entry_type, amount_paise, description) values (v_order.customer_id, v_order.id, 'DEBIT', v_order.total_paise, 'Pay-later order balance');
    end if;
  else update public.orders set status = 'COMPLETED', completed_at = now() where id = v_order.id; end if;
  select * into v_order from public.orders where id = p_order_id;
  if p_action = 'ACCEPT' then
    perform public.queue_order_notification(v_order.id, v_order.customer_id, 'ORDER_ACCEPTED', 'Order accepted', 'Your order has been accepted.');
    if v_order.payment_mode = 'PAY_NOW' then perform public.queue_order_notification(v_order.id, v_order.customer_id, 'PAYMENT_REQUIRED', 'Payment requested', 'Your order has been accepted. Payment is now due.'); end if;
  elsif p_action = 'REJECT' then perform public.queue_order_notification(v_order.id, v_order.customer_id, 'ORDER_REJECTED', 'Order update', 'Your order could not be accepted: ' || btrim(p_reason));
  elsif p_action = 'READY' then perform public.queue_order_notification(v_order.id, v_order.customer_id, 'ORDER_READY', 'Your order is ready', 'Your order is ready for collection or delivery.');
  else perform public.queue_order_notification(v_order.id, v_order.customer_id, 'ORDER_COMPLETED', 'Order completed', 'Your order has been completed. Thank you!'); end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, before_data, after_data) values (p_admin_id, 'ORDER_' || p_action, 'orders', v_order.id, v_before, to_jsonb(v_order));
  return jsonb_build_object('order_id', v_order.id, 'status', v_order.status, 'idempotent', false);
end $$;
revoke all on function public.queue_order_notification(uuid, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.admin_transition_order(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_transition_order(uuid, uuid, text, text) to service_role;
