"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireCustomer } from "@/lib/customer-orders";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createRazorpayOrder, verifyRazorpayPaymentSignature } from "@/lib/razorpay";

const requestSchema = z.object({ scope: z.enum(["ORDER", "BALANCE"]), orderId: z.string().uuid().optional() }).refine((value) => value.scope === "BALANCE" || value.orderId, "An order is required.");
const callbackSchema = z.object({ paymentRecordId: z.string().uuid(), razorpayOrderId: z.string().min(1), razorpayPaymentId: z.string().min(1), razorpaySignature: z.string().min(1) });
export type RazorpayCheckout = { keyId: string; orderId: string; amount: number; currency: string; paymentRecordId: string; description: string };

export async function startRazorpayCheckout(input: unknown): Promise<RazorpayCheckout> {
  const values = requestSchema.parse(input); const { user } = await requireCustomer(); if (!user) throw new Error("Sign in to make a payment."); const admin = createAdminSupabaseClient();
  let amountPaise: number; let context: Record<string, string>;
  if (values.scope === "ORDER") {
    const { data: order, error } = await admin.from("orders").select("id,customer_id,status,payment_mode,payment_status,total_paise").eq("id", values.orderId!).eq("customer_id", user.id).single();
    if (error || !order || order.status !== "ACCEPTED" || order.payment_mode !== "PAY_NOW" || order.payment_status === "PAID") throw new Error("This order is not available for payment.");
    amountPaise = order.total_paise; context = { scope: "ORDER", order_id: order.id };
  } else {
    const { data: entries, error } = await admin.from("ledger_entries").select("amount_paise").eq("customer_id", user.id); if (error) throw new Error(error.message);
    amountPaise = (entries ?? []).reduce((sum: number, entry: { amount_paise: number }) => sum + entry.amount_paise, 0); context = { scope: "BALANCE" };
    if (amountPaise <= 0) throw new Error("There is no outstanding balance to pay.");
  }
  const paymentId = randomUUID(); const gatewayOrder = await createRazorpayOrder(amountPaise, `gkk-${paymentId.slice(0, 24)}`);
  const { error } = await admin.from("payments").insert({ id: paymentId, customer_id: user.id, amount_paise: amountPaise, status: "PENDING", provider: "razorpay", provider_order_id: gatewayOrder.id, payment_context: context, method: "RAZORPAY" });
  if (error) throw new Error(error.message); const keyId = process.env.RAZORPAY_KEY_ID; if (!keyId) throw new Error("Razorpay is not configured.");
  return { keyId, orderId: gatewayOrder.id, amount: amountPaise, currency: "INR", paymentRecordId: paymentId, description: values.scope === "ORDER" ? "Order payment" : "Business account balance" };
}

export async function verifyRazorpayCheckout(input: unknown) {
  const values = callbackSchema.parse(input); const { user } = await requireCustomer(); if (!user) throw new Error("Sign in to verify a payment.");
  const admin = createAdminSupabaseClient(); const { data: payment, error } = await admin.from("payments").select("id,customer_id,provider_order_id").eq("id", values.paymentRecordId).eq("customer_id", user.id).single();
  if (error || !payment || payment.provider_order_id !== values.razorpayOrderId) throw new Error("Unknown payment callback.");
  if (!verifyRazorpayPaymentSignature(values.razorpayOrderId, values.razorpayPaymentId, values.razorpaySignature)) throw new Error("Payment signature verification failed.");
  const { error: applyError } = await admin.rpc("apply_razorpay_payment", { p_payment_id: payment.id, p_provider_payment_id: values.razorpayPaymentId, p_success: true, p_event_id: null }); if (applyError) throw new Error(applyError.message);
  return { ok: true };
}
