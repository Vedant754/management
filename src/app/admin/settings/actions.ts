"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const optionalMoney = z.union([z.literal(""), z.coerce.number().nonnegative().finite()]).transform((value) => value === "" ? null : Math.round(value * 100));
export async function saveBusinessSettings(formData: FormData) {
  const values = z.object({ businessName: z.string().trim().min(2).max(100), supportEmail: z.union([z.literal(""), z.string().trim().email()]), businessPhone: z.union([z.literal(""), z.string().regex(/^\+[1-9]\d{7,14}$/)]), timezone: z.literal("Asia/Kolkata"), currency: z.literal("INR"), cutoff: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), allowPayLater: z.enum(["true", "false"]), weeklyBillingDay: z.coerce.number().int().min(0).max(6), monthlyReminders: z.enum(["true", "false"]), weeklyReminders: z.enum(["true", "false"]), minimumOrder: optionalMoney, maximumOrder: optionalMoney, creditLimit: optionalMoney, blockWhenOverdue: z.enum(["true", "false"]) }).parse(Object.fromEntries(formData));
  if (values.maximumOrder !== null && values.maximumOrder < values.minimumOrder) throw new Error("Maximum order must be greater than the minimum order.");
  const { user } = await requireAdmin(); if (!user) throw new Error("Administrator access is required.");
  const settings = { business_name: values.businessName, support_email: values.supportEmail || null, business_phone_e164: values.businessPhone || null, timezone: values.timezone, currency: values.currency, order_cutoff_time: values.cutoff, allow_pay_later: values.allowPayLater === "true", weekly_billing_day: values.weeklyBillingDay, monthly_payment_reminders_enabled: values.monthlyReminders === "true", weekly_payment_reminders_enabled: values.weeklyReminders === "true", weekly_payment_due_weekday: values.weeklyBillingDay, minimum_order_paise: values.minimumOrder, maximum_order_paise: values.maximumOrder, customer_credit_limit_paise: values.creditLimit, block_pay_later_when_overdue: values.blockWhenOverdue === "true" };
  const { error } = await createAdminSupabaseClient().rpc("update_business_settings", { p_values: settings, p_admin_id: user.id }); if (error) throw new Error(error.message); redirect("/admin/settings?saved=1");
}
