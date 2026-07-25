"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "vault";

/**
 * Every action starts here. getUser() checks the token with Supabase
 * rather than trusting the cookie, so a forged cookie gets nothing.
 * Row level security enforces ownership a second time in the database —
 * this layer just fails faster and with a clearer message.
 */
async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

const ok = () => { revalidatePath("/"); return { ok: true }; };
const fail = (m) => ({ ok: false, error: m });

/* ---------------- topics ---------------- */

export async function createTopic(name) {
  const { supabase, user } = await requireUser();
  const clean = String(name || "").trim().slice(0, 80);
  if (!clean) return fail("Give the topic a name.");

  const { error } = await supabase.from("topics").insert({ name: clean, user_id: user.id });
  return error ? fail(error.message) : ok();
}

export async function renameTopic(id, name) {
  const { supabase, user } = await requireUser();
  const clean = String(name || "").trim().slice(0, 80);
  if (!clean) return fail("Give the topic a name.");

  const { error } = await supabase
    .from("topics").update({ name: clean })
    .eq("id", id).eq("user_id", user.id);
  return error ? fail(error.message) : ok();
}

export async function deleteTopic(id) {
  const { supabase, user } = await requireUser();

  // Cascade clears the rows; the stored files need removing by hand.
  const { data: kids } = await supabase
    .from("items").select("id").eq("topic_id", id).eq("user_id", user.id);

  if (kids?.length) {
    const { data: doomed } = await supabase
      .from("files").select("path").in("item_id", kids.map((k) => k.id));
    if (doomed?.length) {
      await supabase.storage.from(BUCKET).remove(doomed.map((f) => f.path));
    }
  }

  const { error } = await supabase
    .from("topics").delete().eq("id", id).eq("user_id", user.id);
  return error ? fail(error.message) : ok();
}

/* ---------------- items ---------------- */

export async function createItem(title, note, topicId) {
  const { supabase, user } = await requireUser();
  const clean = String(title || "").trim().slice(0, 200);
  if (!clean) return fail("Give the item a title.");

  const { error } = await supabase.from("items").insert({
    title: clean,
    note: String(note || "").trim(),
    topic_id: topicId === "ALL" ? null : topicId,
    user_id: user.id,
  });
  return error ? fail(error.message) : ok();
}

export async function deleteItem(id) {
  const { supabase, user } = await requireUser();

  const { data: doomed } = await supabase
    .from("files").select("path").eq("item_id", id).eq("user_id", user.id);
  if (doomed?.length) {
    await supabase.storage.from(BUCKET).remove(doomed.map((f) => f.path));
  }

  const { error } = await supabase
    .from("items").delete().eq("id", id).eq("user_id", user.id);
  return error ? fail(error.message) : ok();
}

/* ---------------- files ---------------- */

/**
 * The bytes go straight from the browser to Supabase Storage so they never
 * pass through this server. This only records the row once that succeeded,
 * and it rejects any path that isn't inside the caller's own folder.
 */
export async function registerFile({ itemId, name, path, size, mime }) {
  const { supabase, user } = await requireUser();

  if (!String(path || "").startsWith(`${user.id}/`)) {
    return fail("That upload path isn't yours.");
  }

  const { data: owns } = await supabase
    .from("items").select("id").eq("id", itemId).eq("user_id", user.id).maybeSingle();
  if (!owns) return fail("That item isn't yours.");

  const { error } = await supabase.from("files").insert({
    item_id: itemId,
    user_id: user.id,
    name: String(name).slice(0, 255),
    path,
    size: Number(size) || 0,
    mime: String(mime || "").slice(0, 120),
  });
  return error ? fail(error.message) : ok();
}

export async function deleteFile(id) {
  const { supabase, user } = await requireUser();

  const { data: file } = await supabase
    .from("files").select("path").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!file) return fail("File not found.");

  await supabase.storage.from(BUCKET).remove([file.path]);
  const { error } = await supabase
    .from("files").delete().eq("id", id).eq("user_id", user.id);
  return error ? fail(error.message) : ok();
}

/** Files are private. This hands back a link that dies after two minutes. */
export async function getFileUrl(id) {
  const { supabase, user } = await requireUser();

  const { data: file } = await supabase
    .from("files").select("path").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!file) return fail("File not found.");

  const { data, error } = await supabase.storage
    .from(BUCKET).createSignedUrl(file.path, 120);
  return error ? fail(error.message) : { ok: true, url: data.signedUrl };
}

/* ---------------- session ---------------- */

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
