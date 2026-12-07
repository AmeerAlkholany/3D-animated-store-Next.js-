/**
 * The Supabase project's public settings.
 *
 * `sb_publishable_...` is designed to be shipped to browsers — it replaces the
 * old anon key, and what it can read is decided by the project's row-level
 * security policies. It is not the service-role key, which must never leave the
 * server and is not used anywhere in this repo.
 *
 * The fallbacks are deliberate: `NEXT_PUBLIC_*` is inlined at build time, so a
 * value that exists only in the container's runtime environment would be
 * `undefined` in the browser bundle. Setting the variables in the environment
 * still wins, which is how a different project is pointed at.
 */

const FALLBACK_URL = "https://ulkstcosjjogupumekod.supabase.co";
const FALLBACK_PUBLISHABLE_KEY = "sb_publishable_UQAwFuj59VuGfnkrhm4-PA_ra44Ouf9";

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? FALLBACK_URL;
export const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? FALLBACK_PUBLISHABLE_KEY;
