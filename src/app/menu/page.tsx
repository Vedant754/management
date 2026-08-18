import { MenuCards, type PublicMenuItem } from "@/components/menu-cards";
import { businessDateToday } from "@/lib/dates";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Row = { id: string; price_paise: number; available_quantity: number | null; is_available: boolean; is_sold_out: boolean; catalog_items: { name: string; description: string | null; image_url: string | null; is_vegetarian: boolean } | null };
export default async function PublicMenuPage() {
  const supabase = await createServerSupabaseClient(); const today = businessDateToday();
  const { data: menu, error } = await supabase.from("daily_menus").select("id,daily_menu_items(id,price_paise,available_quantity,is_available,is_sold_out,sort_order,catalog_items(name,description,image_url,is_vegetarian))").eq("business_date", today).eq("is_published", true).maybeSingle();
  if (error) throw new Error(error.message);
  const rows = ((menu?.daily_menu_items ?? []) as unknown as (Row & { sort_order: number })[]).sort((a, b) => a.sort_order - b.sort_order);
  const items: PublicMenuItem[] = rows.filter((row) => row.catalog_items).map((row) => ({ id: row.id, name: row.catalog_items!.name, description: row.catalog_items!.description, imageUrl: row.catalog_items!.image_url, pricePaise: row.price_paise, isVegetarian: row.catalog_items!.is_vegetarian, isAvailable: row.is_available, isSoldOut: row.is_sold_out, availableQuantity: row.available_quantity }));
  return <main className="mx-auto min-h-screen max-w-5xl px-5 py-8 pb-28"><p className="text-sm font-bold text-[#b9533d]">TODAY · {today}</p><h1 className="mt-1 font-serif text-4xl font-bold">Today’s menu</h1><p className="mt-2 text-stone-600">Made in small batches, just for today.</p>{items.length === 0 ? <section className="mt-8 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center"><h2 className="text-xl font-bold">No menu published yet</h2><p className="mt-2 text-sm leading-6 text-stone-600">The kitchen has not published today’s selections. Please check back shortly.</p></section> : <section className="mt-8"><MenuCards items={items} businessDate={today} /></section>}</main>;
}
