import { describe, expect, it } from "vitest";
import { isDemoModeEnabled, isDemoPersonaKey } from "@/lib/auth/demo";
import { createSessionToken, verifySessionToken } from "@/lib/auth/session";

describe("demo auth", () => {
  it("is disabled unless DEMO_MODE=true", () => {
    expect(isDemoModeEnabled({ DEMO_MODE: "false" })).toBe(false);
    expect(isDemoModeEnabled({ DEMO_MODE: "true" })).toBe(true);
    expect(isDemoModeEnabled({})).toBe(false);
  });

  it("accepts only known personas", () => {
    expect(isDemoPersonaKey("client")).toBe(true);
    expect(isDemoPersonaKey("admin")).toBe(true);
    expect(isDemoPersonaKey("superuser")).toBe(false);
  });
});

describe("session", () => {
  const secret = "test-secret-value-16";

  it("rejects an empty token", () => {
    expect(verifySessionToken(undefined, secret)).toBeNull();
    expect(verifySessionToken("tampered", secret)).toBeNull();
  });

  it("round-trips a valid token", () => {
    const token = createSessionToken({ userId: "u1", authMethod: "DEMO" }, secret);
    const payload = verifySessionToken(token, secret);
    expect(payload?.userId).toBe("u1");
    expect(payload?.authMethod).toBe("DEMO");
  });
});
