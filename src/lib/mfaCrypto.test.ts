import { beforeAll, describe, expect, it } from "vitest";
import {
  PENDING_TTL_MS,
  decryptSecret,
  encryptSecret,
  generateBackupCodes,
  hashBackupCode,
  looksLikeBackupCode,
  signPending,
  verifyPending,
} from "./mfaCrypto";

beforeAll(() => {
  process.env.ADMIN_SESSION_SECRET ??= "test-session-secret";
});

describe("mfaCrypto", () => {
  it("encrypts secrets so they round-trip but can't be read or altered", () => {
    const sealed = encryptSecret("JBSWY3DPEHPK3PXP");
    expect(sealed).not.toContain("JBSWY3DPEHPK3PXP");
    expect(decryptSecret(sealed)).toBe("JBSWY3DPEHPK3PXP");
    expect(encryptSecret("JBSWY3DPEHPK3PXP")).not.toBe(sealed); // fresh IV each time
    const [iv, tag, data] = sealed.split(".");
    const tampered = `${iv}.${tag}.${data.slice(0, -2)}AA`;
    expect(decryptSecret(tampered)).toBeNull();
    expect(decryptSecret("garbage")).toBeNull();
  });

  it("signs pending tokens that expire and can't be forged", () => {
    const now = 1_700_000_000_000;
    const token = signPending({ role: "client", stage: "verify" }, now);
    expect(verifyPending(token, now)).toMatchObject({ role: "client", stage: "verify" });
    expect(verifyPending(token, now + PENDING_TTL_MS + 1)).toBeNull();

    const [body, sig] = token.split(".");
    const forgedBody = Buffer.from(
      JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), role: "agency" }),
    ).toString("base64url");
    expect(verifyPending(`${forgedBody}.${sig}`, now)).toBeNull();
    expect(verifyPending(undefined, now)).toBeNull();
  });

  it("requires a candidate secret on setup tokens", () => {
    const now = 1_700_000_000_000;
    expect(verifyPending(signPending({ role: "agency", stage: "setup" }, now), now)).toBeNull();
    const ok = signPending({ role: "agency", stage: "setup", candidate: encryptSecret("ABC") }, now);
    expect(verifyPending(ok, now)?.candidate).toBeTruthy();
  });

  it("makes 8 distinct, readable backup codes and hashes them case- and dash-insensitively", () => {
    const codes = generateBackupCodes();
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    for (const c of codes) {
      expect(c).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}$/);
      expect(looksLikeBackupCode(c)).toBe(true);
    }
    expect(hashBackupCode("abcd-efgh")).toBe(hashBackupCode(" ABCDEFGH "));
    expect(looksLikeBackupCode("123456")).toBe(false);
  });
});
