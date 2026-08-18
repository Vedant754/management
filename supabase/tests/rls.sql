-- Run in Supabase database CI with pgTAP installed.
begin;
select plan(6);
select has_table('public', 'orders', 'orders exists');
select has_table('public', 'ledger_entries', 'ledger exists');
select row_security_active('public.orders'::regclass), 'orders RLS is active';
select row_security_active('public.profiles'::regclass), 'profiles RLS is active';
select has_policy('public', 'orders', 'customers read own orders'), 'customer ownership policy exists';
select has_policy('public', 'profiles', 'profile self update safe fields'), 'self-update policy exists';
select * from finish();
rollback;
