import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";

type CronRun = { id: string; job_type: string; run_at: string; business_date: string; eligible_customers: number; queued_notifications: number; successful_deliveries: number; failed_deliveries: number; skipped_duplicates: number };

export default async function NotificationRunsPage() {
  const { supabase, user } = await requireAdmin();
  if (!user) return <section className="rounded-2xl bg-red-50 p-6 text-red-900">Administrator access required.</section>;
  const { data, error } = await supabase.from("notification_cron_runs").select("id,job_type,run_at,business_date,eligible_customers,queued_notifications,successful_deliveries,failed_deliveries,skipped_duplicates").order("run_at", { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  const runs = (data ?? []) as CronRun[];
  return <section><Link href="/admin/notifications" className="text-sm font-bold text-[#b9533d]">← Notifications</Link><p className="mt-5 text-sm font-bold text-[#b9533d]">SCHEDULED OPERATIONS</p><h1 className="mt-1 font-serif text-3xl font-bold">Reminder execution log</h1><p className="mt-2 text-sm text-stone-600">Monthly runs are evaluated using Asia/Kolkata business dates.</p>{runs.length === 0 ? <div className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-600">No scheduled reminder runs yet.</div> : <div className="mt-6 overflow-x-auto rounded-2xl bg-white shadow-sm"><table className="min-w-[760px] w-full text-left text-sm"><thead className="border-b bg-stone-50 text-stone-600"><tr><th className="p-4">Run</th><th className="p-4">Business date</th><th className="p-4">Eligible</th><th className="p-4">Queued</th><th className="p-4">Sent</th><th className="p-4">Failed</th><th className="p-4">Duplicates</th></tr></thead><tbody>{runs.map((run) => <tr key={run.id} className="border-b border-stone-100 last:border-0"><td className="p-4 font-medium">{run.job_type}<br /><span className="text-xs font-normal text-stone-500">{new Date(run.run_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span></td><td className="p-4">{run.business_date}</td><td className="p-4">{run.eligible_customers}</td><td className="p-4">{run.queued_notifications}</td><td className="p-4 text-green-700">{run.successful_deliveries}</td><td className="p-4 text-red-700">{run.failed_deliveries}</td><td className="p-4">{run.skipped_duplicates}</td></tr>)}</tbody></table></div>}</section>;
}
