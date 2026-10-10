import crypto from "node:crypto";

// Signed "edit your answers" links for the questionnaire. Same stateless
// HMAC pattern as lib/callRequestToken.ts, but with its OWN derived key and
// an explicit purpose field — a free-call booking link (same base secret)
// can never be replayed as an edit link, or vice versa.
export interface QuestionnaireEditPayload {
  purpose: "questionnaire_edit";
  rootId: number; // first version of the response; edits always target the latest in that chain
  email: string;
  exp: number; // unix seconds
}

const VALID_FOR_SECONDS = 60 * 60 * 24 * 90; // 90 days — long enough to cover a coaching block

function key(): string {
  const secret = process.env.BOOKING_LINK_SECRET;
  if (!secret) throw new Error("BOOKING_LINK_SECRET is not set");
  return crypto.createHmac("sha256", secret).update("questionnaire-edit-v1").digest("hex");
}

export function createQuestionnaireEditToken(rootId: number, email: string): string {
  const payload: QuestionnaireEditPayload = {
    purpose: "questionnaire_edit",
    rootId,
    email,
    exp: Math.floor(Date.now() / 1000) + VALID_FOR_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${crypto.createHmac("sha256", key()).update(body).digest("hex")}`;
}

/** Null on any failure — bad signature, wrong purpose, expired. */
export function verifyQuestionnaireEditToken(token: string): QuestionnaireEditPayload | null {
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  let expected: string;
  try {
    expected = crypto.createHmac("sha256", key()).update(body).digest("hex");
  } catch {
    return null;
  }
  try {
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
  } catch {
    return null;
  }
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString()) as QuestionnaireEditPayload;
    if (p.purpose !== "questionnaire_edit" || !Number.isInteger(p.rootId) || typeof p.email !== "string") return null;
    if (typeof p.exp !== "number" || Date.now() / 1000 > p.exp) return null;
    return p;
  } catch {
    return null;
  }
}

export function questionnaireEditPath(rootId: number, email: string): string {
  return `/questionnaire?edit=${encodeURIComponent(createQuestionnaireEditToken(rootId, email))}`;
}
