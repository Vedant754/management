import "server-only";
import { randomUUID } from "node:crypto";
import type { NotificationTemplate } from "./templates";

export type ProviderResult = { providerMessageId: string };
const production = () => process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
function mock(channel: string, recipient: string, message: NotificationTemplate): ProviderResult { if (production()) throw new Error(`${channel} provider credentials are required in production.`); const id = `mock_${channel.toLowerCase()}_${randomUUID()}`; console.info(`[notification:${channel}] ${recipient} ${message.subject}: ${message.text}`); return { providerMessageId: id }; }
export async function sendEmail(recipient: string, message: NotificationTemplate): Promise<ProviderResult> {
  const apiKey = process.env.RESEND_API_KEY; const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) return mock("EMAIL", recipient, message);
  const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: [recipient], subject: message.subject, text: message.text }) });
  if (!response.ok) throw new Error("Resend delivery failed."); const result = await response.json() as { id?: string }; if (!result.id) throw new Error("Resend did not return a message ID."); return { providerMessageId: result.id };
}
export async function sendWhatsApp(recipient: string, message: NotificationTemplate): Promise<ProviderResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN; const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID; const version = process.env.WHATSAPP_API_VERSION ?? "v20.0";
  if (!token || !phoneNumberId) return mock("WHATSAPP", recipient, message);
  const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ messaging_product: "whatsapp", to: recipient.replace(/^\+/, ""), type: "text", text: { body: message.text } }) });
  if (!response.ok) throw new Error("WhatsApp delivery failed."); const result = await response.json() as { messages?: { id?: string }[] }; const id = result.messages?.[0]?.id; if (!id) throw new Error("WhatsApp did not return a message ID."); return { providerMessageId: id };
}
