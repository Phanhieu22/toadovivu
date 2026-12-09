export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const configured = Boolean(
    url &&
      key &&
      url.startsWith("http") &&
      !url.includes("your-project-id") &&
      key !== "sb_publishable_xxx",
  );

  return {
    configured,
    url: configured ? url! : "https://placeholder.supabase.co",
    key: configured ? key! : "placeholder-anon-key",
  };
}
