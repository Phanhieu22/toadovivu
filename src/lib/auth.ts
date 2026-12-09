import "server-only";
import { cookies } from "next/headers";
import { getUserById } from "./db";
import { SESSION_COOKIE, verifySessionToken } from "./session";
import type { Profile } from "./types";

export function isGoogleOAuthConfigured(): boolean {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  return Boolean(
    id &&
      secret &&
      !id.includes("your-google-client-id") &&
      !secret.includes("your-google-client-secret"),
  );
}

export async function getCurrentUser(): Promise<{
  user: Profile | null;
  profile: Profile | null;
}> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);
  if (!session) return { user: null, profile: null };

  const profile = await getUserById(session.sub);
  if (!profile) return { user: null, profile: null };

  return { user: profile, profile };
}
