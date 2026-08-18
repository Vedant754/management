"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";

export async function reverseLedgerDebit(formData: FormData) {
  const values = z.object({ customerId: z.string().uuid(), orderId: z.string().uuid(), reason: z.string().trim().min(1).max(1000) }).parse({ customerId: formData.get("customerId"), orderId: formData.get("orderId"), reason: formData.get("reason") });
  const { user } = await requireAdmin(); if (!user) throw new Error("Administrator access is required.");
  const admin = createAdminSupabaseClient(); const { error } = await admin.rpc("reverse_order_ledger_debits", { p_order_id: values.orderId, p_admin_id: user.id, p_reason: values.reason });
  if (error) throw new Error(error.message); revalidatePath(`/admin/customers/${values.customerId}/ledger`); revalidatePath(`/orders/${values.orderId}`); revalidatePath("/payments");
}
