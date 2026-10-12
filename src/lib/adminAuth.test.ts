import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { createSessionToken, getSessionRole, isValidSessionToken } from "./adminAuth";

describe("session tokens", () => {
  it("round-trips a client token", () => {
    const token = createSessionToken("client");
    expect(isValidSessionToken(token)).toBe(true);
    expect(getSessionRole(token)).toBe("client");
  });

  it("round-trips an agency token", () => {
    const token = createSessionToken("agency");
    expect(isValidSessionToken(token)).toBe(true);
    expect(getSessionRole(token)).toBe("agency");
  });

  it("rejects a tampered role (signature no longer matches)", () => {
    const token = createSessionToken("client");
    const [, expires, signature] = token.split(".");
    const tampered = `agency.${expires}.${signature}`;
    expect(isValidSessionToken(tampered)).toBe(false);
    expect(getSessionRole(tampered)).toBeNull();
  });

  it("rejects an old-format (pre-role, 2-part) token", () => {
    const oldFormatToken = `${Date.now() + 1000}.somesignature`;
    expect(isValidSessionToken(oldFormatToken)).toBe(false);
    expect(getSessionRole(oldFormatToken)).toBeNull();
  });

  it("rejects a session signed by the pre-MFA login", () => {
    const expires = Date.now() + 60_000;
    const payload = `agency.${expires}`;
    const signature = crypto.createHmac("sha256", process.env.ADMIN_SESSION_SECRET!).update(payload).digest("hex");
    expect(isValidSessionToken(`${payload}.${signature}`)).toBe(false);
  });

  it("rejects an expired token", () => {
    const expires = Date.now() - 1000;
    const payload = `client.${expires}`;
    const signature = crypto
      .createHmac("sha256", process.env.ADMIN_SESSION_SECRET!)
      .update(payload)
      .digest("hex");
    expect(isValidSessionToken(`${payload}.${signature}`)).toBe(false);
    expect(getSessionRole(`${payload}.${signature}`)).toBeNull();
  });
});
