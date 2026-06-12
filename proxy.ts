import { NextResponse, type NextRequest } from "next/server";
import { authCookieName, isAuthConfigured, verifyAuthToken } from "@/lib/auth";

const publicPrefixes = ["/login", "/api/auth/login", "/api/auth/logout", "/_next", "/icon.svg", "/favicon.ico"];

function isPublicPath(pathname: string): boolean {
  return publicPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  if (!isAuthConfigured(process.env)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("setup", "missing");
    return NextResponse.redirect(loginUrl);
  }

  const token = request.cookies.get(authCookieName)?.value;
  const isValid = await verifyAuthToken(token, process.env.APP_AUTH_SECRET ?? "");

  if (!isValid) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};
