-- Razorpay payment intent metadata and idempotent settlement.
alter table public.payments add column provider_order_id text;
alter table public.payments add column payment_context jsonb not null default '{}'::jsonb;
alter table public.payments drop constraint if exists payments_provider_provider_payment_id_key;
create unique index payments_provider_payment_id_unique on public.payments (provider, provider_payment_id) where provider_payment_id is not null;
create unique index payments_provider_order_id_unique on public.payments (provider, provider_order_id) where provider_order_id is not null;

create function public.apply_razorpay_payment(p_payment_id uuid, p_provider_payment_id text, p_success boolean, p_event_id text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_payment public.payments; v_context jsonb; v_order_id uuid; v_remaining bigint; v_allocation bigint; v_customer uuid; v_order record;
begin
  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found then raise exception 'Payment intent not found'; end if;
  if v_payment.status = 'PAID' then return jsonb_build_object('payment_id', v_payment.id, 'idempotent', true); end if;
  if not p_success then
    update public.payments set status = 'FAILED', provider_payment_id = coalesce(p_provider_payment_id, provider_payment_id) where id = v_payment.id;
    if (v_payment.payment_context->>'scope') = 'ORDER' then update public.orders set payment_status = 'FAILED' where id = (v_payment.payment_context->>'order_id')::uuid and payment_status <> 'PAID'; end if;
    return jsonb_build_object('payment_id', v_payment.id, 'failed', true);
  end if;
  if exists (select 1 from public.payments where provider = 'razorpay' and provider_payment_id = p_provider_payment_id and id <> v_payment.id) then return jsonb_build_object('payment_id', v_payment.id, 'idempotent', true); end if;
  update public.payments set status = 'PAID', provider_payment_id = p_provider_payment_id, paid_at = now() where id = v_payment.id;
  v_context := v_payment.payment_context; v_remaining := v_payment.amount_paise; v_customer := v_payment.customer_id;
  if (v_context->>'scope') = 'ORDER' then
    v_order_id := (v_context->>'order_id')::uuid;
    insert into public.payment_allocations (payment_id, order_id, amount_paise) values (v_payment.id, v_order_id, v_remaining) on conflict (payment_id, order_id) do nothing;
    update public.orders set payment_status = 'PAID' where id = v_order_id;
  else
    for v_order in select o.id, greatest(0, coalesce((select sum(l.amount_paise) from public.ledger_entries l where l.order_id = o.id), 0)) as outstanding from public.orders o where o.customer_id = v_customer and coalesce((select sum(l.amount_paise) from public.ledger_entries l where l.order_id = o.id), 0) > 0 order by o.business_date, o.created_at for update of o loop
      exit when v_remaining = 0; v_allocation := least(v_remaining, v_order.outstanding);
      insert into public.payment_allocations (payment_id, order_id, amount_paise) values (v_payment.id, v_order.id, v_allocation) on conflict (payment_id, order_id) do nothing;
      insert into public.ledger_entries (customer_id, order_id, payment_id, entry_type, amount_paise, description) values (v_customer, v_order.id, v_payment.id, 'CREDIT', -v_allocation, 'Razorpay balance payment');
      update public.orders set payment_status = case when v_allocation = v_order.outstanding then 'PAID' else 'PARTIALLY_PAID' end where id = v_order.id;
      v_remaining := v_remaining - v_allocation;
    end loop;
    if v_remaining <> 0 then raise exception 'Payment exceeds outstanding balance'; end if;
  end if;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, after_data) values (null, 'RAZORPAY_PAYMENT_APPLIED', 'payments', v_payment.id, jsonb_build_object('provider_payment_id', p_provider_payment_id, 'event_id', p_event_id));
  return jsonb_build_object('payment_id', v_payment.id, 'idempotent', false);
end $$;

create function public.process_razorpay_webhook(p_event_id text, p_payload jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_payment public.payments; v_order_id text; v_payment_id text; v_success boolean; v_amount bigint; v_result jsonb;
begin
  insert into public.payment_webhook_events (provider, provider_event_id, payload, signature_valid) values ('razorpay', p_event_id, p_payload, true) on conflict (provider, provider_event_id) do nothing;
  if not found then return jsonb_build_object('idempotent', true); end if;
  v_order_id := p_payload #>> '{payload,payment,entity,order_id}'; v_payment_id := p_payload #>> '{payload,payment,entity,id}';
  if v_order_id is null then update public.payment_webhook_events set processing_error = 'Missing Razorpay order ID', processed_at = now() where provider = 'razorpay' and provider_event_id = p_event_id; return jsonb_build_object('ignored', true); end if;
  select * into v_payment from public.payments where provider = 'razorpay' and provider_order_id = v_order_id for update;
  if not found then update public.payment_webhook_events set processing_error = 'Unknown payment intent', processed_at = now() where provider = 'razorpay' and provider_event_id = p_event_id; return jsonb_build_object('ignored', true); end if;
  v_success := p_payload->>'event' in ('payment.captured', 'payment.authorized'); v_amount := nullif(p_payload #>> '{payload,payment,entity,amount}', '')::bigint;
  if v_success and v_amount is distinct from v_payment.amount_paise then update public.payment_webhook_events set processing_error = 'Gateway amount does not match payment intent', processed_at = now() where provider = 'razorpay' and provider_event_id = p_event_id; raise exception 'Gateway amount does not match payment intent'; end if;
  v_result := public.apply_razorpay_payment(v_payment.id, v_payment_id, v_success, p_event_id);
  update public.payment_webhook_events set processed_at = now() where provider = 'razorpay' and provider_event_id = p_event_id;
  return v_result;
end $$;
revoke all on function public.apply_razorpay_payment(uuid, text, boolean, text) from public, anon, authenticated;
revoke all on function public.process_razorpay_webhook(text, jsonb) from public, anon, authenticated;
grant execute on function public.apply_razorpay_payment(uuid, text, boolean, text) to service_role;
grant execute on function public.process_razorpay_webhook(text, jsonb) to service_role;
