import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Server components and server actions. The session lives in httpOnly
 * cookies, so page-level JavaScript can never read the access token.
 *
 * Only getAll / setAll are used — the old get/set/remove cookie API is
 * removed in @supabase/ssr and will break auth if you reintroduce it.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, {
                ...options,
                // Browsers silently discard Secure cookies sent over plain
                // http. In dev you're often on http://<lan-ip>:3000, which
                // would drop the session and loop you back to /login.
                // Production still gets Secure, because it's on https.
                secure: process.env.NODE_ENV === "production" ? options?.secure : false,
              })
            );
          } catch {
            // Called from a server component, which can't write cookies.
            // proxy.js refreshes them on the next request instead.
          }
        },
      },
    }
  );
}
