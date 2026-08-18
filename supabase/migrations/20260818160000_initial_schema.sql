-- Food Order Management System: production schema foundation.
-- PostgreSQL/Supabase. Monetary values are BIGINT paise. Business dates use Asia/Kolkata.
create extension if not exists pgcrypto;

create type public.app_role as enum ('CUSTOMER', 'ADMIN');
create type public.order_status as enum ('PENDING', 'ACCEPTED', 'READY', 'COMPLETED', 'REJECTED', 'CANCELLED');
create type public.payment_status as enum ('UNPAID', 'PENDING', 'PAID', 'PARTIALLY_PAID', 'FAILED', 'REFUNDED');
create type public.payment_mode as enum ('PAY_NOW', 'PAY_LATER_WEEKLY', 'PAY_LATER_MONTHLY');
create type public.ledger_entry_type as enum ('CHARGE', 'PAYMENT', 'REFUND', 'ADJUSTMENT');
create type public.notification_channel as enum ('EMAIL', 'WHATSAPP');
create type public.delivery_status as enum ('PENDING', 'SENT', 'FAILED', 'SKIPPED');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  full_name text not null check (char_length(full_name) between 1 and 120),
  email text not null check (email = lower(email)),
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\\+[1-9][0-9]{7,14}$'),
  role public.app_role not null default 'CUSTOMER',
  is_active boolean not null default true,
  notification_preferences jsonb not null default '{"email":true,"whatsapp":true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_email_unique on public.profiles (lower(email));
create unique index profiles_phone_unique on public.profiles (phone_e164) where phone_e164 is not null;

create table public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 160),
  description text,
  category text,
  price_paise bigint not null check (price_paise >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.daily_menus (
  id uuid primary key default gen_random_uuid(),
  business_date date not null unique,
  ordering_opens_at timestamptz,
  ordering_closes_at timestamptz,
  is_published boolean not null default false,
  created_by uuid references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ordering_closes_at is null or ordering_opens_at is null or ordering_closes_at > ordering_opens_at)
);

create table public.daily_menu_items (
  id uuid primary key default gen_random_uuid(),
  daily_menu_id uuid not null references public.daily_menus(id) on delete restrict,
  catalog_item_id uuid not null references public.catalog_items(id) on delete restrict,
  price_paise bigint not null check (price_paise >= 0),
  is_available boolean not null default true,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  unique (daily_menu_id, catalog_item_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  daily_menu_id uuid references public.daily_menus(id) on delete restrict,
  business_date date not null,
  status public.order_status not null default 'PENDING',
  payment_mode public.payment_mode not null,
  payment_status public.payment_status not null default 'UNPAID',
  subtotal_paise bigint not null check (subtotal_paise >= 0),
  total_paise bigint not null check (total_paise >= 0),
  customer_notes text check (char_length(customer_notes) <= 1000),
  rejection_reason text check (char_length(rejection_reason) <= 1000),
  accepted_by uuid references public.profiles(id) on delete restrict,
  accepted_at timestamptz,
  ready_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total_paise >= subtotal_paise),
  check ((status <> 'REJECTED') or rejection_reason is not null),
  check ((accepted_at is null) = (accepted_by is null))
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  product_id uuid references public.catalog_items(id) on delete restrict,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price_paise bigint not null check (unit_price_paise >= 0),
  line_total_paise bigint not null check (line_total_paise >= 0),
  created_at timestamptz not null default now(),
  check (line_total_paise = quantity::bigint * unit_price_paise)
);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  from_status public.order_status,
  to_status public.order_status not null,
  changed_by uuid references public.profiles(id) on delete restrict,
  reason text,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  amount_paise bigint not null check (amount_paise > 0),
  status public.payment_status not null default 'PENDING',
  provider text,
  provider_payment_id text,
  method text,
  recorded_by uuid references public.profiles(id) on delete restrict,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (provider, provider_payment_id)
);

create table public.payment_allocations (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete restrict,
  order_id uuid not null references public.orders(id) on delete restrict,
  amount_paise bigint not null check (amount_paise > 0),
  created_at timestamptz not null default now(),
  unique (payment_id, order_id)
);

create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  order_id uuid references public.orders(id) on delete restrict,
  payment_id uuid references public.payments(id) on delete restrict,
  entry_type public.ledger_entry_type not null,
  amount_paise bigint not null check (amount_paise <> 0),
  description text not null,
  created_at timestamptz not null default now(),
  check ((entry_type in ('CHARGE', 'ADJUSTMENT') and amount_paise > 0) or (entry_type in ('PAYMENT', 'REFUND') and amount_paise < 0))
);

create table public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_event_id text not null,
  payload jsonb not null,
  signature_valid boolean,
  processed_at timestamptz,
  processing_error text,
  created_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.profiles(id) on delete restrict,
  order_id uuid references public.orders(id) on delete restrict,
  kind text not null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create table public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete restrict,
  channel public.notification_channel not null,
  recipient text not null,
  status public.delivery_status not null default 'PENDING',
  provider_message_id text,
  attempts integer not null default 0 check (attempts >= 0),
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete restrict,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
create table public.business_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles(id) on delete restrict,
  updated_at timestamptz not null default now()
);
insert into public.business_settings (key, value) values
  ('timezone', '"Asia/Kolkata"'), ('currency', '"INR"'), ('allow_pay_later', 'true');

