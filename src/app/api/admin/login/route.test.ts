import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { like } from "drizzle-orm";
import { db } from "@/lib/db";
import { integrationSettings } from "@/lib/db/schema";
import { ADMIN_SESSION_COOKIE, createSessionToken, getSessionRole } from "@/lib/adminAuth";
import { LOCKOUT, isEnrolled } from "@/lib/adminMfa";
import { base32Decode, hotp, timeStep, totpCode } from "@/lib/totp";
import { PENDING_COOKIE } from "./pendingCookie";

const CLIENT_PASSWORD = "test-client-password-123";
const AGENCY_PASSWORD = "test-agency-password-456";
process.env.ADMIN_PASSWORD_HASH = bcrypt.hashSync(CLIENT_PASSWORD, 10);
process.env.AGENCY_PASSWORD_HASH = bcrypt.hashSync(AGENCY_PASSWORD, 10);
let ipCounter = 0;

function request(url: string, init: { body?: unknown; cookie?: string; ip: string; method?: string }) {
  const headers: Record<string, string> = { "Content-Type": "application/json", "x-forwarded-for": init.ip };
  if (init.cookie) headers.cookie = init.cookie;
  return new NextRequest(`http://localhost${url}`, {
    method: init.method ?? "POST",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

const cookieFrom = (res: Response, name: string) =>
  res.headers.getSetCookie().map((c) => c.split(";")[0]).find((c) => c.startsWith(`${name}=`) && c !== `${name}=`);

async function passwordStep(password: string, ip: string) {
  const { POST } = await import("./route");
  const res = await POST(request("/api/admin/login", { body: { password }, ip }));
  return { status: res.status, body: await res.json(), pending: cookieFrom(res, PENDING_COOKIE) };
}

async function verify(code: string, pending: string | undefined, ip: string) {
  const { POST } = await import("./verify/route");
  const res = await POST(request("/api/admin/login/verify", { body: { code }, cookie: pending, ip }));
  return { status: res.status, body: await res.json(), session: cookieFrom(res, ADMIN_SESSION_COOKIE) };
}

async function setupData(pending: string | undefined, ip: string) {
  const { GET } = await import("./setup/route");
  const res = await GET(request("/api/admin/login/setup", { cookie: pending, ip, method: "GET" }));
  return { status: res.status, body: await res.json() };
}

/** Signs in a fresh login all the way through setup; returns its secret. */
async function enroll(password: string, ip: string) {
  const first = await passwordStep(password, ip);
  const setup = await setupData(first.pending, ip);
  const secret = setup.body.secret.replace(/\s/g, "");
  const done = await verify(totpCode(secret, Date.now()), first.pending, ip);
  return { secret, done };
}

beforeEach(async () => {
  await db.delete(integrationSettings).where(like(integrationSettings.key, "mfa:%"));
  await db.delete(integrationSettings).where(like(integrationSettings.key, "login_fail:%"));
  ipCounter += 1;
});

const ip = () => `203.0.113.${ipCounter}`;

describe("admin sign-in with two-step codes", () => {
  it("never issues a session for the password alone", async () => {
    const res = await passwordStep(CLIENT_PASSWORD, ip());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ next: "setup" });
    expect(res.pending).toBeTruthy();
    const { POST } = await import("./route");
    const raw = await POST(request("/api/admin/login", { body: { password: CLIENT_PASSWORD }, ip: ip() }));
    expect(cookieFrom(raw, ADMIN_SESSION_COOKIE)).toBeUndefined();
  });

  it("rejects a wrong password", async () => {
    const res = await passwordStep("not-the-password", ip());
    expect(res.status).toBe(401);
    expect(res.pending).toBeUndefined();
  });

  it("sets up a new login: QR, confirm a code, get 8 backup codes and a session", async () => {
    const first = await passwordStep(AGENCY_PASSWORD, ip());
    const setup = await setupData(first.pending, ip());
    expect(setup.status).toBe(200);
    expect(setup.body.qr).toMatch(/^data:image\/png;base64,/);
    const secret = setup.body.secret.replace(/\s/g, "");
    expect(base32Decode(secret)).toHaveLength(20);

    const wrong = await verify("000000", first.pending, ip());
    expect(wrong.status).toBe(401);
    expect(await isEnrolled("agency")).toBe(false);

    const ok = await verify(totpCode(secret, Date.now()), first.pending, ip());
    expect(ok.status).toBe(200);
    expect(ok.body.backupCodes).toHaveLength(8);
    expect(getSessionRole(ok.session!.split("=")[1])).toBe("agency");
    expect(await isEnrolled("agency")).toBe(true);

    // Stored encrypted and hashed — neither the secret nor a backup code appears in the row.
    const [row] = await db.select().from(integrationSettings).where(like(integrationSettings.key, "mfa:agency"));
    expect(row.value).not.toContain(secret);
    expect(row.value).not.toContain(ok.body.backupCodes[0]);
  });

  it("asks an enrolled login for its code, and a code works only once", async () => {
    const { secret } = await enroll(CLIENT_PASSWORD, ip());

    const second = await passwordStep(CLIENT_PASSWORD, ip());
    expect(second.body).toEqual({ next: "code" });
    const setup = await setupData(second.pending, ip());
    expect(setup.status).toBe(401); // no QR for an enrolled login

    // The setup code's own time step is already used, so take the next one.
    const next = hotp(base32Decode(secret), timeStep(Date.now()) + 1);
    const ok = await verify(next, second.pending, ip());
    expect(ok.status).toBe(200);
    expect(ok.body.backupCodes).toBeUndefined();
    expect(getSessionRole(ok.session!.split("=")[1])).toBe("client");

    const third = await passwordStep(CLIENT_PASSWORD, ip());
    const replay = await verify(next, third.pending, ip());
    expect(replay.status).toBe(401);
  });

  it("accepts each backup code once", async () => {
    const { done } = await enroll(CLIENT_PASSWORD, ip());
    const backup: string = done.body.backupCodes[3];

    const a = await passwordStep(CLIENT_PASSWORD, ip());
    expect((await verify(backup.toUpperCase(), a.pending, ip())).status).toBe(200);

    const b = await passwordStep(CLIENT_PASSWORD, ip());
    expect((await verify(backup, b.pending, ip())).status).toBe(401);
  });

  it("refuses the code step without a valid pending cookie", async () => {
    await enroll(CLIENT_PASSWORD, ip());
    expect((await verify("123456", undefined, ip())).status).toBe(401);
    expect((await verify("123456", `${PENDING_COOKIE}=forged.value`, ip())).status).toBe(401);
  });

  it(`locks an address out after ${LOCKOUT.maxPerIp} wrong passwords`, async () => {
    for (let i = 0; i < LOCKOUT.maxPerIp; i++) {
      expect((await passwordStep("wrong", ip())).status).toBe(401);
    }
    expect((await passwordStep(CLIENT_PASSWORD, ip())).status).toBe(429);
    // A different address is unaffected.
    expect((await passwordStep(CLIENT_PASSWORD, "198.51.100.7")).status).toBe(200);
  });

  it(`locks a login's code step after ${LOCKOUT.maxPerRole} wrong codes from anywhere`, async () => {
    await enroll(AGENCY_PASSWORD, ip());
    for (let i = 0; i < LOCKOUT.maxPerRole; i++) {
      const addr = `192.0.2.${i}`;
      const p = await passwordStep(AGENCY_PASSWORD, addr);
      expect((await verify("000000", p.pending, addr)).status).toBe(401);
    }
    const p = await passwordStep(AGENCY_PASSWORD, "192.0.2.99");
    expect((await verify("000000", p.pending, "192.0.2.99")).status).toBe(429);
  });
});

describe("agency reset of Richard's two-step sign-in", () => {
  async function reset(role: "client" | "agency" | null, body: unknown = { role: "client" }) {
    const { POST } = await import("../settings/mfa/route");
    const cookie = role ? `${ADMIN_SESSION_COOKIE}=${createSessionToken(role)}` : undefined;
    const res = await POST(request("/api/admin/settings/mfa", { body, cookie, ip: ip() }));
    return res.status;
  }

  it("lets the agency reset Richard, and only Richard", async () => {
    await enroll(CLIENT_PASSWORD, ip());
    expect(await reset("client")).toBe(401);
    expect(await reset(null)).toBe(401);
    expect(await reset("agency", { role: "agency" })).toBe(400);
    expect(await isEnrolled("client")).toBe(true);

    expect(await reset("agency")).toBe(200);
    expect(await isEnrolled("client")).toBe(false);
    expect((await passwordStep(CLIENT_PASSWORD, ip())).body).toEqual({ next: "setup" });
  });
});
