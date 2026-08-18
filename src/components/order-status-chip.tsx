import type { OrderStatus, PaymentStatus } from "@/lib/constants";

const styles: Record<OrderStatus | PaymentStatus, string> = { PENDING: "bg-amber-100 text-amber-900", ACCEPTED: "bg-blue-100 text-blue-900", READY: "bg-green-100 text-green-900", COMPLETED: "bg-stone-200 text-stone-800", REJECTED: "bg-red-100 text-red-900", CANCELLED: "bg-stone-200 text-stone-700", UNPAID: "bg-amber-100 text-amber-900", PAID: "bg-green-100 text-green-900", PARTIALLY_PAID: "bg-blue-100 text-blue-900", FAILED: "bg-red-100 text-red-900", REFUNDED: "bg-stone-200 text-stone-800" };
export function StatusChip({ value }: { value: OrderStatus | PaymentStatus }) { return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${styles[value]}`}>{value.replaceAll("_", " ")}</span>; }
