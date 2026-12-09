import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/config";
import type { Profile } from "@/lib/types";

export async function getCurrentUser() {
  const { configured } = getSupabaseEnv();
  const supabase = await createClient();

  if (!configured) {
    return { supabase, user: null, profile: null as Profile | null, configured: false };
  }

  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return { supabase, user: null, profile: null as Profile | null, configured: true };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, avatar_url, role")
    .eq("id", data.user.id)
    .single<Profile>();

  return { supabase, user: data.user, profile: profile ?? null, configured: true };
}
