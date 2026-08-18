import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function requireCustomer() {
  const supabase = await createServerSupabaseClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };
  const { data: profile } = await supabase.from("profiles").select("id,full_name,email,role,is_active").eq("id", user.id).single();
  if (!profile || profile.role !== "CUSTOMER" || !profile.is_active) return { supabase, user: null, profile: null };
  return { supabase, user, profile };
}
