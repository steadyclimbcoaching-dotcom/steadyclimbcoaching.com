import crypto from "node:crypto";

// Crypto for the admin login's second step: encrypting stored TOTP
// secrets, signing the short-lived "password OK, code next" token, and
// hashing backup codes. No DB and no "@/" imports, so e2e/global-setup.ts
// can seed enrollments with it too.
//
// Keys are derived from ADMIN_SESSION_SECRET with distinct HKDF labels.
// Rotating that secret therefore also invalidates every enrollment — both
// logins go back through setup on their next sign-in.

export type MfaRole = "client" | "agency";

function derivedKey(label: string): Buffer {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error("ADMIN_SESSION_SECRET is not set");
  return Buffer.from(crypto.hkdfSync("sha256", secret, "admin-mfa", label, 32));
}

/** AES-256-GCM, output "iv.tag.ciphertext" (base64url). */
export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", derivedKey("totp-secret-v1"), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

export function decryptSecret(sealed: string): string | null {
  try {
    const [iv, tag, data] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
    const decipher = crypto.createDecipheriv("aes-256-gcm", derivedKey("totp-secret-v1"), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// ---- Pending sign-in token (cookie between the password and code steps)

export const PENDING_TTL_MS = 5 * 60_000;

export interface PendingLogin {
  purpose: "admin_mfa_pending";
  role: MfaRole;
  stage: "verify" | "setup";
  /** Setup only: the not-yet-confirmed secret, already encrypted. */
  candidate?: string;
  exp: number;
}

export function signPending(p: Omit<PendingLogin, "purpose" | "exp">, nowMs = Date.now()): string {
  const payload: PendingLogin = { purpose: "admin_mfa_pending", ...p, exp: nowMs + PENDING_TTL_MS };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", derivedKey("pending-v1")).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyPending(token: string | undefined, nowMs = Date.now()): PendingLogin | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = crypto.createHmac("sha256", derivedKey("pending-v1")).update(body).digest("base64url");
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString()) as PendingLogin;
    if (p.purpose !== "admin_mfa_pending" || (p.role !== "client" && p.role !== "agency")) return null;
    if (p.stage !== "verify" && p.stage !== "setup") return null;
    if (p.stage === "setup" && typeof p.candidate !== "string") return null;
    if (typeof p.exp !== "number" || nowMs > p.exp) return null;
    return p;
  } catch {
    return null;
  }
}

// ---- Backup codes: 8 one-time codes, "xxxx-xxxx", stored only as hashes

const BACKUP_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o, 1/l/i look-alikes
export const BACKUP_CODE_COUNT = 8;

export function generateBackupCodes(): string[] {
  return Array.from({ length: BACKUP_CODE_COUNT }, () => {
    const chars = Array.from(crypto.randomBytes(8), (b) => BACKUP_ALPHABET[b % BACKUP_ALPHABET.length]).join("");
    return `${chars.slice(0, 4)}-${chars.slice(4)}`;
  });
}

export const normalizeBackupCode = (code: string) => code.toLowerCase().replace(/[^a-z0-9]/g, "");

export function hashBackupCode(code: string): string {
  return crypto.createHmac("sha256", derivedKey("backup-v1")).update(normalizeBackupCode(code)).digest("hex");
}

export const looksLikeBackupCode = (code: string) => normalizeBackupCode(code).length === 8 && !/^\d+$/.test(code.trim());
