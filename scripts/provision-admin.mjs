import { createClient } from "@supabase/supabase-js";

const required = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "ADMIN_USER_ID", "ADMIN_EMAIL", "ADMIN_FULL_NAME"];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { error } = await supabase.rpc("provision_profile", {
  p_user_id: process.env.ADMIN_USER_ID,
  p_full_name: process.env.ADMIN_FULL_NAME,
  p_email: process.env.ADMIN_EMAIL,
  p_phone_e164: process.env.ADMIN_PHONE_E164 || null,
  p_role: "ADMIN",
});
if (error) throw error;
console.log("Admin profile provisioned for the existing Auth user.");
