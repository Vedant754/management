"use server";

import { revalidatePath } from "next/cache";
import { businessDateToday } from "@/lib/dates";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { dailyMenuItemSchema, dailyMenuSchema } from "@/lib/validation";

function value(formData: FormData, key: string): string { return String(formData.get(key) ?? ""); }
const checked = (formData: FormData, key: string) => formData.get(key) === "on";

async function requireAdmin() {
  const supabase = await createServerSupabaseClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Authentication is required.");
  const { data: profile } = await supabase.from("profiles").select("role,is_active").eq("id", user.id).single();
  if (profile?.role !== "ADMIN" || !profile.is_active) throw new Error("Administrator access is required.");
  return supabase;
}
const refresh = () => { revalidatePath("/admin/menu"); revalidatePath("/menu"); revalidatePath("/customer/menu"); };

export async function createDailyMenu(formData: FormData) {
  const values = dailyMenuSchema.parse({ businessDate: value(formData, "businessDate"), orderingClosesAt: value(formData, "orderingClosesAt") || undefined, isPublished: checked(formData, "isPublished") });
  if (values.businessDate < businessDateToday()) throw new Error("A daily menu cannot be created for a past business date.");
  const supabase = await requireAdmin(); const { data: { user } } = await supabase.auth.getUser();
  const cutoff = values.orderingClosesAt ? `${values.orderingClosesAt}:00+05:30` : null;
  const { error } = await supabase.from("daily_menus").upsert({ business_date: values.businessDate, ordering_closes_at: cutoff, is_published: values.isPublished, created_by: user!.id }, { onConflict: "business_date" });
  if (error) throw new Error(error.message); refresh();
}

export async function saveDailyMenuItem(formData: FormData) {
  const values = dailyMenuItemSchema.parse({ dailyMenuId: value(formData, "dailyMenuId"), catalogItemId: value(formData, "catalogItemId"), pricePaise: value(formData, "pricePaise"), availableQuantity: value(formData, "availableQuantity"), sortOrder: value(formData, "sortOrder"), isAvailable: checked(formData, "isAvailable"), isSoldOut: checked(formData, "isSoldOut") });
  const supabase = await requireAdmin();
  const { error } = await supabase.from("daily_menu_items").upsert({ daily_menu_id: values.dailyMenuId, catalog_item_id: values.catalogItemId, price_paise: values.pricePaise, available_quantity: values.availableQuantity, sort_order: values.sortOrder, is_available: values.isAvailable, is_sold_out: values.isSoldOut }, { onConflict: "daily_menu_id,catalog_item_id" });
  if (error) throw new Error(error.message); refresh();
}
