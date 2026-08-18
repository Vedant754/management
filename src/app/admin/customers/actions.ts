"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const money = z.coerce.number().positive().finite().transform((value) => Math.round(value * 100));

export async function recordManualPayment(formData: FormData) {
  const input = z.object({ customerId: z.string().uuid(), amount: money, method: z.enum(["CASH", "UPI", "BANK_TRANSFER", "OTHER"]), reference: z.string().trim().max(200), notes: z.string().trim().max(1000), paidAt: z.string().min(1) }).parse(Object.fromEntries(formData));
  const { user } = await requireAdmin(); if (!user) throw new Error("Administrator access is required.");
  const { error } = await createAdminSupabaseClient().rpc("record_manual_payment", { p_customer_id: input.customerId, p_amount_paise: input.amount, p_method: input.method, p_reference: input.reference, p_notes: input.notes, p_paid_at: new Date(input.paidAt).toISOString(), p_admin_id: user.id });
  if (error) throw new Error(error.message); revalidatePath("/admin/customers"); revalidatePath(`/admin/customers/${input.customerId}`); revalidatePath("/admin/payments");
}

export async function createLedgerAdjustment(formData: FormData) {
  const input = z.object({ customerId: z.string().uuid(), amount: z.coerce.number().finite().refine((value) => value !== 0).transform((value) => Math.round(value * 100)), reason: z.string().trim().min(3).max(1000) }).parse(Object.fromEntries(formData));
  const { user } = await requireAdmin(); if (!user) throw new Error("Administrator access is required.");
  const { error } = await createAdminSupabaseClient().rpc("create_ledger_adjustment", { p_customer_id: input.customerId, p_amount_paise: input.amount, p_reason: input.reason, p_admin_id: user.id });
  if (error) throw new Error(error.message); revalidatePath("/admin/customers"); revalidatePath(`/admin/customers/${input.customerId}`);
}

export async function sendPaymentReminder(formData: FormData) {
  const input = z.object({ customerId: z.string().uuid(), channel: z.enum(["EMAIL", "WHATSAPP", "BOTH"]) }).parse(Object.fromEntries(formData));
  const { user } = await requireAdmin(); if (!user) throw new Error("Administrator access is required.");
  const channels = input.channel === "BOTH" ? ["EMAIL", "WHATSAPP"] : [input.channel];
  const { error } = await createAdminSupabaseClient().rpc("queue_admin_payment_reminder", { p_customer_id: input.customerId, p_channels: channels, p_admin_id: user.id, p_payment_url: `${process.env.APP_URL ?? ""}/payments` });
  if (error) throw new Error(error.message); revalidatePath(`/admin/customers/${input.customerId}`); revalidatePath("/admin/notifications");
}
