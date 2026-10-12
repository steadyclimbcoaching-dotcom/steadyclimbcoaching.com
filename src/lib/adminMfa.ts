import { and, eq, like, lt, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { integrationSettings } from "@/lib/db/schema";
import { decryptSecret, encryptSecret, hashBackupCode, looksLikeBackupCode, type MfaRole } from "@/lib/mfaCrypto";
import { verifyTotp } from "@/lib/totp";

// Storage side of the admin login's second step. Enrollments and failure
// counters live in integration_settings (key/value text) — no schema change.
//   mfa:<role>              {secret (encrypted), backup (hashes), lastStep, enrolledAt}
//   login_fail:ip:<ip>      {count, first}  — wrong passwords AND wrong codes
//   login_fail:role:<role>  {count, first}  — wrong codes for that login, any IP

interface StoredEnrollment {
  secret: string;
  backup: string[];
  lastStep: number;
  enrolledAt: string;
}

const enrollmentKey = (role: MfaRole) => `mfa:${role}`;

async function readEnrollment(role: MfaRole): Promise<{ raw: string; data: StoredEnrollment } | null> {
  const [row] = await db.select().from(integrationSettings).where(eq(integrationSettings.key, enrollmentKey(role)));
  if (!row) return null;
  try {
    return { raw: row.value, data: JSON.parse(row.value) as StoredEnrollment };
  } catch {
    return null;
  }
}

export async function isEnrolled(role: MfaRole): Promise<boolean> {
  return (await readEnrollment(role)) !== null;
}

export async function enrollmentStatus(): Promise<Record<MfaRole, { enrolledAt: string; backupLeft: number } | null>> {
  const [client, agency] = await Promise.all([readEnrollment("client"), readEnrollment("agency")]);
  const view = (e: Awaited<ReturnType<typeof readEnrollment>>) =>
    e ? { enrolledAt: e.data.enrolledAt, backupLeft: e.data.backup.length } : null;
  return { client: view(client), agency: view(agency) };
}

/** Confirms setup: stores the secret (encrypted) and the backup codes (hashed). */
export async function saveEnrollment(role: MfaRole, secret: string, backupCodes: string[], usedStep: number) {
  const value: StoredEnrollment = {
    secret: encryptSecret(secret),
    backup: backupCodes.map(hashBackupCode),
    lastStep: usedStep,
    enrolledAt: new Date().toISOString(),
  };
  await db
    .insert(integrationSettings)
    .values({ key: enrollmentKey(role), value: JSON.stringify(value) })
    .onConflictDoUpdate({ target: integrationSettings.key, set: { value: JSON.stringify(value), updatedAt: new Date() } });
}

export async function resetEnrollment(role: MfaRole) {
  await db.delete(integrationSettings).where(eq(integrationSettings.key, enrollmentKey(role)));
}

/**
 * Checks a 6-digit code or a backup code and, if it's good, burns it: the
 * TOTP step can't be reused and a backup code is removed. The write is a
 * compare-and-swap on the row's previous value, so two simultaneous
 * sign-ins with the same code can't both succeed.
 */
export async function consumeCode(role: MfaRole, input: string, nowMs = Date.now()): Promise<"totp" | "backup" | null> {
  const current = await readEnrollment(role);
  if (!current) return null;
  const { data } = current;
  const code = input.trim();

  let next: StoredEnrollment | null = null;
  let kind: "totp" | "backup" | null = null;
  if (looksLikeBackupCode(code)) {
    const hash = hashBackupCode(code);
    if (data.backup.includes(hash)) {
      next = { ...data, backup: data.backup.filter((h) => h !== hash) };
      kind = "backup";
    }
  } else {
    const secret = decryptSecret(data.secret);
    const step = secret ? verifyTotp(secret, code.replace(/\s/g, ""), nowMs, data.lastStep) : null;
    if (step !== null) {
      next = { ...data, lastStep: step };
      kind = "totp";
    }
  }
  if (!next || !kind) return null;

  const updated = await db
    .update(integrationSettings)
    .set({ value: JSON.stringify(next), updatedAt: new Date() })
    .where(and(eq(integrationSettings.key, enrollmentKey(role)), eq(integrationSettings.value, current.raw)))
    .returning({ key: integrationSettings.key });
  return updated.length === 1 ? kind : null;
}

// ---- Lockout

export const LOCKOUT = {
  windowMs: 15 * 60_000,
  maxPerIp: 5, // wrong passwords + wrong codes from one address
  maxPerRole: 10, // wrong codes against one login from anywhere
};

const ipKey = (ip: string) => `login_fail:ip:${ip}`;
const roleKey = (role: MfaRole) => `login_fail:role:${role}`;

async function failureCount(key: string, nowMs: number): Promise<number> {
  const [row] = await db.select().from(integrationSettings).where(eq(integrationSettings.key, key));
  if (!row) return 0;
  try {
    const { count, first } = JSON.parse(row.value) as { count: number; first: number };
    return nowMs - first > LOCKOUT.windowMs ? 0 : count;
  } catch {
    return 0;
  }
}

export async function isLockedOut(ip: string, role?: MfaRole, nowMs = Date.now()): Promise<boolean> {
  if ((await failureCount(ipKey(ip), nowMs)) >= LOCKOUT.maxPerIp) return true;
  return role ? (await failureCount(roleKey(role), nowMs)) >= LOCKOUT.maxPerRole : false;
}

// Atomic increment that starts a fresh window once the old one has passed.
async function bump(key: string, nowMs: number) {
  const fresh = JSON.stringify({ count: 1, first: nowMs });
  const windowStart = nowMs - LOCKOUT.windowMs;
  await db.execute(sql`
    INSERT INTO integration_settings (key, value, updated_at)
    VALUES (${key}, ${fresh}, now())
    ON CONFLICT (key) DO UPDATE SET
      value = CASE
        WHEN (integration_settings.value::jsonb->>'first')::bigint < ${windowStart} THEN EXCLUDED.value
        ELSE jsonb_build_object(
          'count', (integration_settings.value::jsonb->>'count')::int + 1,
          'first', (integration_settings.value::jsonb->>'first')::bigint
        )::text
      END,
      updated_at = now()
  `);
}

export async function recordFailure(ip: string, role?: MfaRole, nowMs = Date.now()) {
  await bump(ipKey(ip), nowMs);
  if (role) await bump(roleKey(role), nowMs);
  // Keep the table tidy: counters older than a day are dead weight.
  await db
    .delete(integrationSettings)
    .where(and(like(integrationSettings.key, "login_fail:%"), lt(integrationSettings.updatedAt, new Date(nowMs - 86_400_000))));
}

export async function clearFailures(ip: string, role: MfaRole) {
  await db.delete(integrationSettings).where(eq(integrationSettings.key, ipKey(ip)));
  await db.delete(integrationSettings).where(eq(integrationSettings.key, roleKey(role)));
}

/** Vercel overwrites x-forwarded-for with the real client address. */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}
