import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

type RazorpayOrder = { id: string; amount: number; currency: string; receipt: string; status: string };
function secret() { const value = process.env.RAZORPAY_KEY_SECRET; if (!value) throw new Error("RAZORPAY_KEY_SECRET is not configured."); return value; }
function equalSignature(actual: string, expected: string): boolean { const left = Buffer.from(actual, "utf8"); const right = Buffer.from(expected, "utf8"); return left.length === right.length && timingSafeEqual(left, right); }
export function verifyRazorpayPaymentSignature(orderId: string, paymentId: string, signature: string): boolean { const expected = createHmac("sha256", secret()).update(`${orderId}|${paymentId}`).digest("hex"); return equalSignature(signature, expected); }
export function verifyRazorpayWebhookSignature(rawBody: string, signature: string): boolean { const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET; if (!webhookSecret) throw new Error("RAZORPAY_WEBHOOK_SECRET is not configured."); const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex"); return equalSignature(signature, expected); }
export async function createRazorpayOrder(amountPaise: number, receipt: string): Promise<RazorpayOrder> {
  const keyId = process.env.RAZORPAY_KEY_ID; if (!keyId) throw new Error("RAZORPAY_KEY_ID is not configured.");
  const response = await fetch("https://api.razorpay.com/v1/orders", { method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${secret()}`).toString("base64")}`, "Content-Type": "application/json" }, body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt, payment_capture: 1 }), cache: "no-store" });
  if (!response.ok) throw new Error("Razorpay could not create a payment order."); return response.json() as Promise<RazorpayOrder>;
}
