import Link from "next/link";
import { CheckoutForm } from "@/components/checkout-form";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function CheckoutPage() {
  const supabase = await createServerSupabaseClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <main className="mx-auto min-h-screen max-w-xl px-5 py-8"><section className="rounded-2xl bg-white p-7 text-center shadow-sm"><h1 className="font-serif text-3xl font-bold">Sign in to check out</h1><p className="mt-2 text-stone-600">Your cart is saved on this device while you sign in.</p><Link href="/auth/sign-in" className="mt-5 inline-block rounded-xl bg-[#b9533d] px-4 py-3 font-semibold text-white">Sign in</Link></section></main>;
  const { data: profile, error } = await supabase.from("profiles").select("full_name,email,phone_e164,role,is_active").eq("id", user.id).single();
  if (error || !profile || profile.role !== "CUSTOMER" || !profile.is_active) return <main className="mx-auto min-h-screen max-w-xl px-5 py-8"><p className="rounded-xl bg-red-50 p-4 text-red-800">An active customer account is required for checkout.</p></main>;
  return <main className="mx-auto min-h-screen max-w-xl px-5 py-8"><p className="text-sm font-bold text-[#b9533d]">CHECKOUT</p><h1 className="mt-1 font-serif text-3xl font-bold">Review your order</h1><p className="mt-2 text-sm text-stone-600">We’ll confirm today’s availability before creating your order.</p><div className="mt-6"><CheckoutForm customer={{ fullName: profile.full_name, email: profile.email, phone: profile.phone_e164 }} /></div></main>;
}
