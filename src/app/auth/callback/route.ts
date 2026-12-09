import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { OAUTH_STATE_COOKIE } from "@/app/api/auth/google/route";
import { upsertUser } from "@/lib/db";
import { SESSION_COOKIE, sessionCookieOptions, signSessionToken } from "@/lib/session";

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}

interface GoogleUserInfo {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const cookieStore = await cookies();
  const rawState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;

  let expectedState = "";
  let next = "/";
  if (rawState) {
    try {
      const parsed = JSON.parse(rawState) as { state?: string; next?: string };
      expectedState = parsed.state ?? "";
      if (parsed.next && parsed.next.startsWith("/")) next = parsed.next;
    } catch {
      // ignore invalid state cookie
    }
  }

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(`${origin}/login?error=oauth_state`);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${origin}/auth/callback`,
        grant_type: "authorization_code",
      }),
    });

    const tokenJson = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenRes.ok || !tokenJson.access_token) {
      return NextResponse.redirect(`${origin}/login?error=oauth_token`);
    }

    const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const userInfo = (await userRes.json()) as GoogleUserInfo;
    if (!userRes.ok || !userInfo.email) {
      return NextResponse.redirect(`${origin}/login?error=oauth_userinfo`);
    }

    const profile = await upsertUser({
      email: userInfo.email,
      full_name: userInfo.name ?? userInfo.email.split("@")[0],
      avatar_url: userInfo.picture ?? null,
      google_id: userInfo.sub,
    });

    const jwt = await signSessionToken({
      sub: profile.id,
      email: profile.email ?? userInfo.email,
      role: profile.role,
    });

    const forwardedHost = request.headers.get("x-forwarded-host");
    const targetUrl =
      process.env.NODE_ENV !== "development" && forwardedHost
        ? `https://${forwardedHost}${next}`
        : `${origin}${next}`;

    const response = NextResponse.redirect(targetUrl);
    response.cookies.delete(OAUTH_STATE_COOKIE);
    response.cookies.set(SESSION_COOKIE, jwt, sessionCookieOptions());
    return response;
  } catch {
    return NextResponse.redirect(`${origin}/login?error=oauth_failed`);
  }
}
