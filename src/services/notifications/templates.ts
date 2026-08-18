export type NotificationTemplate = { subject: string; text: string };
export function renderTemplate(type: string, payload: Record<string, unknown>, fallbackTitle: string, fallbackBody: string): NotificationTemplate {
  const business = String(payload.business_name ?? "Ghar Ka Khana"); const orderNumber = String(payload.order_number ?? "");
  if (type === "ORDER_READY") return { subject: `${business}: order ready`, text: `${business}: Your order #${orderNumber} is ready.` };
  if (type === "PAYMENT_REMINDER") { const name = String(payload.customer_name ?? "Customer"); const amount = String(payload.outstanding_amount ?? "your outstanding balance"); const due = String(payload.due_date ?? "your due date"); const url = String(payload.payment_url ?? ""); return { subject: `${business}: payment reminder`, text: `${business}: Hi ${name}, your outstanding amount is ${amount}, due ${due}.${url ? ` Pay securely: ${url}` : ""}` }; }
  return { subject: `${business}: ${fallbackTitle}`, text: `${business}: ${fallbackBody}` };
}
