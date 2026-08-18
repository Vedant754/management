import { z } from "zod";
import { PAYMENT_MODES } from "@/lib/constants";

export const cartItemSchema = z.object({ menuItemId: z.string().uuid(), quantity: z.number().int().min(1).max(50) });
export const checkoutSchema = z.object({ items: z.array(cartItemSchema).min(1).max(50), paymentMode: z.enum(PAYMENT_MODES), deliveryNotes: z.string().trim().max(500).optional(), idempotencyKey: z.string().uuid() });

const optionalUrl = z.union([z.literal(""), z.string().url().max(2048).refine((value) => { const protocol = new URL(value).protocol; return protocol === "https:" || protocol === "http:"; }, "Image URL must use HTTP or HTTPS.")]).transform((value) => value || null);
export const catalogItemSchema = z.object({
  name: z.string().trim().min(1).max(160), description: z.string().trim().max(1000).optional(), imageUrl: optionalUrl,
  pricePaise: z.coerce.number().int().nonnegative(), category: z.string().trim().max(80).optional(),
  isActive: z.boolean(), isVegetarian: z.boolean(),
});
export const dailyMenuSchema = z.object({
  businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  // datetime-local is interpreted as the India business timezone by the action.
  orderingClosesAt: z.string().regex(/^\d{4}-\d{2}T\d{2}:\d{2}$/).optional(), isPublished: z.boolean(),
});
export const dailyMenuItemSchema = z.object({
  dailyMenuId: z.string().uuid(), catalogItemId: z.string().uuid(), pricePaise: z.coerce.number().int().nonnegative(),
  availableQuantity: z.union([z.literal(""), z.coerce.number().int().nonnegative()]).transform((value) => value === "" ? null : value),
  sortOrder: z.coerce.number().int().min(0).max(999), isAvailable: z.boolean(), isSoldOut: z.boolean(),
});
