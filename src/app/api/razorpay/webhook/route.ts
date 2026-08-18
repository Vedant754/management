import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isRateLimited } from "@/lib/request-security";

export const runtime = "nodejs";
export async function POST(request: Request) {
  if (isRateLimited(request, "razorpay-webhook", 120)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const rawBody = await request.text(); const signature = request.headers.get("x-razorpay-signature"); const eventId = request.headers.get("x-razorpay-event-id");
  if (!signature || !eventId) return NextResponse.json({ error: "Missing Razorpay webhook headers" }, { status: 400 });
  try {
    if (!verifyRazorpayWebhookSignature(rawBody, signature)) return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
    const payload = JSON.parse(rawBody) as Record<string, unknown>; const admin = createAdminSupabaseClient(); const { error } = await admin.rpc("process_razorpay_webhook", { p_event_id: eventId, p_payload: payload });
    if (error) throw new Error(error.message); return NextResponse.json({ received: true });
  } catch { return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 }); }
}