create index catalog_items_active_idx on public.catalog_items (is_active) where is_active;
create index daily_menus_published_date_idx on public.daily_menus (business_date desc) where is_published;
create index daily_menu_items_menu_sort_idx on public.daily_menu_items (daily_menu_id, sort_order);
create index orders_customer_created_idx on public.orders (customer_id, created_at desc);
create index orders_status_created_idx on public.orders (status, created_at desc);
create index orders_business_date_status_idx on public.orders (business_date desc, status);
create index orders_payment_status_idx on public.orders (payment_status, created_at desc);
create index order_items_order_idx on public.order_items (order_id);
create index order_status_history_order_idx on public.order_status_history (order_id, created_at desc);
create index payments_customer_created_idx on public.payments (customer_id, created_at desc);
create index payments_status_idx on public.payments (status, created_at desc);
create index payment_allocations_order_idx on public.payment_allocations (order_id);
create index ledger_entries_customer_created_idx on public.ledger_entries (customer_id, created_at desc);
create index notifications_customer_created_idx on public.notifications (customer_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);

create function public.set_updated_at() returns trigger language plpgsql set search_path = public as $$ begin new.updated_at = now(); return new; end $$;
create function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN' and is_active) $$;
create function public.set_order_number() returns trigger language plpgsql set search_path = public as $$ begin if new.order_number is null or new.order_number = '' then new.order_number := 'GKK-' || to_char(new.business_date, 'YYYYMMDD') || '-' || upper(substr(replace(new.id::text, '-', ''), 1, 6)); end if; return new; end $$;
create function public.record_order_status() returns trigger language plpgsql security definer set search_path = public as $$ begin if tg_op = 'INSERT' then insert into public.order_status_history (order_id, to_status, changed_by) values (new.id, new.status, auth.uid()); elsif new.status is distinct from old.status then insert into public.order_status_history (order_id, from_status, to_status, changed_by, reason) values (new.id, old.status, new.status, auth.uid(), new.rejection_reason); end if; return new; end $$;
create function public.provision_profile(p_user_id uuid, p_full_name text, p_email text, p_phone_e164 text default null, p_role public.app_role default 'CUSTOMER') returns public.profiles language plpgsql security definer set search_path = public as $$ declare result public.profiles; begin if not exists (select 1 from auth.users where id = p_user_id) then raise exception 'auth user does not exist'; end if; insert into public.profiles (id, full_name, email, phone_e164, role) values (p_user_id, p_full_name, lower(p_email), p_phone_e164, p_role) returning * into result; return result; end $$;

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger catalog_items_updated_at before update on public.catalog_items for each row execute function public.set_updated_at();
create trigger daily_menus_updated_at before update on public.daily_menus for each row execute function public.set_updated_at();
create trigger orders_number before insert on public.orders for each row execute function public.set_order_number();
create trigger orders_updated_at before update on public.orders for each row execute function public.set_updated_at();
create trigger orders_status_history after insert or update of status on public.orders for each row execute function public.record_order_status();
create trigger payments_updated_at before update on public.payments for each row execute function public.set_updated_at();
create trigger notification_deliveries_updated_at before update on public.notification_deliveries for each row execute function public.set_updated_at();
create trigger business_settings_updated_at before update on public.business_settings for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.catalog_items enable row level security;
alter table public.daily_menus enable row level security;
alter table public.daily_menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payments enable row level security;
alter table public.payment_allocations enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_deliveries enable row level security;
alter table public.audit_logs enable row level security;
alter table public.business_settings enable row level security;

create policy "profile self or admin read" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profile self update safe fields" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));
create policy "admins manage profiles" on public.profiles for all using (public.is_admin()) with check (public.is_admin());
create policy "active catalogue is readable" on public.catalog_items for select using (is_active or public.is_admin());
create policy "admins manage catalogue" on public.catalog_items for all using (public.is_admin()) with check (public.is_admin());
create policy "published menus are readable" on public.daily_menus for select using (is_published or public.is_admin());
create policy "admins manage menus" on public.daily_menus for all using (public.is_admin()) with check (public.is_admin());
create policy "published menu items are readable" on public.daily_menu_items for select using (public.is_admin() or exists (select 1 from public.daily_menus m where m.id = daily_menu_id and m.is_published));
create policy "admins manage menu items" on public.daily_menu_items for all using (public.is_admin()) with check (public.is_admin());
create policy "customers read own orders" on public.orders for select using (customer_id = auth.uid() or public.is_admin());
create policy "customers read own order items" on public.order_items for select using (public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()));
create policy "customers read own history" on public.order_status_history for select using (public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()));
create policy "customers read own payments" on public.payments for select using (customer_id = auth.uid() or public.is_admin());
create policy "customers read own allocations" on public.payment_allocations for select using (public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()));
create policy "customers read own ledger" on public.ledger_entries for select using (customer_id = auth.uid() or public.is_admin());
create policy "customers read own notifications" on public.notifications for select using (customer_id = auth.uid() or public.is_admin());
create policy "customers read own deliveries" on public.notification_deliveries for select using (public.is_admin() or exists (select 1 from public.notifications n where n.id = notification_id and n.customer_id = auth.uid()));
create policy "admins manage business records" on public.orders for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage order items" on public.order_items for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage order history" on public.order_status_history for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage payments" on public.payments for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage allocations" on public.payment_allocations for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage ledger" on public.ledger_entries for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage notifications" on public.notifications for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage deliveries" on public.notification_deliveries for all using (public.is_admin()) with check (public.is_admin());
create policy "admins read audit logs" on public.audit_logs for select using (public.is_admin());
create policy "admins manage settings" on public.business_settings for all using (public.is_admin()) with check (public.is_admin());

revoke all on table public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, email, phone_e164, notification_preferences) on public.profiles to authenticated;
revoke all on function public.provision_profile(uuid, text, text, text, public.app_role) from public, anon, authenticated;
grant execute on function public.provision_profile(uuid, text, text, text, public.app_role) to service_role;
