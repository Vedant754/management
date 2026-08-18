import { businessDateInKolkata, endOfMonthDate, isMonthEndReminderDate, weeklyDueDate } from "@/lib/reminder-schedule";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { dispatchNotificationDelivery } from "@/services/notifications/dispatch";

type QueueResult = { status: "queued" | "duplicate" | "ineligible"; notification_id?: string };
type LedgerRow = { customer_id: string; amount_paise: number };

export async function weeklyReminderConfiguration(businessDate = businessDateInKolkata()) {
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin.from("business_settings").select("key,value").in("key", ["weekly_payment_reminders_enabled", "weekly_payment_due_weekday"]);
  if (error) throw new Error(error.message);
  const settings = new Map((data ?? []).map((row: { key: string; value: unknown }) => [row.key, row.value]));
  const enabled = settings.get("weekly_payment_reminders_enabled") === true;
  const weekdayValue = settings.get("weekly_payment_due_weekday");
  const weekday = typeof weekdayValue === "number" ? weekdayValue : 0;
  return { enabled, dueWeekday: weekday, dueDate: weeklyDueDate(businessDate, weekday) };
}

export async function runMonthlyPaymentReminders(now = new Date()) {
  const businessDate = businessDateInKolkata(now);
  const admin = createAdminSupabaseClient();
  const summary = { job_type: "MONTH_END_REMINDER", business_date: businessDate, eligible_customers: 0, queued_notifications: 0, successful_deliveries: 0, failed_deliveries: 0, skipped_duplicates: 0 };
  const { data: reminderSetting, error: settingError } = await admin.from("business_settings").select("value").eq("key", "monthly_payment_reminders_enabled").maybeSingle();
  if (settingError) throw new Error(settingError.message);
  if (reminderSetting?.value === false) { await admin.from("notification_cron_runs").insert({ ...summary, details: { skipped: "disabled_by_business_setting" } }); return { ...summary, skipped: "disabled_by_business_setting" }; }
  if (!isMonthEndReminderDate(now)) {
    await admin.from("notification_cron_runs").insert({ ...summary, details: { skipped: "not_reminder_date" } });
    return { ...summary, skipped: "not_reminder_date" };
  }

  const { data: customers, error: customerError } = await admin.from("profiles").select("id").eq("role", "CUSTOMER").eq("is_active", true);
  if (customerError) throw new Error(customerError.message);
  const customerIds = (customers ?? []).map((customer: { id: string }) => customer.id);
  const { data: ledgerRows, error: ledgerError } = customerIds.length ? await admin.from("ledger_entries").select("customer_id,amount_paise").in("customer_id", customerIds) : { data: [], error: null };
  if (ledgerError) throw new Error(ledgerError.message);
  const balances = new Map<string, number>();
  for (const row of (ledgerRows ?? []) as LedgerRow[]) balances.set(row.customer_id, (balances.get(row.customer_id) ?? 0) + row.amount_paise);
  const eligible = customerIds.filter((id) => (balances.get(id) ?? 0) > 0);
  summary.eligible_customers = eligible.length;

  for (const customerId of eligible) {
    try {
      const { data, error } = await admin.rpc("queue_month_end_payment_reminder", { p_customer_id: customerId, p_period: businessDate.slice(0, 7), p_due_date: endOfMonthDate(businessDate), p_payment_url: `${process.env.APP_URL ?? ""}/payments` });
      if (error) throw new Error(error.message);
      const result = data as QueueResult;
      if (result.status === "duplicate") { summary.skipped_duplicates += 1; continue; }
      if (result.status !== "queued" || !result.notification_id) continue;
      summary.queued_notifications += 1;
      const { data: deliveries, error: deliveriesError } = await admin.from("notification_deliveries").select("id").eq("notification_id", result.notification_id);
      if (deliveriesError) throw new Error(deliveriesError.message);
      for (const delivery of deliveries ?? []) {
        const dispatched = await dispatchNotificationDelivery((delivery as { id: string }).id);
        if ("sent" in dispatched && dispatched.sent) summary.successful_deliveries += 1;
        if ("sent" in dispatched && !dispatched.sent) summary.failed_deliveries += 1;
      }
    } catch (error) { summary.failed_deliveries += 1; }
  }
  await admin.from("notification_cron_runs").insert({ ...summary, details: { due_date: endOfMonthDate(businessDate), timezone: "Asia/Kolkata" } });
  return summary;
}
