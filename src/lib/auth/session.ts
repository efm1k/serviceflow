import { createHmac, timingSafeEqual } from "node:crypto";

export type AuthMethod = "DEMO" | "CREDENTIALS";

export type SessionPayload = {
  userId: string;
  authMethod: AuthMethod;
  iat: number;
  exp: number;
};

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14;

function encode(value: Buffer | string): string {
  return Buffer.from(value).toString("base64url");
}

function sign(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

export function createSessionToken(
  input: { userId: string; authMethod: AuthMethod; now?: Date },
  secret: string,
): string {
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET слишком короткий");
  }
  const now = input.now ?? new Date();
  const payload: SessionPayload = {
    userId: input.userId,
    authMethod: input.authMethod,
    iat: Math.floor(now.getTime() / 1000),
    exp: Math.floor(now.getTime() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = encode(JSON.stringify(payload));
  return `${encoded}.${sign(encoded, secret)}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  secret: string,
  now = new Date(),
): SessionPayload | null {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expected = sign(encoded, secret);
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (typeof payload.userId !== "string" || typeof payload.exp !== "number") {
      return null;
    }
    if (payload.exp < Math.floor(now.getTime() / 1000)) {
      return null;
    }
    if (payload.authMethod !== "DEMO" && payload.authMethod !== "CREDENTIALS") {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export const SESSION_COOKIE = "serviceflow_session";
export { SESSION_TTL_SECONDS };
