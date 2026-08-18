import { NextResponse } from "next/server";
import { runMonthlyPaymentReminders } from "@/services/reminders/payment-reminders";
import { bearerMatches, isRateLimited } from "@/lib/request-security";

export const runtime = "nodejs";

/** Vercel invokes this daily. The monthly decision intentionally remains in application code. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (isRateLimited(request, "payment-reminder-cron", 10)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  if (!bearerMatches(request, secret)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try { return NextResponse.json(await runMonthlyPaymentReminders()); }
  catch { return NextResponse.json({ error: "Reminder run failed" }, { status: 500 }); }
}
