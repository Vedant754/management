-- Development-only seed data. Run only with `supabase db reset` against a local project.
-- No passwords are created or stored here. Seed auth users are relational placeholders.
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('10000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'aisha@example.test', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('10000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'rohan@example.test', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('10000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'meera@example.test', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('10000000-0000-0000-0000-000000000010', 'authenticated', 'authenticated', 'kitchen@example.test', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name, email, phone_e164, role) values
  ('10000000-0000-0000-0000-000000000001', 'Aisha Sharma', 'aisha@example.test', '+919810000001', 'CUSTOMER'),
  ('10000000-0000-0000-0000-000000000002', 'Rohan Patel', 'rohan@example.test', '+919810000002', 'CUSTOMER'),
  ('10000000-0000-0000-0000-000000000003', 'Meera Iyer', 'meera@example.test', '+919810000003', 'CUSTOMER'),
  ('10000000-0000-0000-0000-000000000010', 'Kitchen Admin', 'kitchen@example.test', '+919810000010', 'ADMIN')
on conflict (id) do nothing;

insert into public.catalog_items (id, name, description, category, price_paise) values
  ('20000000-0000-0000-0000-000000000001', 'Dal Tadka', 'Yellow lentils tempered with cumin and garlic.', 'Main', 14000),
  ('20000000-0000-0000-0000-000000000002', 'Jeera Rice', 'Fragrant basmati rice with cumin.', 'Rice', 9000),
  ('20000000-0000-0000-0000-000000000003', 'Phulka Roti', 'Fresh whole-wheat roti.', 'Breads', 1500),
  ('20000000-0000-0000-0000-000000000004', 'Gulab Jamun', 'Two warm milk-solid dumplings.', 'Dessert', 6000)
on conflict (id) do nothing;

insert into public.daily_menus (id, business_date, ordering_opens_at, ordering_closes_at, is_published, created_by)
values ('30000000-0000-0000-0000-000000000001', (now() at time zone 'Asia/Kolkata')::date, now() - interval '2 hours', now() + interval '4 hours', true, '10000000-0000-0000-0000-000000000010')
on conflict (business_date) do nothing;

insert into public.daily_menu_items (daily_menu_id, catalog_item_id, price_paise, sort_order) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 14000, 1),
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 9000, 2),
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', 1500, 3),
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000004', 6000, 4)
on conflict (daily_menu_id, catalog_item_id) do nothing;

insert into public.orders (id, order_number, customer_id, daily_menu_id, business_date, status, payment_mode, payment_status, subtotal_paise, total_paise, accepted_by, accepted_at, ready_at) values
  ('40000000-0000-0000-0000-000000000001', 'GKK-DEMO-001', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', (now() at time zone 'Asia/Kolkata')::date, 'PENDING', 'PAY_NOW', 'PENDING', 17000, 17000, null, null, null),
  ('40000000-0000-0000-0000-000000000002', 'GKK-DEMO-002', '10000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', (now() at time zone 'Asia/Kolkata')::date, 'ACCEPTED', 'PAY_LATER_WEEKLY', 'UNPAID', 15500, 15500, '10000000-0000-0000-0000-000000000010', now() - interval '25 minutes', null),
  ('40000000-0000-0000-0000-000000000003', 'GKK-DEMO-003', '10000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', (now() at time zone 'Asia/Kolkata')::date, 'READY', 'PAY_LATER_MONTHLY', 'PARTIALLY_PAID', 29000, 29000, '10000000-0000-0000-0000-000000000010', now() - interval '50 minutes', now() - interval '5 minutes')
on conflict (id) do nothing;

insert into public.order_items (order_id, product_id, product_name, quantity, unit_price_paise, line_total_paise) values
  ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Dal Tadka', 1, 14000, 14000),
  ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', 'Phulka Roti', 2, 1500, 3000),
  ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Dal Tadka', 1, 14000, 14000),
  ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003', 'Phulka Roti', 1, 1500, 1500),
  ('40000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', 'Dal Tadka', 1, 14000, 14000),
  ('40000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'Jeera Rice', 1, 9000, 9000),
  ('40000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000004', 'Gulab Jamun', 1, 6000, 6000);

insert into public.payments (id, customer_id, amount_paise, status, provider, provider_payment_id, method, recorded_by, paid_at) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', 10000, 'PAID', 'manual', 'DEV-RECEIPT-001', 'CASH', '10000000-0000-0000-0000-000000000010', now() - interval '10 minutes')
on conflict (id) do nothing;
insert into public.payment_allocations (payment_id, order_id, amount_paise) values ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000003', 10000) on conflict do nothing;
insert into public.ledger_entries (customer_id, order_id, entry_type, amount_paise, description) values
  ('10000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', 'CHARGE', 15500, 'Weekly credit order GKK-DEMO-002'),
  ('10000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000003', 'CHARGE', 29000, 'Monthly credit order GKK-DEMO-003'),
  ('10000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000003', 'PAYMENT', -10000, 'Manual payment DEV-RECEIPT-001');
