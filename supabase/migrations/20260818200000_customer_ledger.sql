-- Append-only customer ledger: positive debits increase receivable; credits/refunds reduce it.
alter type public.ledger_entry_type add value if not exists 'DEBIT';
alter type public.ledger_entry_type add value if not exists 'CREDIT';

alter table public.ledger_entries add column reversal_of uuid references public.ledger_entries(id) on delete restrict;
alter table public.ledger_entries drop constraint if exists ledger_entries_amount_paise_check;
alter table public.ledger_entries add constraint ledger_entries_signed_amount_check check (
  (entry_type in ('DEBIT', 'CHARGE') and amount_paise > 0)
  or (entry_type in ('CREDIT', 'PAYMENT', 'REFUND') and amount_paise < 0)
  or (entry_type = 'ADJUSTMENT' and amount_paise <> 0)
);
create unique index ledger_entries_reversal_once_idx on public.ledger_entries (reversal_of) where reversal_of is not null;
create index ledger_entries_customer_order_idx on public.ledger_entries (customer_id, order_id, created_at desc);

create function public.prevent_ledger_mutation() returns trigger language plpgsql set search_path = public as $$
begin raise exception 'Ledger entries are append-only; create a compensating entry instead'; end $$;
create trigger ledger_entries_no_update before update or delete on public.ledger_entries for each row execute function public.prevent_ledger_mutation();

create function public.reverse_order_ledger_debits(p_order_id uuid, p_admin_id uuid, p_reason text) returns integer language plpgsql security definer set search_path = public as $$
declare v_entry public.ledger_entries; v_count integer := 0;
begin
  if not exists (select 1 from public.profiles where id = p_admin_id and role = 'ADMIN' and is_active) then raise exception 'Active administrator required'; end if;
  if nullif(btrim(p_reason), '') is null then raise exception 'A reversal reason is required'; end if;
  for v_entry in select e.* from public.ledger_entries e where e.order_id = p_order_id and e.entry_type in ('DEBIT', 'CHARGE') and not exists (select 1 from public.ledger_entries reversal where reversal.reversal_of = e.id) for update loop
    insert into public.ledger_entries (customer_id, order_id, entry_type, amount_paise, description, reversal_of) values (v_entry.customer_id, p_order_id, 'CREDIT', -v_entry.amount_paise, 'Reversal: ' || btrim(p_reason), v_entry.id);
    v_count := v_count + 1;
  end loop;
  if v_count > 0 then insert into public.audit_logs (actor_id, action, entity_type, entity_id, after_data) values (p_admin_id, 'LEDGER_REVERSAL', 'orders', p_order_id, jsonb_build_object('reversed_entries', v_count, 'reason', btrim(p_reason))); end if;
  return v_count;
end $$;
revoke all on function public.reverse_order_ledger_debits(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.reverse_order_ledger_debits(uuid, uuid, text) to service_role;
