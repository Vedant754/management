import { BUSINESS_TIME_ZONE } from "@/lib/constants";

const dateFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESS_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

export function businessDateInKolkata(now = new Date()): string {
  const values = Object.fromEntries(dateFormatter.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function parseDate(value: string) { const [year, month, day] = value.split("-").map(Number); return { year, month, day }; }
function formatDate(date: Date) { return date.toISOString().slice(0, 10); }

export function endOfMonthDate(businessDate: string): string {
  const { year, month } = parseDate(businessDate);
  return formatDate(new Date(Date.UTC(year, month, 0)));
}

export function monthEndReminderDate(businessDate: string): string {
  const { year, month } = parseDate(businessDate);
  const finalDay = new Date(Date.UTC(year, month, 0));
  finalDay.setUTCDate(finalDay.getUTCDate() - 2);
  return formatDate(finalDay);
}

export function isMonthEndReminderDate(now = new Date()): boolean {
  const today = businessDateInKolkata(now);
  return today === monthEndReminderDate(today);
}

/** Sunday is 0 through Saturday 6. The result is the next due day, including today. */
export function weeklyDueDate(businessDate: string, dueWeekday: number): string {
  if (!Number.isInteger(dueWeekday) || dueWeekday < 0 || dueWeekday > 6) throw new Error("Weekly due weekday must be between 0 and 6.");
  const { year, month, day } = parseDate(businessDate);
  const current = new Date(Date.UTC(year, month - 1, day));
  const offset = (dueWeekday - current.getUTCDay() + 7) % 7;
  current.setUTCDate(current.getUTCDate() + offset);
  return formatDate(current);
}
