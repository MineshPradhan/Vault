import { createBrowserClient } from "@supabase/ssr";

/**
 * Used only in client components — file uploads go straight from the
 * browser to Supabase Storage so large files never pass through the
 * Next server. The session comes from the same cookies the server reads.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}
