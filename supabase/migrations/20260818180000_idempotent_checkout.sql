-- Server-side checkout with inventory locking and idempotency.
alter table public.orders add column idempotency_key uuid;
create unique index orders_customer_idempotency_idx on public.orders (customer_id, idempotency_key) where idempotency_key is not null;

create function public.create_order_from_cart(
  p_customer_id uuid, p_idempotency_key uuid, p_items jsonb, p_payment_mode public.payment_mode, p_customer_notes text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_order_id uuid; v_menu public.daily_menus; v_item record; v_requested integer;
  v_subtotal bigint := 0; v_allow_pay_later boolean; v_seen_ids uuid[] := '{}'; v_business_date date;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_customer_id::text || p_idempotency_key::text, 0));
  select id into v_order_id from public.orders where customer_id = p_customer_id and idempotency_key = p_idempotency_key;
  if v_order_id is not null then return v_order_id; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Cart must contain at least one item'; end if;
  if not exists (select 1 from public.profiles where id = p_customer_id and role = 'CUSTOMER' and is_active) then raise exception 'Active customer profile is required'; end if;
  v_business_date := (now() at time zone 'Asia/Kolkata')::date;
  select * into v_menu from public.daily_menus where business_date = v_business_date and is_published for update;
  if not found then raise exception 'Today''s menu is not published'; end if;
  if v_menu.ordering_closes_at is not null and v_menu.ordering_closes_at <= now() then raise exception 'Ordering for today is closed'; end if;
  select coalesce((value #>> '{}')::boolean, true) into v_allow_pay_later from public.business_settings where key = 'allow_pay_later';
  if p_payment_mode <> 'PAY_NOW' and not coalesce(v_allow_pay_later, true) then raise exception 'Pay later is unavailable'; end if;
  for v_item in select (value->>'menuItemId')::uuid as menu_item_id, (value->>'quantity')::integer as quantity from jsonb_array_elements(p_items) loop
    if v_item.menu_item_id is null or v_item.quantity is null or v_item.quantity < 1 or v_item.quantity > 50 then raise exception 'Invalid cart quantity'; end if;
    if v_item.menu_item_id = any(v_seen_ids) then raise exception 'Duplicate menu item in cart'; end if;
    v_seen_ids := array_append(v_seen_ids, v_item.menu_item_id);
    select dmi.*, ci.name as product_name, ci.is_active as catalog_is_active into v_item from public.daily_menu_items dmi join public.catalog_items ci on ci.id = dmi.catalog_item_id where dmi.id = v_item.menu_item_id and dmi.daily_menu_id = v_menu.id for update of dmi;
    if not found or not v_item.is_available or v_item.is_sold_out or not v_item.catalog_is_active then raise exception 'A cart item is unavailable'; end if;
    v_requested := (select (value->>'quantity')::integer from jsonb_array_elements(p_items) where (value->>'menuItemId')::uuid = v_item.id);
    if v_item.available_quantity is not null and v_requested > v_item.available_quantity then raise exception 'Requested quantity exceeds remaining availability'; end if;
    v_subtotal := v_subtotal + v_item.price_paise * v_requested;
  end loop;
  insert into public.orders (customer_id, daily_menu_id, business_date, status, payment_mode, payment_status, subtotal_paise, total_paise, customer_notes, idempotency_key)
  values (p_customer_id, v_menu.id, v_business_date, 'PENDING', p_payment_mode, case when p_payment_mode = 'PAY_NOW' then 'PENDING' else 'UNPAID' end, v_subtotal, v_subtotal, nullif(p_customer_notes, ''), p_idempotency_key) returning id into v_order_id;
  for v_item in select (value->>'menuItemId')::uuid as menu_item_id, (value->>'quantity')::integer as quantity from jsonb_array_elements(p_items) loop
    v_requested := v_item.quantity;
    select dmi.*, ci.name as product_name into v_item from public.daily_menu_items dmi join public.catalog_items ci on ci.id = dmi.catalog_item_id where dmi.id = v_item.menu_item_id for update of dmi;
    insert into public.order_items (order_id, product_id, product_name, quantity, unit_price_paise, line_total_paise) values (v_order_id, v_item.catalog_item_id, v_item.product_name, v_requested, v_item.price_paise, v_item.price_paise * v_requested);
    if v_item.available_quantity is not null then update public.daily_menu_items set available_quantity = available_quantity - v_requested, is_sold_out = (available_quantity - v_requested = 0) where id = v_item.id; end if;
  end loop;
  -- Pay-later balance is debited exactly once when the kitchen marks an order READY.
  return v_order_id;
end $$;
revoke all on function public.create_order_from_cart(uuid, uuid, jsonb, public.payment_mode, text) from public, anon, authenticated;
grant execute on function public.create_order_from_cart(uuid, uuid, jsonb, public.payment_mode, text) to service_role;
