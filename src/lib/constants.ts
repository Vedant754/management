export const BUSINESS_TIME_ZONE = "Asia/Kolkata";
export const ORDER_STATUSES = ["PENDING", "ACCEPTED", "READY", "COMPLETED", "REJECTED", "CANCELLED"] as const;
export const PAYMENT_STATUSES = ["UNPAID", "PENDING", "PAID", "PARTIALLY_PAID", "FAILED", "REFUNDED"] as const;
export const PAYMENT_MODES = ["PAY_NOW", "PAY_LATER_WEEKLY", "PAY_LATER_MONTHLY"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentMode = (typeof PAYMENT_MODES)[number];
