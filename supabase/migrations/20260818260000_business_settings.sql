insert into public.business_settings (key, value) values
  ('business_name', '"Ghar Ka Khana"'::jsonb), ('support_email', 'null'::jsonb), ('business_phone_e164', 'null'::jsonb),
  ('order_cutoff_time', '"10:00"'::jsonb), ('weekly_billing_day', '0'::jsonb), ('monthly_payment_reminders_enabled', 'true'::jsonb),
  ('minimum_order_paise', '0'::jsonb), ('maximum_order_paise', 'null'::jsonb), ('customer_credit_limit_paise', 'null'::jsonb), ('block_pay_later_when_overdue', 'false'::jsonb)
on conflict (key) do nothing;

create or replace function public.update_business_settings(p_values jsonb, p_admin_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_key text; v_value jsonb; v_previous jsonb; v_allowed text[] := array['business_name','support_email','business_phone_e164','timezone','currency','order_cutoff_time','allow_pay_later','weekly_billing_day','monthly_payment_reminders_enabled','weekly_payment_reminders_enabled','weekly_payment_due_weekday','minimum_order_paise','maximum_order_paise','customer_credit_limit_paise','block_pay_later_when_overdue'];
begin
  if not exists (select 1 from public.profiles where id = p_admin_id and role = 'ADMIN' and is_active) then raise exception 'Active administrator required'; end if;
  for v_key, v_value in select key, value from jsonb_each(p_values) loop
    if not (v_key = any(v_allowed)) then raise exception 'Setting % is not allowed', v_key; end if;
    select value into v_previous from public.business_settings where key = v_key;
    insert into public.business_settings (key, value, updated_by, updated_at) values (v_key, v_value, p_admin_id, now()) on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
    if v_previous is distinct from v_value then insert into public.audit_logs (actor_id, action, entity_type, before_data, after_data) values (p_admin_id, 'BUSINESS_SETTING_UPDATED', 'business_settings', jsonb_build_object('key', v_key, 'value', v_previous), jsonb_build_object('key', v_key, 'value', v_value)); end if;
  end loop;
end $$;
revoke all on function public.update_business_settings(jsonb, uuid) from public, anon, authenticated;
grant execute on function public.update_business_settings(jsonb, uuid) to service_role;
