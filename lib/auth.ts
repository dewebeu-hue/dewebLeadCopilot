export const authCookieName = "deweb_lead_copilot_auth";
export const authDurationMs = 7 * 24 * 60 * 60 * 1000;

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlEncodeText(value: string): string {
  return base64UrlEncode(new TextEncoder().encode(value));
}

function base64UrlDecodeText(value: string): string {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function timingSafeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) {
    return false;
  }
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

async function signPayload(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return base64UrlEncode(new Uint8Array(signature));
}

export async function createAuthToken(secret: string, expiresAt: number): Promise<string> {
  const payload = base64UrlEncodeText(JSON.stringify({ exp: expiresAt }));
  const signature = await signPayload(payload, secret);
  return `${payload}.${signature}`;
}

export async function verifyAuthToken(token: string | undefined | null, secret: string, now = Date.now()): Promise<boolean> {
  if (!token || !secret || !token.includes(".")) {
    return false;
  }

  const [payload, signature] = token.split(".");
  if (!payload || !signature) {
    return false;
  }

  try {
    const expected = await signPayload(payload, secret);
    if (!timingSafeEqual(signature, expected)) {
      return false;
    }
    const parsed = JSON.parse(base64UrlDecodeText(payload)) as { exp?: unknown };
    return typeof parsed.exp === "number" && parsed.exp > now;
  } catch {
    return false;
  }
}

export function isAuthConfigured(env: Record<string, string | undefined>): boolean {
  return Boolean((env.APP_PASSWORD?.trim().length ?? 0) >= 8 && (env.APP_AUTH_SECRET?.trim().length ?? 0) >= 32);
}
