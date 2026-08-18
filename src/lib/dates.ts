import { businessDateInKolkata } from "@/lib/reminder-schedule";

export function businessDateToday(): string {
  return businessDateInKolkata();
}
