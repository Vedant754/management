"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";

const actionSchema = z.object({ orderId: z.string().uuid(), action: z.enum(["ACCEPT", "REJECT", "READY", "COMPLETE"]), reason: z.string().trim().max(1000).optional() });
export async function transitionOrder(formData: FormData) {
  const values = actionSchema.parse({ orderId: formData.get("orderId"), action: formData.get("action"), reason: String(formData.get("reason") ?? "") || undefined });
  const { user } = await requireAdmin(); if (!user) throw new Error("Administrator access is required.");
  const admin = createAdminSupabaseClient(); const { error } = await admin.rpc("admin_transition_order", { p_order_id: values.orderId, p_admin_id: user.id, p_action: values.action, p_reason: values.reason ?? null });
  if (error) throw new Error(error.message); revalidatePath("/admin/orders"); revalidatePath(`/orders/${values.orderId}`); revalidatePath("/dashboard"); revalidatePath("/orders");
}
