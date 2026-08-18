-- Additive catalogue/menu capabilities. Existing order-item snapshots remain immutable.
alter table public.catalog_items
  add column image_url text check (image_url is null or image_url ~ '^https?://'),
  add column is_vegetarian boolean not null default true;

alter table public.daily_menu_items
  add column available_quantity integer check (available_quantity is null or available_quantity >= 0),
  add column is_sold_out boolean not null default false;

create index daily_menu_items_available_idx on public.daily_menu_items (daily_menu_id, is_sold_out, is_available, sort_order);

-- A menu item is mutable operational inventory; order_items hold historical name/price snapshots.
comment on column public.daily_menu_items.price_paise is 'Price snapshot for this specific menu date.';
comment on column public.order_items.unit_price_paise is 'Immutable price at order placement; never update after insert.';
