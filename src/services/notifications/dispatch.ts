import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { sendEmail, sendWhatsApp } from "./providers";
import { renderTemplate } from "./templates";

type Claimed = { delivery: { id: string; channel: "EMAIL" | "WHATSAPP"; recipient: string }; notification: { type: string; title: string; body: string; payload: Record<string, unknown> } };
export async function dispatchNotificationDelivery(deliveryId: string) {
  const admin = createAdminSupabaseClient(); const { data, error } = await admin.rpc("claim_notification_delivery", { p_delivery_id: deliveryId }); if (error) throw new Error(error.message); if (!data) return { idempotent: true };
  const claimed = data as unknown as Claimed; const { data: nameSetting } = await admin.from("business_settings").select("value").eq("key", "business_name").maybeSingle(); const template = renderTemplate(claimed.notification.type, { ...claimed.notification.payload, business_name: nameSetting?.value }, claimed.notification.title, claimed.notification.body);
  try { const result = claimed.delivery.channel === "EMAIL" ? await sendEmail(claimed.delivery.recipient, template) : await sendWhatsApp(claimed.delivery.recipient, template); const { error: updateError } = await admin.from("notification_deliveries").update({ status: "SENT", provider_message_id: result.providerMessageId, sent_at: new Date().toISOString(), failed_at: null, failure_reason: null }).eq("id", deliveryId); if (updateError) throw new Error(updateError.message); return { idempotent: false, sent: true }; }
  catch (error) { const reason = error instanceof Error ? error.message : "Delivery failed"; await admin.from("notification_deliveries").update({ status: "FAILED", failed_at: new Date().toISOString(), failure_reason: reason, last_error: reason }).eq("id", deliveryId); return { idempotent: false, sent: false, error: reason }; }
}
