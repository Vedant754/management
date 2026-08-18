"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type SignInState = { error?: string };
export async function signIn(_: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = z.object({ email: z.string().trim().email(), password: z.string().min(8).max(256) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Enter a valid email address and password." };
  const supabase = await createServerSupabaseClient(); const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Unable to sign in with those credentials." };
  redirect("/dashboard");
}
