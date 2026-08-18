import { businessDateInKolkata } from "@/lib/reminder-schedule";

export type DashboardRange = "today" | "7d" | "month" | "custom";
export type DashboardOrder = { business_date: string; status: string; total_paise: number };
export type DashboardPayment = { paid_at: string | null; amount_paise: number; status: string };

function dateAtUtc(value: string) { return new Date(`${value}T00:00:00.000Z`); }
function dateKey(date: Date) { return date.toISOString().slice(0, 10); }
export function dashboardDateRange(range: DashboardRange, today = businessDateInKolkata(), customStart?: string, customEnd?: string) {
  const anchor = dateAtUtc(today); let start = today; let end = today;
  if (range === "7d") { anchor.setUTCDate(anchor.getUTCDate() - 6); start = dateKey(anchor); }
  if (range === "month") start = `${today.slice(0, 7)}-01`;
  if (range === "custom" && customStart && customEnd) { start = customStart; end = customEnd; }
  return { start, end, today };
}
export function dateSeries(start: string, end: string) { const values: string[] = []; for (const cursor = dateAtUtc(start), limit = dateAtUtc(end); cursor <= limit; cursor.setUTCDate(cursor.getUTCDate() + 1)) values.push(dateKey(cursor)); return values; }
export function calculateDashboardKpis(orders: DashboardOrder[], payments: DashboardPayment[], ledgerAmounts: number[], today: string) {
  const totalOrders = orders.filter((order) => order.business_date === today); const collected = payments.filter((payment) => payment.status === "PAID" && payment.paid_at && businessDateInKolkata(new Date(payment.paid_at)) === today).reduce((sum, payment) => sum + payment.amount_paise, 0); const balance = ledgerAmounts.reduce((sum, amount) => sum + amount, 0);
  return { todaysOrders: totalOrders.length, pending: orders.filter((order) => order.status === "PENDING").length, accepted: orders.filter((order) => order.status === "ACCEPTED").length, ready: orders.filter((order) => order.status === "READY").length, completed: orders.filter((order) => order.status === "COMPLETED").length, orderValueToday: totalOrders.reduce((sum, order) => sum + order.total_paise, 0), paymentsCollectedToday: collected, outstandingBalance: Math.max(0, balance) };
}
