"use server";

import { redirect } from "next/navigation";
import { checkoutSchema } from "@/lib/validation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type CheckoutState = { error?: string };
export async function placeOrder(_: CheckoutState, formData: FormData): Promise<CheckoutState> {
  try {
    const rawItems = JSON.parse(String(formData.get("items") ?? "[]"));
    const values = checkoutSchema.parse({ items: rawItems, paymentMode: formData.get("paymentMode"), deliveryNotes: String(formData.get("deliveryNotes") ?? "") || undefined, idempotencyKey: formData.get("idempotencyKey") });
    const auth = await createServerSupabaseClient(); const { data: { user } } = await auth.auth.getUser();
    if (!user) return { error: "Please sign in before placing an order." };
    const { data: profile } = await auth.from("profiles").select("role,is_active").eq("id", user.id).single();
    if (profile?.role !== "CUSTOMER" || !profile.is_active) return { error: "An active customer account is required to place an order." };
    const admin = createAdminSupabaseClient();
    const { data: orderId, error } = await admin.rpc("create_order_from_cart", { p_customer_id: user.id, p_idempotency_key: values.idempotencyKey, p_items: values.items, p_payment_mode: values.paymentMode, p_customer_notes: values.deliveryNotes ?? null });
    if (error || !orderId) return { error: error?.message || "We could not create your order. Please try again." };
    redirect(`/orders/${orderId}?fromCheckout=1`);
  } catch { return { error: "We could not create your order. Please review your cart and try again." }; }
}
