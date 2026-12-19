"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "../../src/lib/supabase/server";

async function authenticatedClient() {
  if (!isSupabaseConfigured()) redirect("/login?error=configuration");
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  return { supabase, user };
}

export async function createItem(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const detail = String(formData.get("detail") ?? "").trim();
  if (title.length < 1 || title.length > 120 || detail.length > 500) redirect("/dashboard?error=validation");
  const { supabase, user } = await authenticatedClient();
  const { error } = await supabase.from("dashboard_items").insert({ user_id: user.id, title, detail });
  if (error) redirect("/dashboard?error=save");
  revalidatePath("/dashboard");
  redirect("/dashboard?created=1");
}

export async function toggleItem(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = formData.get("status") === "done" ? "done" : "active";
  if (!/^[\da-f-]{36}$/i.test(id)) redirect("/dashboard?error=validation");
  const { supabase } = await authenticatedClient();
  const { error } = await supabase.from("dashboard_items").update({ status }).eq("id", id);
  if (error) redirect("/dashboard?error=save");
  revalidatePath("/dashboard");
}

export async function deleteItem(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!/^[\da-f-]{36}$/i.test(id)) redirect("/dashboard?error=validation");
  const { supabase } = await authenticatedClient();
  const { error } = await supabase.from("dashboard_items").delete().eq("id", id);
  if (error) redirect("/dashboard?error=save");
  revalidatePath("/dashboard");
}
