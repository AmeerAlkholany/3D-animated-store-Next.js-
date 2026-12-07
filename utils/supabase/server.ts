import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabasePublishableKey, supabaseUrl } from "./config";

/**
 * A Supabase client bound to the request's cookie jar, for Server Components,
 * Route Handlers and Server Actions.
 *
 * The `setAll` failure is expected rather than exceptional: a Server Component
 * cannot write cookies, so Next throws and the session is refreshed on the next
 * request instead — which is what a middleware is for.
 */
export const createClient = (cookieStore: Awaited<ReturnType<typeof cookies>>) => {
  return createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component: cookies are read-only here.
        }
      },
    },
  });
};
