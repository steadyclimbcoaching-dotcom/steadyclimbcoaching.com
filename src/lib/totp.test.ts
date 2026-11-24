import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, generateTotpSecret, hotp, otpauthUri, timeStep, totpCode, verifyTotp } from "./totp";

// RFC 6238 Appendix B (SHA-1): the shared secret is the ASCII string
// "12345678901234567890"; the published codes are 8 digits.
const RFC_KEY = Buffer.from("12345678901234567890");
const RFC_SECRET = base32Encode(RFC_KEY);

describe("totp", () => {
  it("matches the RFC 6238 test vectors", () => {
    const vectors: [number, string][] = [
      [59, "94287082"],
      [1111111109, "07081804"],
      [1234567890, "89005924"],
      [2000000000, "69279037"],
    ];
    for (const [seconds, code] of vectors) {
      expect(hotp(RFC_KEY, Math.floor(seconds / 30), 8)).toBe(code);
      expect(totpCode(RFC_SECRET, seconds * 1000)).toBe(code.slice(-6));
    }
  });

  it("round-trips base32", () => {
    const bytes = Buffer.from([0, 1, 2, 250, 251, 255, 17]);
    expect(base32Decode(base32Encode(bytes))).toEqual(bytes);
    expect(base32Decode(base32Encode(RFC_KEY).toLowerCase())).toEqual(RFC_KEY);
  });

  it("generates 160-bit secrets", () => {
    const secret = generateTotpSecret();
    expect(base32Decode(secret)).toHaveLength(20);
    expect(secret).not.toBe(generateTotpSecret());
  });

  it("accepts one step of clock drift either way, not two", () => {
    const now = 1_700_000_000_000;
    const at = (offsetSteps: number) => totpCode(RFC_SECRET, now + offsetSteps * 30_000);
    expect(verifyTotp(RFC_SECRET, at(0), now)).toBe(timeStep(now));
    expect(verifyTotp(RFC_SECRET, at(-1), now)).toBe(timeStep(now) - 1);
    expect(verifyTotp(RFC_SECRET, at(1), now)).toBe(timeStep(now) + 1);
    expect(verifyTotp(RFC_SECRET, at(2), now)).toBeNull();
    expect(verifyTotp(RFC_SECRET, at(-2), now)).toBeNull();
  });

  it("rejects a code whose step was already used", () => {
    const now = 1_700_000_000_000;
    const code = totpCode(RFC_SECRET, now);
    expect(verifyTotp(RFC_SECRET, code, now, timeStep(now))).toBeNull();
    expect(verifyTotp(RFC_SECRET, code, now, timeStep(now) - 1)).toBe(timeStep(now));
  });

  it("rejects malformed codes", () => {
    const now = 1_700_000_000_000;
    for (const bad of ["", "12345", "1234567", "abcdef", " 123456"]) {
      expect(verifyTotp(RFC_SECRET, bad, now)).toBeNull();
    }
  });

  it("builds an otpauth URI authenticator apps accept", () => {
    const raw = otpauthUri("ABC234", "Agency", "Steady Climb Coaching");
    expect(raw.startsWith("otpauth://totp/Steady%20Climb%20Coaching%3AAgency?")).toBe(true);
    const uri = new URL(raw);
    expect(uri.searchParams.get("secret")).toBe("ABC234");
    expect(uri.searchParams.get("issuer")).toBe("Steady Climb Coaching");
  });
});
