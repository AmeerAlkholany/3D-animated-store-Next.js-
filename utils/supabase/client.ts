import { createBrowserClient } from "@supabase/ssr";
import { supabasePublishableKey, supabaseUrl } from "./config";

/** A Supabase client for Client Components. */
export const createClient = () =>
  createBrowserClient(supabaseUrl, supabasePublishableKey);
