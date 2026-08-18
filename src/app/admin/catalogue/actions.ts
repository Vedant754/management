"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { catalogItemSchema } from "@/lib/validation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function formValue(formData: FormData, key: string): string { return String(formData.get(key) ?? ""); }
function checkbox(formData: FormData, key: string): boolean { return formData.get(key) === "on"; }

async function requireAdmin() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Authentication is required.");
  const { data: profile, error } = await supabase.from("profiles").select("role,is_active").eq("id", user.id).single();
  if (error || profile?.role !== "ADMIN" || !profile.is_active) throw new Error("Administrator access is required.");
  return supabase;
}

function parseCatalog(formData: FormData) {
  return catalogItemSchema.parse({ name: formValue(formData, "name"), description: formValue(formData, "description") || undefined, imageUrl: formValue(formData, "imageUrl"), pricePaise: formValue(formData, "pricePaise"), category: formValue(formData, "category") || undefined, isActive: checkbox(formData, "isActive"), isVegetarian: checkbox(formData, "isVegetarian") });
}

export async function createCatalogItem(formData: FormData) {
  const values = parseCatalog(formData); const supabase = await requireAdmin();
  const { error } = await supabase.from("catalog_items").insert({ name: values.name, description: values.description || null, image_url: values.imageUrl, price_paise: values.pricePaise, category: values.category || null, is_active: values.isActive, is_vegetarian: values.isVegetarian });
  if (error) throw new Error(error.message); revalidatePath("/admin/catalogue"); revalidatePath("/admin/menu"); revalidatePath("/menu");
}

export async function updateCatalogItem(formData: FormData) {
  const id = z.string().uuid().parse(formValue(formData, "id")); const values = parseCatalog(formData); const supabase = await requireAdmin();
  const { error } = await supabase.from("catalog_items").update({ name: values.name, description: values.description || null, image_url: values.imageUrl, price_paise: values.pricePaise, category: values.category || null, is_active: values.isActive, is_vegetarian: values.isVegetarian }).eq("id", id);
  if (error) throw new Error(error.message); revalidatePath("/admin/catalogue"); revalidatePath("/admin/menu"); revalidatePath("/menu");
}
