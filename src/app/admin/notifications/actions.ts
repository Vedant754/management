"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { dispatchNotificationDelivery } from "@/services/notifications/dispatch";
export async function retryNotificationDelivery(formData: FormData) { const deliveryId = z.string().uuid().parse(formData.get("deliveryId")); const { user } = await requireAdmin(); if (!user) throw new Error("Administrator access is required."); await dispatchNotificationDelivery(deliveryId); revalidatePath("/admin/notifications"); }
