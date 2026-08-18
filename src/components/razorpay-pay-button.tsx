"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { startRazorpayCheckout, verifyRazorpayCheckout } from "@/app/payments/actions";

declare global { interface Window { Razorpay?: new (options: Record<string, unknown>) => { open: () => void }; } }
function loadCheckout() { return new Promise<void>((resolve, reject) => { if (window.Razorpay) return resolve(); const script = document.createElement("script"); script.src = "https://checkout.razorpay.com/v1/checkout.js"; script.onload = () => resolve(); script.onerror = () => reject(new Error("Razorpay Checkout could not load.")); document.body.appendChild(script); }); }
export function RazorpayPayButton({ scope, orderId, label }: { scope: "ORDER" | "BALANCE"; orderId?: string; label: string }) {
  const router = useRouter(); const [error, setError] = useState(""); const [loading, setLoading] = useState(false);
  const pay = async () => { setLoading(true); setError(""); try { const checkout = await startRazorpayCheckout({ scope, orderId }); await loadCheckout(); if (!window.Razorpay) throw new Error("Razorpay Checkout is unavailable."); const razorpay = new window.Razorpay({ key: checkout.keyId, amount: checkout.amount, currency: checkout.currency, name: "Ghar Ka Khana", description: checkout.description, order_id: checkout.orderId, handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => { try { await verifyRazorpayCheckout({ paymentRecordId: checkout.paymentRecordId, razorpayOrderId: response.razorpay_order_id, razorpayPaymentId: response.razorpay_payment_id, razorpaySignature: response.razorpay_signature }); router.refresh(); router.push(scope === "ORDER" ? `/orders/${orderId}` : "/payments/history"); } catch (verificationError) { setError(verificationError instanceof Error ? verificationError.message : "Payment verification failed."); } finally { setLoading(false); } }, modal: { ondismiss: () => setLoading(false) }, theme: { color: "#b9533d" } }); razorpay.open(); } catch (checkoutError) { setError(checkoutError instanceof Error ? checkoutError.message : "Payment could not start."); setLoading(false); } };
  return <div><button type="button" onClick={pay} disabled={loading} className="rounded-xl bg-[#b9533d] px-4 py-3 font-bold text-white disabled:opacity-50">{loading ? "Preparing payment…" : label}</button>{error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}</div>;
}
