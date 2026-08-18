export type LedgerRow = { order_id: string | null; amount_paise: number; entry_type: string; description: string; created_at: string };
export function outstandingBalance(entries: LedgerRow[]): number { return entries.reduce((sum, entry) => sum + entry.amount_paise, 0); }
export function orderBalance(entries: LedgerRow[], orderId: string): number { return entries.filter((entry) => entry.order_id === orderId).reduce((sum, entry) => sum + entry.amount_paise, 0); }
export function entryLabel(entryType: string): string { return entryType.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()); }
