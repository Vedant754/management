-- Supports dashboard date-range aggregates and operational widgets.
create index orders_business_date_created_idx on public.orders (business_date desc, created_at desc);
create index payments_paid_status_idx on public.payments (paid_at desc) where status = 'PAID';
create index ledger_entries_created_customer_idx on public.ledger_entries (created_at desc, customer_id);
