import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isGoogleOAuthConfigured } from "@/lib/auth";

export const OAUTH_STATE_COOKIE = "vivu_oauth_state";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  let next = searchParams.get("next") ?? "/";
  if (!next.startsWith("/")) next = "/";

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      `${origin}/login?error=google_not_configured&next=${encodeURIComponent(next)}`,
    );
  }

  const state = crypto.randomBytes(24).toString("hex");
  const redirectUri = `${origin}/auth/callback`;

  const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  googleUrl.searchParams.set("redirect_uri", redirectUri);
  googleUrl.searchParams.set("response_type", "code");
  googleUrl.searchParams.set("scope", "openid email profile");
  googleUrl.searchParams.set("prompt", "select_account");
  googleUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(googleUrl);
  response.cookies.set(OAUTH_STATE_COOKIE, JSON.stringify({ state, next }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  return response;
}
