import { NextResponse } from "next/server";
import { authCookieName, authDurationMs, createAuthToken, isAuthConfigured } from "@/lib/auth";

export async function POST(request: Request) {
  if (!isAuthConfigured(process.env)) {
    return NextResponse.json(
      { ok: false, error: "Auth is not configured. Set APP_PASSWORD and APP_AUTH_SECRET." },
      { status: 500 }
    );
  }

  const formData = await request.formData();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/");

  if (password !== process.env.APP_PASSWORD) {
    return NextResponse.redirect(new URL(`/login?error=1&next=${encodeURIComponent(next)}`, request.url), 303);
  }

  const expiresAt = Date.now() + authDurationMs;
  const token = await createAuthToken(process.env.APP_AUTH_SECRET ?? "", expiresAt);
  const response = NextResponse.redirect(new URL(next.startsWith("/") ? next : "/", request.url), 303);
  response.cookies.set({
    name: authCookieName,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt)
  });
  return response;
}
