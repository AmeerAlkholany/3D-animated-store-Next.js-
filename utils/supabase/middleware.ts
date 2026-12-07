import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { supabasePublishableKey, supabaseUrl } from "./config";

/**
 * Refreshes the Supabase session cookies for one request and returns a response
 * that carries them.
 *
 * Call it from `middleware.ts` (Next 16: `proxy.ts`) once Supabase Auth is the
 * thing signing people in. Nothing calls it today: the storefront and the API
 * authenticate with this project's own access and refresh tokens
 * (`server/auth/session.ts`), so a Supabase round trip on every request would
 * buy nothing.
 */
export const updateSession = async (request: NextRequest) => {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        response = NextResponse.next({ request });

        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Reading the user is what rotates an expiring token; the side effect on the
  // cookie jar is the point, not the return value.
  await supabase.auth.getUser();

  return response;
};
