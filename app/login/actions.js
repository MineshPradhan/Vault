"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Auth runs on the server, not in the browser.
 *
 * Doing it client-side meant the browser wrote the session cookie and then
 * raced router.refresh() — if the cookie hadn't landed, proxy.js saw no user
 * and bounced straight back to /login with nothing to explain why. Here the
 * cookie arrives in the Set-Cookie header of the same response that redirects,
 * so there's nothing to race.
 */
export async function authenticate(_prev, formData) {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const intent = String(formData.get("intent") || "in");

  if (!email || !password) return { error: "Enter an email and password." };
  if (password.length < 6) return { error: "Passwords need at least 6 characters." };

  const supabase = await createClient();

  if (intent === "up") {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return { error: error.message };

    // No session means Supabase is waiting on email confirmation.
    if (!data.session) {
      return { note: "Account created. Check your inbox to confirm the address, then sign in." };
    }
  } else {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
  }

  revalidatePath("/", "layout");
  redirect("/");
}
