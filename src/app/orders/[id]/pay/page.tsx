import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCustomer } from "@/lib/customer-orders";
import { formatPaise } from "@/lib/money";
import { RazorpayPayButton } from "@/components/razorpay-pay-button";

export default async function PayNowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const { supabase, user } = await requireCustomer(); if (!user) notFound();
  const { data: order } = await supabase.from("orders").select("id,customer_id,order_number,status,payment_mode,payment_status,total_paise").eq("id", id).eq("customer_id", user.id).maybeSingle();
  if (!order || order.payment_mode !== "PAY_NOW" || order.status !== "ACCEPTED" || order.payment_status === "PAID") notFound();
  return <main className="mx-auto min-h-screen max-w-xl px-5 py-8"><Link href={`/orders/${id}`} className="text-sm font-semibold text-[#b9533d]">← Back to order</Link><section className="mt-6 rounded-2xl bg-white p-7 text-center shadow-sm"><p className="text-sm font-bold text-[#b9533d]">PAY NOW</p><h1 className="mt-2 font-serif text-3xl font-bold">{formatPaise(order.total_paise)}</h1><p className="mt-4 text-stone-600">Your order has been accepted. Continue to secure Razorpay Checkout.</p><div className="mt-6"><RazorpayPayButton scope="ORDER" orderId={order.id} label={`Pay ${formatPaise(order.total_paise)}`} /></div></section></main>;
}
