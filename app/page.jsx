import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Vault from "@/components/Vault";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // All three queries are filtered again by row level security, so even a
  // bug here can't return another account's rows.
  const [topics, items, files] = await Promise.all([
    supabase.from("topics").select("*").order("name"),
    supabase.from("items").select("*").order("created_at", { ascending: false }),
    supabase.from("files").select("*").order("created_at"),
  ]);

  const loadError =
    topics.error?.message || items.error?.message || files.error?.message || null;

  return (
    <Vault
      email={user.email}
      topics={topics.data ?? []}
      items={items.data ?? []}
      files={files.data ?? []}
      loadError={loadError}
    />
  );
}
