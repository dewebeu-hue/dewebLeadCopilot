import { describe, expect, it } from "vitest";
import { createAuthToken, isAuthConfigured, verifyAuthToken } from "./auth";

describe("internal auth tokens", () => {
  it("verifies signed tokens and rejects tampering", async () => {
    const token = await createAuthToken("secret-123", Date.UTC(2026, 5, 19));

    await expect(verifyAuthToken(token, "secret-123", Date.UTC(2026, 5, 12))).resolves.toBe(true);
    await expect(verifyAuthToken(`${token}x`, "secret-123", Date.UTC(2026, 5, 12))).resolves.toBe(false);
    await expect(verifyAuthToken(token, "wrong-secret", Date.UTC(2026, 5, 12))).resolves.toBe(false);
  });

  it("rejects expired tokens", async () => {
    const token = await createAuthToken("secret-123", Date.UTC(2026, 5, 12));

    await expect(verifyAuthToken(token, "secret-123", Date.UTC(2026, 5, 13))).resolves.toBe(false);
  });

  it("requires a real password and long signing secret", () => {
    expect(isAuthConfigured({ APP_PASSWORD: "password123", APP_AUTH_SECRET: "x".repeat(32) })).toBe(true);
    expect(isAuthConfigured({ APP_PASSWORD: "short", APP_AUTH_SECRET: "x".repeat(32) })).toBe(false);
    expect(isAuthConfigured({ APP_PASSWORD: "password123", APP_AUTH_SECRET: "too-short" })).toBe(false);
  });
});
