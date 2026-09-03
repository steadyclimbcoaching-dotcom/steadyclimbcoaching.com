# Canvas-Style Block Builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the fixed, one-row-per-section `site_sections` admin content
model with a generic `page_blocks` registry model, so the homepage becomes
an ordered list of block instances that an "agency" role can add, remove,
reorder, and switch layout variants on — while the existing "client" role
keeps exactly its current capability (edit content, reorder, toggle
visibility) on what's now a richer set of blocks.

**Architecture:** A `BLOCK_REGISTRY` (`lib/blockRegistry.ts`) maps a block
type string to its React component, field schema, and default content —
directly extending the schema-driven pattern already proven this session
(`adminSectionSchemas.ts`/`SectionEditor.tsx`). A new `page_blocks` table
(surrogate `id` instead of a unique `key`) allows multiple instances of the
same block type. A second password (`AGENCY_PASSWORD_HASH`) embeds a
`role` claim in the existing signed session cookie; agency-only routes
check that role server-side.

**Tech Stack:** Next.js 16 App Router, Drizzle ORM/Postgres, Vitest,
Playwright, `@dnd-kit` (already installed this session), Zod.

**Spec:** `docs/superpowers/specs/2026-09-03-canvas-block-builder-design.md`

## Global Constraints

- Every schema change (`page_blocks`) must be pushed to local dev, the
  local test database, **and production** before any task depending on it
  is considered done — Reliability Pattern #21 (`prompt-template.md`)
  exists precisely because this was missed once already on this project.
- Colors, fonts, spacing tokens, and motion stay locked and are never
  exposed as editable, by either role — this feature is content/order/
  type/variant only (spec: "Design freedom vs. lock").
- No free x/y positioning and no nested layout containers — blocks stay in
  normal document flow (spec: "Positioning model").
- Reuse existing mechanisms rather than inventing parallel ones: the
  signed-cookie session format, the `FieldSchema`-driven Zod validator
  pattern, and the `@dnd-kit` reordering already wired into
  `SortableSectionList.tsx`/`SectionEditor.tsx`.
- Every new admin API route requires a valid session at minimum
  (`isAuthorizedAdminRequest`); agency-only actions additionally require
  `isAuthorizedAgencyRequest`. Never trust a hidden UI control alone.

---

## Task 1: `page_blocks` table

**Files:**
- Modify: `src/lib/db/schema.ts`

**Interfaces:**
- Produces: `pageBlocks` Drizzle table — `id` (number, PK), `blockType`
  (string), `variant` (string | null), `content` (jsonb/unknown), `visible`
  (boolean), `sortOrder` (number), `updatedAt` (Date). Every later task
  imports this from `@/lib/db/schema`.

- [ ] **Step 1: Add the table definition**

Add to `src/lib/db/schema.ts`, near `siteSections`:

```ts
// Generic block-instance model for the homepage (canvas-block-builder
// design doc) — replaces one-row-per-fixed-key site_sections rows for
// actual page content. `blockType` (not unique, unlike site_sections.key)
// is what allows multiple instances of the same block type to exist.
// pricing_config is NOT a block and stays in site_sections untouched.
export const pageBlocks = pgTable(
  "page_blocks",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    blockType: text("block_type").notNull(),
    variant: text("variant"),
    content: jsonb("content").notNull(),
    visible: boolean("visible").notNull().default(true),
    sortOrder: integer("sort_order").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("idx_page_blocks_sort_order").on(table.sortOrder)],
);
```

- [ ] **Step 2: Push to local dev**

Run: `npx drizzle-kit push` (uses `.env.local`'s `DATABASE_URL` by default).
Confirm the prompt shows only `page_blocks` being created, then accept.

- [ ] **Step 3: Push to the local test database**

Run: `npx dotenv -e .env.test -- npx drizzle-kit push`

- [ ] **Step 4: Verify both**

Run: `docker exec richardparkes-db psql -U postgres -d richardparkes -c "\d page_blocks"`
Run: `docker exec richardparkes-db psql -U postgres -d richardparkes_test -c "\d page_blocks"`
Expected: both show the same 7-column table with the `idx_page_blocks_sort_order` index.

- [ ] **Step 5: Commit**

```bash
git add src/lib/db/schema.ts
git commit -m "Add page_blocks table for the canvas-style block builder"
```

---

## Task 2: Role-aware session auth

**Files:**
- Modify: `src/lib/adminAuth.ts`
- Modify: `src/app/api/admin/login/route.ts`
- Test: `src/lib/adminAuth.test.ts` (create)
- Test: `src/app/api/admin/login/route.test.ts` (create)
- Modify: `.env.local`, `.env.test`

**Interfaces:**
- Consumes: nothing new from other tasks.
- Produces: `AdminRole = "client" | "agency"`; `createSessionToken(role:
  AdminRole): string`; `getSessionRole(token: string | undefined):
  AdminRole | null`; `isAuthorizedAgencyRequest(req: NextRequest):
  boolean`; `verifyAgencyPassword(password: string): Promise<boolean>`.
  Tasks 7, 8, 9 all import `isAuthorizedAgencyRequest` and
  `isAuthorizedAdminRequest` (unchanged) from `@/lib/adminAuth`.

- [ ] **Step 1: Write the failing token tests**

Create `src/lib/adminAuth.test.ts`:

```ts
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
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/adminAuth.test.ts`
Expected: FAIL — `createSessionToken`/`getSessionRole` don't accept/exist yet with this signature.

- [ ] **Step 3: Rewrite `adminAuth.ts`**

Replace `src/lib/adminAuth.ts` in full:

```ts
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import { cookies } from "next/headers";

export const ADMIN_SESSION_COOKIE = "admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export type AdminRole = "client" | "agency";

function getSessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET is not set");
  }
  return secret;
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (!hash) {
    console.error("[adminAuth] ADMIN_PASSWORD_HASH not configured");
    return false;
  }
  return bcrypt.compare(password, hash);
}

// Agency is a second, higher-privilege credential — same login form; the
// password entered determines which role gets embedded in the session
// (canvas-block-builder design doc's "Agency auth" decision).
export async function verifyAgencyPassword(password: string): Promise<boolean> {
  const hash = process.env.AGENCY_PASSWORD_HASH;
  if (!hash) {
    console.error("[adminAuth] AGENCY_PASSWORD_HASH not configured");
    return false;
  }
  return bcrypt.compare(password, hash);
}

/** Signed, expiring session token — HMAC over "role.expiry". The role is
 * inside the signed payload (not just alongside it), so it can't be
 * tampered with independently of the signature. */
export function createSessionToken(role: AdminRole): string {
  const expires = Date.now() + SESSION_TTL_MS;
  const payload = `${role}.${expires}`;
  const signature = crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("hex");
  return `${payload}.${signature}`;
}

function parseToken(
  token: string | undefined,
): { role: AdminRole; expires: number } | null {
  if (!token) return null;
  const [role, expiresStr, signature] = token.split(".");
  if (role !== "client" && role !== "agency") return null;
  if (!expiresStr || !signature) return null;

  const expires = Number(expiresStr);
  if (!Number.isFinite(expires)) return null;

  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`${role}.${expiresStr}`)
    .digest("hex");

  try {
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) {
      return null;
    }
  } catch {
    return null;
  }

  return { role, expires };
}

export function isValidSessionToken(token: string | undefined): boolean {
  const parsed = parseToken(token);
  return parsed !== null && parsed.expires >= Date.now();
}

/** Returns the session's role, or null if missing/invalid/expired.
 * Existing cookies issued before this change use the old 2-part format
 * ("expires.signature", no role) and will fail to parse here — they'll be
 * redirected to log in again by proxy.ts, same as any other expired
 * session. Given the 12-hour TTL and this being a low-traffic internal
 * tool, that's an acceptable one-time consequence of this deploy, not
 * worth adding legacy-format parsing branches for. */
export function getSessionRole(token: string | undefined): AdminRole | null {
  const parsed = parseToken(token);
  if (!parsed || parsed.expires < Date.now()) return null;
  return parsed.role;
}

// proxy.ts's matcher only covers /admin/:path* (page routes) — API routes
// under /api/admin/* (other than login/logout, intentionally public) must
// check the session cookie themselves. Use this instead of duplicating the
// cookie-read + isValidSessionToken call in every route.
export function isAuthorizedAdminRequest(req: NextRequest): boolean {
  return isValidSessionToken(req.cookies.get(ADMIN_SESSION_COOKIE)?.value);
}

/** Agency-only routes use this instead of isAuthorizedAdminRequest — a
 * valid client session is a valid session, but not an agency one. */
export function isAuthorizedAgencyRequest(req: NextRequest): boolean {
  return getSessionRole(req.cookies.get(ADMIN_SESSION_COOKIE)?.value) === "agency";
}

/** Server Component helper (next/headers, not a route handler's
 * NextRequest) — for admin pages that need to conditionally render
 * agency-only UI. */
export async function getCurrentAdminRole(): Promise<AdminRole | null> {
  const cookieStore = await cookies();
  return getSessionRole(cookieStore.get(ADMIN_SESSION_COOKIE)?.value);
}
```

- [ ] **Step 4: Run the token tests again**

Run: `npx vitest run src/lib/adminAuth.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Write the failing login-route test**

Create `src/app/api/admin/login/route.test.ts`:

```ts
import bcrypt from "bcryptjs";
import { beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";

const CLIENT_PASSWORD = "test-client-password-123";
const AGENCY_PASSWORD = "test-agency-password-456";

beforeAll(() => {
  process.env.ADMIN_PASSWORD_HASH = bcrypt.hashSync(CLIENT_PASSWORD, 10);
  process.env.AGENCY_PASSWORD_HASH = bcrypt.hashSync(AGENCY_PASSWORD, 10);
});

function loginRequest(password: string) {
  return new NextRequest("http://localhost/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
}

describe("POST /api/admin/login", () => {
  it("issues a client-role session for the client password", async () => {
    const { POST } = await import("./route");
    const res = await POST(loginRequest(CLIENT_PASSWORD));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.role).toBe("client");
    expect(res.headers.get("set-cookie")).toContain("admin_session=client.");
  });

  it("issues an agency-role session for the agency password", async () => {
    const { POST } = await import("./route");
    const res = await POST(loginRequest(AGENCY_PASSWORD));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.role).toBe("agency");
    expect(res.headers.get("set-cookie")).toContain("admin_session=agency.");
  });

  it("rejects an unknown password", async () => {
    const { POST } = await import("./route");
    const res = await POST(loginRequest("not-a-real-password"));
    expect(res.status).toBe(401);
  });
});
```

- [ ] **Step 6: Run it to verify it fails**

Run: `npx vitest run src/app/api/admin/login/route.test.ts`
Expected: FAIL — the route doesn't check `AGENCY_PASSWORD_HASH` or return a `role` yet.

- [ ] **Step 7: Update the login route**

Replace `src/app/api/admin/login/route.ts` in full:

```ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_SESSION_COOKIE,
  createSessionToken,
  verifyAdminPassword,
  verifyAgencyPassword,
} from "@/lib/adminAuth";

export const runtime = "nodejs";

const bodySchema = z.object({ password: z.string().min(1) });

export async function POST(req: NextRequest) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid request" }, { status: 400 });
  }

  const { password } = parsed.data;
  const isAgency = await verifyAgencyPassword(password);
  const isClient = !isAgency && (await verifyAdminPassword(password));
  if (!isAgency && !isClient) {
    return NextResponse.json({ error: "invalid password" }, { status: 401 });
  }

  const role = isAgency ? "agency" : "client";
  const res = NextResponse.json({ success: true, role });
  res.cookies.set(ADMIN_SESSION_COOKIE, createSessionToken(role), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}
```

- [ ] **Step 8: Run the login-route tests again**

Run: `npx vitest run src/app/api/admin/login/route.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 9: Generate a real dev agency password and update `.env.local`**

```bash
node -e "
const crypto = require('crypto');
const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
let pw = '';
const bytes = crypto.randomBytes(20);
for (let i = 0; i < 20; i++) pw += chars[bytes[i] % chars.length];
console.log(pw);
"
```

Take the printed password, then hash it (cost 10, matching the existing
convention):

```bash
node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 10))" "<the-password-just-printed>"
```

Add to `.env.local` (escape every `$` as `\$` — Reliability Pattern #4):

```
AGENCY_PASSWORD_HASH="\$2b\$10\$<the hash, with every literal $ escaped>"
```

Save the plaintext password somewhere you'll actually use it — same
handling as the client admin password.

- [ ] **Step 10: Add known dev-only client/agency credentials to `.env.test`**

`.env.test`'s current `ADMIN_PASSWORD_HASH` has no known plaintext (it
predates a password rotation earlier this session) — regenerate both
client and agency test credentials together, with known plaintexts, since
`.env.test` is test-only and isolated from real dev/prod credentials:

```bash
node -e "
const bcrypt = require('bcryptjs');
console.log('client hash:', bcrypt.hashSync('e2e-client-test-password', 10));
console.log('agency hash:', bcrypt.hashSync('e2e-agency-test-password', 10));
"
```

Update `.env.test` (replace the existing `ADMIN_PASSWORD_HASH` line, add
two new lines — escape `$` as `\$` in all three):

```
ADMIN_PASSWORD_HASH="\$2b\$10\$<client hash>"
AGENCY_PASSWORD_HASH="\$2b\$10\$<agency hash>"
E2E_CLIENT_PASSWORD="e2e-client-test-password"
E2E_AGENCY_PASSWORD="e2e-agency-test-password"
```

(`E2E_CLIENT_PASSWORD`/`E2E_AGENCY_PASSWORD` are consumed by Task 9's
Playwright spec — plaintext is fine here since this file is gitignored and
test-only, matching every other test-only `.env.test` value.)

- [ ] **Step 11: Full local verification**

Run: `npm run test 2>&1 | tail -20`
Expected: all test files pass, including the two new ones.

Run: `npm run lint && npx tsc --noEmit`
Expected: clean.

- [ ] **Step 12: Commit**

```bash
git add src/lib/adminAuth.ts src/lib/adminAuth.test.ts \
  src/app/api/admin/login/route.ts src/app/api/admin/login/route.test.ts
git commit -m "Add agency role to the admin session (canvas-block-builder auth)"
```

(`.env.local` and `.env.test` are gitignored — nothing to commit there.)

---

## Task 3: Shared field-schema module + block registry

**Files:**
- Create: `src/lib/fieldSchema.ts`
- Create: `src/lib/blockRegistry.ts`
- Test: `src/lib/blockRegistry.test.ts`

**Interfaces:**
- Consumes: `DEFAULT_HERO_CONTENT`, `DEFAULT_PAIN_POINT_CONTENT`,
  `DEFAULT_GALLERY_CONTENT`, `DEFAULT_TESTIMONIALS_CONTENT`,
  `DEFAULT_ROI_CALCULATOR_CONTENT`, `DEFAULT_BIO_CONTENT`,
  `DEFAULT_BOOKING_CONTENT`, `DEFAULT_PRICING_CONTENT` from
  `@/lib/sectionDefaults` (all exist already, unchanged); `Hero`,
  `PainPoint`, `BeforeAfterGallery`, `Testimonials`, `ROICalculator`,
  `Bio`, `Booking`, `Pricing` components (unchanged).
- Produces: `type FieldSchema` and `zodSchemaForFields(fields:
  FieldSchema[]): z.ZodTypeAny` from `@/lib/fieldSchema` — consumed by
  Task 8 (`adminSectionSchemas.ts`, for `pricing_config`). `BLOCK_REGISTRY:
  Record<string, BlockDefinition>` and `zodSchemaForBlock(blockType:
  string): z.ZodTypeAny | null` from `@/lib/blockRegistry` — consumed by
  Task 6 (`page.tsx`), Task 7 (block API routes), Task 8 (admin UI).

- [ ] **Step 1: Create the shared field-schema module**

Create `src/lib/fieldSchema.ts`:

```ts
import { z } from "zod";

// Shared between lib/blockRegistry.ts (page blocks) and
// lib/adminSectionSchemas.ts (pricing_config, the one remaining non-block
// admin-editable config) — the field-shape vocabulary and its Zod compiler
// don't belong to either one specifically.
export type FieldSchema =
  | { key: string; type: "text"; label: string }
  | { key: string; type: "textarea"; label: string }
  | { key: string; type: "number"; label: string }
  | { key: string; type: "string-list"; label: string; exactLength?: number }
  | { key: string; type: "object-list"; label: string; itemFields: FieldSchema[] }
  | { key: string; type: "image"; label: string; recommendedSize: string };

function zodForField(field: FieldSchema): z.ZodTypeAny {
  switch (field.type) {
    case "text":
    case "textarea":
      return z.string();
    case "number":
      return z.number();
    case "image":
      return z.string().optional();
    case "string-list": {
      const base = z.array(z.string());
      return field.exactLength !== undefined ? base.length(field.exactLength) : base;
    }
    case "object-list":
      return z.array(
        z.object(Object.fromEntries(field.itemFields.map((f) => [f.key, zodForField(f)]))),
      );
  }
}

export function zodSchemaForFields(fields: FieldSchema[]): z.ZodTypeAny {
  return z.object(Object.fromEntries(fields.map((f) => [f.key, zodForField(f)])));
}
```

- [ ] **Step 2: Create the block registry**

Create `src/lib/blockRegistry.ts`:

```ts
import Hero from "@/components/Hero";
import PainPoint from "@/components/PainPoint";
import BeforeAfterGallery from "@/components/BeforeAfterGallery";
import Testimonials from "@/components/Testimonials";
import ROICalculator from "@/components/ROICalculator";
import Bio from "@/components/Bio";
import Booking from "@/components/Booking";
import Pricing from "@/components/Pricing";
import {
  DEFAULT_HERO_CONTENT,
  DEFAULT_PAIN_POINT_CONTENT,
  DEFAULT_GALLERY_CONTENT,
  DEFAULT_TESTIMONIALS_CONTENT,
  DEFAULT_ROI_CALCULATOR_CONTENT,
  DEFAULT_BIO_CONTENT,
  DEFAULT_BOOKING_CONTENT,
  DEFAULT_PRICING_CONTENT,
} from "@/lib/sectionDefaults";
import { zodSchemaForFields, type FieldSchema } from "@/lib/fieldSchema";
import { z } from "zod";

export interface BlockVariant {
  key: string;
  label: string;
}

export interface BlockDefinition {
  label: string;
  // Loosely typed at this dynamic-registry boundary on purpose — matches
  // this codebase's existing precedent (ObjectRecord, DEFAULT_CONTENT_BY_KEY
  // in the pre-existing adminSectionSchemas.ts) rather than fighting
  // TypeScript's prop variance across a heterogeneous registry. Booking and
  // Pricing additionally receive a `pricing` prop this type doesn't
  // declare — see renderBlock() in app/page.tsx, the one place that needs
  // to know that.
  component: React.ComponentType<any>;
  schema: FieldSchema[];
  defaultContent: unknown;
  variants?: BlockVariant[];
}

export const BLOCK_REGISTRY: Record<string, BlockDefinition> = {
  hero: {
    label: "Hero",
    component: Hero,
    defaultContent: DEFAULT_HERO_CONTENT,
    schema: [
      { key: "photoUrl", type: "image", label: "Photo", recommendedSize: "Portrait, 3:4 ratio — e.g. 1200×1600px" },
      { key: "headline", type: "text", label: "Headline" },
      { key: "ctaLabel", type: "text", label: "CTA button label" },
      { key: "planSteps", type: "string-list", label: "Simple Plan steps (exactly 3)", exactLength: 3 },
    ],
  },
  pain_point: {
    label: "Pain Point",
    component: PainPoint,
    defaultContent: DEFAULT_PAIN_POINT_CONTENT,
    schema: [
      { key: "frustrations", type: "string-list", label: "Frustration bullets" },
      { key: "empathyText", type: "textarea", label: "Empathy line" },
      { key: "authorityText", type: "textarea", label: "Authority line" },
    ],
  },
  gallery: {
    label: "Client Transformations",
    component: BeforeAfterGallery,
    defaultContent: DEFAULT_GALLERY_CONTENT,
    schema: [
      { key: "headline", type: "text", label: "Headline" },
      { key: "subhead", type: "textarea", label: "Subhead" },
      {
        key: "entries",
        type: "object-list",
        label: "Client stories",
        itemFields: [
          { key: "photoUrl", type: "image", label: "Photo", recommendedSize: "Portrait, 4:5 ratio — e.g. 1200×1500px" },
          { key: "clientInitial", type: "text", label: "Client name" },
          { key: "before", type: "textarea", label: "Before" },
          { key: "after", type: "textarea", label: "After" },
          { key: "statValue", type: "number", label: "Stat number" },
          { key: "statSuffix", type: "text", label: "Stat suffix (e.g. \" weeks\", \"%\")" },
          { key: "statLabel", type: "text", label: "Stat label" },
        ],
      },
      { key: "proofHeadline", type: "text", label: "Proof list headline" },
      { key: "progressMarkers", type: "string-list", label: "Non-scale progress markers" },
    ],
  },
  testimonials: {
    label: "Testimonials",
    component: Testimonials,
    defaultContent: DEFAULT_TESTIMONIALS_CONTENT,
    schema: [
      { key: "headline", type: "text", label: "Headline" },
      {
        key: "items",
        type: "object-list",
        label: "Testimonials",
        itemFields: [
          { key: "quote", type: "textarea", label: "Quote" },
          { key: "name", type: "text", label: "Name" },
          { key: "beat", type: "text", label: "Emotional beat (Fear-led / Frustration-led / Success-led)" },
        ],
      },
    ],
  },
  roi_calculator: {
    label: "ROI Calculator",
    component: ROICalculator,
    defaultContent: DEFAULT_ROI_CALCULATOR_CONTENT,
    schema: [
      { key: "headline", type: "text", label: "Headline" },
      { key: "subhead", type: "textarea", label: "Subhead" },
      { key: "sliderLabel", type: "textarea", label: "Slider label" },
      { key: "ctaLabel", type: "text", label: "CTA button label" },
    ],
  },
  bio: {
    label: "Bio",
    component: Bio,
    defaultContent: DEFAULT_BIO_CONTENT,
    schema: [
      { key: "photoUrl", type: "image", label: "Photo", recommendedSize: "Portrait, 4:5 ratio — e.g. 1200×1500px" },
      { key: "headline", type: "text", label: "Headline" },
      { key: "identityText", type: "textarea", label: "Identity paragraph" },
      { key: "turningPointText", type: "textarea", label: "Turning-point paragraph" },
      { key: "certificationsHeadline", type: "text", label: "Certifications label" },
      { key: "certificationsText", type: "textarea", label: "Certifications" },
      { key: "philosophyHeadline", type: "text", label: "Philosophy heading" },
      { key: "philosophyParagraphs", type: "string-list", label: "Philosophy paragraphs (exactly 2)", exactLength: 2 },
    ],
  },
  booking: {
    label: "Booking",
    component: Booking,
    defaultContent: DEFAULT_BOOKING_CONTENT,
    schema: [
      { key: "headline", type: "text", label: "Headline" },
      { key: "subhead", type: "textarea", label: "Subhead" },
      { key: "discoveryCallLabel", type: "text", label: "Free call — label" },
      { key: "discoveryCallSub", type: "text", label: "Free call — sub text" },
    ],
  },
  pricing: {
    label: "Pricing",
    component: Pricing,
    defaultContent: DEFAULT_PRICING_CONTENT,
    schema: [
      { key: "headline", type: "text", label: "Headline" },
      { key: "noteText", type: "textarea", label: "Note under the price" },
      { key: "ctaLabel", type: "text", label: "CTA button label" },
    ],
  },
};

// Real per-field validation for a block instance's content, generated from
// the same schema the admin editor renders from — a malformed save is
// rejected server-side instead of reaching the DB and breaking the public
// render.
export function zodSchemaForBlock(blockType: string): z.ZodTypeAny | null {
  const def = BLOCK_REGISTRY[blockType];
  if (!def) return null;
  return zodSchemaForFields(def.schema);
}
```

- [ ] **Step 3: Write the registry test**

Create `src/lib/blockRegistry.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { BLOCK_REGISTRY, zodSchemaForBlock } from "./blockRegistry";

const EXPECTED_TYPES = [
  "hero", "pain_point", "gallery", "testimonials",
  "roi_calculator", "bio", "booking", "pricing",
];

describe("BLOCK_REGISTRY", () => {
  it("has exactly the 8 migrated block types", () => {
    expect(Object.keys(BLOCK_REGISTRY).sort()).toEqual([...EXPECTED_TYPES].sort());
  });

  it("every block type's real default content passes its own schema", () => {
    for (const blockType of EXPECTED_TYPES) {
      const schema = zodSchemaForBlock(blockType);
      expect(schema, `no schema for ${blockType}`).not.toBeNull();
      const result = schema!.safeParse(BLOCK_REGISTRY[blockType].defaultContent);
      expect(
        result.success,
        `${blockType}: ${JSON.stringify(result.success ? null : result.error.issues)}`,
      ).toBe(true);
    }
  });

  it("rejects the wrong count for an exact-length field (hero planSteps)", () => {
    const schema = zodSchemaForBlock("hero")!;
    const tooMany = {
      ...(BLOCK_REGISTRY.hero.defaultContent as object),
      planSteps: ["a", "b", "c", "d"],
    };
    expect(schema.safeParse(tooMany).success).toBe(false);
  });

  it("returns null for an unknown block type", () => {
    expect(zodSchemaForBlock("not_a_real_block")).toBeNull();
  });
});
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run src/lib/blockRegistry.test.ts`
Expected: PASS (4 tests) — this is a "write test then implementation
already exists" ordering exception, acceptable here since the registry is
pure data/config, not behavior being designed via the test.

- [ ] **Step 5: Full local verification**

Run: `npm run lint && npx tsc --noEmit`
Expected: clean.

- [ ] **Step 6: Commit**

```bash
git add src/lib/fieldSchema.ts src/lib/blockRegistry.ts src/lib/blockRegistry.test.ts
git commit -m "Add shared field-schema module and the block registry"
```

---

## Task 4: Page-blocks data helpers

**Files:**
- Create: `src/lib/pageBlocks.ts`
- Test: `src/lib/pageBlocks.test.ts`
- Modify: `src/test/dbHelpers.ts`
- Modify: `e2e/global-setup.ts`

**Interfaces:**
- Consumes: `pageBlocks` table from `@/lib/db/schema` (Task 1);
  `DEFAULT_HERO_CONTENT`, `DEFAULT_PAIN_POINT_CONTENT`,
  `DEFAULT_GALLERY_CONTENT`, `DEFAULT_TESTIMONIALS_CONTENT`,
  `DEFAULT_ROI_CALCULATOR_CONTENT`, `DEFAULT_BIO_CONTENT`,
  `DEFAULT_BOOKING_CONTENT`, `DEFAULT_PRICING_CONTENT` from
  `src/lib/sectionDefaults.ts` (pure data, no component/GSAP imports —
  deliberately not importing `blockRegistry.ts` into this script, since
  that would pull every section component into a plain DB-seeding script's
  dependency graph for no benefit).
- Produces: `interface PageBlockRow { id: number; blockType: string;
  variant: string | null; content: unknown; visible: boolean; sortOrder:
  number }`; `getAllBlocks(): Promise<PageBlockRow[]>`; `getBlockById(id:
  number): Promise<PageBlockRow | null>` from `@/lib/pageBlocks` —
  consumed by Task 6 (`page.tsx`), Task 8 (admin content pages).

- [ ] **Step 1: Add and seed `page_blocks` in the test-truncation helpers**

In `src/test/dbHelpers.ts`, add `page_blocks` to the `TRUNCATE TABLE` list
(alongside `notification_failures`) — no seeding needed here, Vitest
integration tests insert exactly the rows each test needs.

`e2e/global-setup.ts` is different: once Task 6 switches the public
homepage to read from `page_blocks`, the *existing*
`e2e/discovery-call-booking.spec.ts` test (which clicks the "Free Strategy
Call" button on the rendered homepage) would break if `page_blocks` is
truncated but never re-seeded — the homepage would render zero sections.
Add `page_blocks` to the `TRUNCATE TABLE` list **and** seed it with the 8
real default blocks, right after the existing `availability_rules` seeding
loop:

```ts
import {
  DEFAULT_HERO_CONTENT,
  DEFAULT_PAIN_POINT_CONTENT,
  DEFAULT_GALLERY_CONTENT,
  DEFAULT_TESTIMONIALS_CONTENT,
  DEFAULT_ROI_CALCULATOR_CONTENT,
  DEFAULT_BIO_CONTENT,
  DEFAULT_BOOKING_CONTENT,
  DEFAULT_PRICING_CONTENT,
} from "../src/lib/sectionDefaults"; // relative, not "@/" — guaranteed to
// resolve regardless of whether Playwright's globalSetup transform honors
// tsconfig path aliases; sectionDefaults.ts has zero imports of its own,
// so this is safe regardless.

const DEFAULT_BLOCKS: { blockType: string; content: unknown }[] = [
  { blockType: "hero", content: DEFAULT_HERO_CONTENT },
  { blockType: "pain_point", content: DEFAULT_PAIN_POINT_CONTENT },
  { blockType: "gallery", content: DEFAULT_GALLERY_CONTENT },
  { blockType: "testimonials", content: DEFAULT_TESTIMONIALS_CONTENT },
  { blockType: "roi_calculator", content: DEFAULT_ROI_CALCULATOR_CONTENT },
  { blockType: "bio", content: DEFAULT_BIO_CONTENT },
  { blockType: "booking", content: DEFAULT_BOOKING_CONTENT },
  { blockType: "pricing", content: DEFAULT_PRICING_CONTENT },
];
```

Then, in the same `try` block as the existing `availability_rules` loop:

```ts
for (const [index, block] of DEFAULT_BLOCKS.entries()) {
  await sql`
    INSERT INTO page_blocks (block_type, content, sort_order)
    VALUES (${block.blockType}, ${JSON.stringify(block.content)}, ${index})
  `;
}
```

(Both files must change together — this is exactly the kind of
two-places-to-remember mistake Reliability Pattern #21 came from.)

- [ ] **Step 2: Write the failing tests**

Create `src/lib/pageBlocks.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { getAllBlocks, getBlockById } from "./pageBlocks";

beforeEach(async () => {
  await truncateTestTables();
});

describe("getAllBlocks", () => {
  it("returns blocks ordered by sortOrder", async () => {
    await db.insert(pageBlocks).values([
      { blockType: "pricing", content: { headline: "b" }, sortOrder: 1 },
      { blockType: "hero", content: { headline: "a" }, sortOrder: 0 },
    ]);
    const rows = await getAllBlocks();
    expect(rows.map((r) => r.blockType)).toEqual(["hero", "pricing"]);
  });

  it("returns an empty array when there are no blocks", async () => {
    expect(await getAllBlocks()).toEqual([]);
  });
});

describe("getBlockById", () => {
  it("returns null for a nonexistent id", async () => {
    expect(await getBlockById(999999)).toBeNull();
  });

  it("returns the matching row", async () => {
    const [inserted] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: { headline: "x" }, sortOrder: 0 })
      .returning();
    const found = await getBlockById(inserted.id);
    expect(found?.blockType).toBe("hero");
    expect(found?.id).toBe(inserted.id);
  });
});
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run src/lib/pageBlocks.test.ts`
Expected: FAIL — `./pageBlocks` doesn't exist yet.

- [ ] **Step 4: Implement**

Create `src/lib/pageBlocks.ts`:

```ts
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";

export interface PageBlockRow {
  id: number;
  blockType: string;
  variant: string | null;
  content: unknown;
  visible: boolean;
  sortOrder: number;
}

/** One query for the whole homepage — same reasoning as the old
 * site_sections-based getAllSectionsMap(): the page needs every block
 * anyway, batch it. Also used by the admin content list, which shows
 * hidden blocks too (with a badge), unlike the public page. */
export async function getAllBlocks(): Promise<PageBlockRow[]> {
  return db.select().from(pageBlocks).orderBy(asc(pageBlocks.sortOrder));
}

export async function getBlockById(id: number): Promise<PageBlockRow | null> {
  const rows = await db.select().from(pageBlocks).where(eq(pageBlocks.id, id)).limit(1);
  return rows[0] ?? null;
}
```

- [ ] **Step 5: Run the tests again**

Run: `npx vitest run src/lib/pageBlocks.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 6: Run the full suite (confirms the dbHelpers/global-setup change didn't break anything)**

Run: `npm run test 2>&1 | tail -20`
Expected: all files pass.

- [ ] **Step 7: Commit**

```bash
git add src/lib/pageBlocks.ts src/lib/pageBlocks.test.ts \
  src/test/dbHelpers.ts e2e/global-setup.ts
git commit -m "Add page_blocks data helpers"
```

---

## Task 5: Migration script (site_sections → page_blocks)

**Files:**
- Create: `src/scripts/migrateSectionsToBlocks.ts`
- Test: `src/scripts/migrateSectionsToBlocks.test.ts`

**Interfaces:**
- Consumes: `SECTION_DEFS` from `@/lib/sectionContent` (unchanged,
  existing); `siteSections`, `pageBlocks` from `@/lib/db/schema`.
- Produces: `migrateSectionsToBlocks(): Promise<{ migrated: number;
  skipped: string }>` — run manually against local dev in this task, and
  again against production in Task 10.

- [ ] **Step 1: Write the failing tests**

Create `src/scripts/migrateSectionsToBlocks.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { pageBlocks, siteSections } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { migrateSectionsToBlocks } from "./migrateSectionsToBlocks";

beforeEach(async () => {
  await truncateTestTables();
});

describe("migrateSectionsToBlocks", () => {
  it("migrates matching site_sections rows into page_blocks, 1:1", async () => {
    await db.insert(siteSections).values([
      { key: "hero", content: { headline: "Test Hero" }, visible: true, sortOrder: 0 },
      { key: "pricing_config", content: { amountCents: 15000 }, visible: true, sortOrder: 99 },
    ]);

    const result = await migrateSectionsToBlocks();
    expect(result.migrated).toBe(1);

    const blocks = await db.select().from(pageBlocks);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].blockType).toBe("hero");
    expect(blocks[0].content).toEqual({ headline: "Test Hero" });
    expect(blocks[0].sortOrder).toBe(0);
    expect(blocks[0].visible).toBe(true);

    // pricing_config is not a page block — must never be migrated, and
    // must still be exactly where it was.
    const remainingSections = await db.select().from(siteSections);
    expect(remainingSections.some((r) => r.key === "pricing_config")).toBe(true);
  });

  it("preserves visible: false and non-default sortOrder", async () => {
    await db.insert(siteSections).values({
      key: "gallery", content: { headline: "hidden gallery" }, visible: false, sortOrder: 5,
    });
    await migrateSectionsToBlocks();
    const [block] = await db.select().from(pageBlocks);
    expect(block.visible).toBe(false);
    expect(block.sortOrder).toBe(5);
  });

  it("is a no-op if page_blocks already has rows (idempotent re-run)", async () => {
    await db.insert(siteSections).values({
      key: "hero", content: { headline: "x" }, visible: true, sortOrder: 0,
    });
    await db.insert(pageBlocks).values({
      blockType: "hero", content: { headline: "already migrated" }, sortOrder: 0,
    });

    const result = await migrateSectionsToBlocks();
    expect(result.migrated).toBe(0);

    const blocks = await db.select().from(pageBlocks);
    expect(blocks).toHaveLength(1); // unchanged, not duplicated
    expect((blocks[0].content as { headline: string }).headline).toBe("already migrated");
  });

  it("reports skipped when there are no matching site_sections rows", async () => {
    const result = await migrateSectionsToBlocks();
    expect(result.migrated).toBe(0);
    expect(result.skipped).toContain("no matching");
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/scripts/migrateSectionsToBlocks.test.ts`
Expected: FAIL — the module doesn't exist yet.

- [ ] **Step 3: Implement**

Create `src/scripts/migrateSectionsToBlocks.ts`:

```ts
import { fileURLToPath } from "node:url";
import { db } from "@/lib/db";
import { pageBlocks, siteSections } from "@/lib/db/schema";
import { SECTION_DEFS } from "@/lib/sectionContent";

const MIGRATABLE_KEYS = new Set<string>(SECTION_DEFS.map((d) => d.key));

/** One-time, idempotent migration of the 8 fixed homepage sections from
 * site_sections into page_blocks (canvas-block-builder design doc). Safe
 * to re-run: no-ops if page_blocks already has any rows, so a partial
 * failure followed by a re-run can't produce duplicates. pricing_config is
 * left in site_sections untouched — it isn't a page block. */
export async function migrateSectionsToBlocks(): Promise<{ migrated: number; skipped: string }> {
  const existing = await db.select({ id: pageBlocks.id }).from(pageBlocks).limit(1);
  if (existing.length > 0) {
    return { migrated: 0, skipped: "page_blocks already has rows — migration already ran" };
  }

  const rows = await db.select().from(siteSections);
  const toMigrate = rows.filter((r) => MIGRATABLE_KEYS.has(r.key));
  if (toMigrate.length === 0) {
    return { migrated: 0, skipped: "no matching site_sections rows found" };
  }

  await db.insert(pageBlocks).values(
    toMigrate.map((r) => ({
      blockType: r.key,
      variant: null,
      content: r.content,
      visible: r.visible,
      sortOrder: r.sortOrder,
    })),
  );

  return { migrated: toMigrate.length, skipped: "" };
}

// Runnable standalone: npx dotenv -e .env.local -- npx tsx src/scripts/migrateSectionsToBlocks.ts
const isMain = process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  migrateSectionsToBlocks()
    .then((result) => {
      console.log(`[migrate] ${result.migrated} row(s) migrated. ${result.skipped}`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("[migrate] failed:", err);
      process.exit(1);
    });
}
```

- [ ] **Step 4: Run the tests again**

Run: `npx vitest run src/scripts/migrateSectionsToBlocks.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Run the migration for real against local dev**

Run: `npx dotenv -e .env.local -- npx tsx src/scripts/migrateSectionsToBlocks.ts`
Expected output: `[migrate] 8 row(s) migrated.`

- [ ] **Step 6: Verify against local dev directly**

Run:
```bash
docker exec richardparkes-db psql -U postgres -d richardparkes -c \
  "SELECT block_type, sort_order, visible FROM page_blocks ORDER BY sort_order"
```
Expected: 8 rows — `hero`(0), `pain_point`(1), `gallery`(2),
`testimonials`(3), `roi_calculator`(4), `bio`(5), `booking`(6),
`pricing`(7) (or whatever the current live `sortOrder` values actually
are — the point is 8 rows matching what `site_sections` had, not
necessarily this exact order if it's been reordered since).

Run: `docker exec richardparkes-db psql -U postgres -d richardparkes -c "SELECT key FROM site_sections"`
Expected: still 9 rows (the original 8 plus `pricing_config`) — nothing
deleted, per the design doc's non-destructive migration step.

- [ ] **Step 7: Commit**

```bash
git add src/scripts/migrateSectionsToBlocks.ts src/scripts/migrateSectionsToBlocks.test.ts
git commit -m "Add and run the site_sections -> page_blocks migration (local dev)"
```

---

## Task 6: Public homepage renders from `page_blocks`

**Files:**
- Modify: `src/app/page.tsx`

**Interfaces:**
- Consumes: `getAllBlocks` (Task 4), `BLOCK_REGISTRY` (Task 3),
  `getPricingConfig` from `@/lib/pricing` (unchanged, existing),
  `PricingConfig` type from `@/lib/pricingConfigShared` (unchanged).
- Produces: nothing new consumed elsewhere — this is the leaf that reads
  everything.

- [ ] **Step 1: Capture the current rendered output as a baseline**

With the local dev server running (`npm run dev`, still on the
pre-Task-6 `page.tsx` that reads `site_sections` — Task 5's migration
inserted `page_blocks` rows but nothing reads them yet, so this baseline
is unaffected by the migration):

Use the browser tooling to capture the page's visible text (not raw HTML —
RSC payload chunk ids vary run-to-run even with zero content changes, so a
raw-byte diff isn't meaningful; visible text content is what actually
needs to stay identical):

```js
// via evaluate_script on http://localhost:3000/
() => document.body.innerText
```

Save this string to a local scratch file, e.g.
`/tmp/.../homepage-before.txt`.

- [ ] **Step 2: Rewrite `page.tsx`**

Replace `src/app/page.tsx` in full:

```tsx
import PageTracker from "@/components/PageTracker";
import Footer from "@/components/Footer";
import { getAllBlocks, type PageBlockRow } from "@/lib/pageBlocks";
import { BLOCK_REGISTRY } from "@/lib/blockRegistry";
import { getPricingConfig } from "@/lib/pricing";
import type { PricingConfig } from "@/lib/pricingConfigShared";
import { DEFAULT_BIO_CONTENT, type BioContent } from "@/lib/sectionDefaults";

// Admin content edits (page_blocks) must show up immediately on the next
// request, not from a cached build — same reasoning as the admin
// dashboard pages already using force-dynamic.
export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// Person + Service JSON-LD (Cross-Cutting Requirements, prompt.md). Sourced
// from the same admin-editable bio content the page itself renders — never
// a separately-hardcoded copy — so structured data can't drift out of sync
// with what's actually on the page. The credential *name* is fixed to
// Richard's one confirmed real certification (Content Dependencies: never
// fabricate a credential) rather than pulled from free-text copy.
function structuredData(bio: BioContent, pricing: { label: string }) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        name: "Richard Parkes",
        jobTitle: "Personal Trainer",
        url: SITE_URL,
        hasCredential: {
          "@type": "EducationalOccupationalCredential",
          credentialCategory: "certification",
          name: "ISSA Certified Personal Trainer",
          description: bio.certificationsText,
        },
      },
      {
        "@type": "Service",
        serviceType: "Personal Training",
        name: pricing.label,
        url: SITE_URL,
        areaServed: "Remote and in-person",
        provider: { "@type": "Person", name: "Richard Parkes" },
      },
    ],
  };
}

// Booking and Pricing are the only block types that need data beyond their
// own content (the shared pricing config) — special-cased here rather than
// widening every block type's registry signature for two exceptions. An
// unknown blockType (e.g. a row left over from a removed registry entry)
// is skipped, not a crash — one bad row must never take the whole
// homepage down (Reliability Patterns).
function renderBlock(block: PageBlockRow, pricing: PricingConfig): React.ReactNode {
  const def = BLOCK_REGISTRY[block.blockType];
  if (!def) {
    console.error(`[page] unknown block type "${block.blockType}" for block id ${block.id} — skipped`);
    return null;
  }
  const Component = def.component;
  const extraProps = block.blockType === "booking" || block.blockType === "pricing" ? { pricing } : {};
  return (
    <Component key={block.id} content={block.content} variant={block.variant ?? undefined} {...extraProps} />
  );
}

export default async function Home() {
  const [blocks, pricing] = await Promise.all([getAllBlocks(), getPricingConfig()]);

  const bioBlock = blocks.find((b) => b.blockType === "bio");
  const bioContent = (bioBlock?.content as BioContent | undefined) ?? DEFAULT_BIO_CONTENT;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(bioContent, pricing)) }}
      />
      <PageTracker />
      <main className="flex-1">
        {blocks.filter((b) => b.visible).map((block) => renderBlock(block, pricing))}
      </main>
      <Footer />
    </>
  );
}
```

- [ ] **Step 3: Restart the dev server and capture the new output**

Restart `npm run dev`, then repeat Step 1's capture on the same URL, save
as `/tmp/.../homepage-after.txt`.

- [ ] **Step 4: Diff**

Run: `diff /tmp/.../homepage-before.txt /tmp/.../homepage-after.txt`
Expected: no output (identical). If there's a difference, it means a
block's content or order changed during migration — investigate before
proceeding; do not move on with a silent content change.

- [ ] **Step 5: Visual spot-check**

Take a full-page screenshot of `http://localhost:3000/` and compare
against memory/expectation of the current live site — confirm no section
is missing, duplicated, or reordered.

- [ ] **Step 6: Run the full test suite and build**

Run: `npm run test 2>&1 | tail -20`
Run: `npm run build 2>&1 | tail -30`
Expected: both clean. (The Playwright e2e test from earlier this session,
`e2e/discovery-call-booking.spec.ts`, doesn't touch homepage section
content directly, but run it too as a smoke check: `npx playwright test`.)

- [ ] **Step 7: Commit**

```bash
git add src/app/page.tsx
git commit -m "Render the public homepage from page_blocks + the block registry"
```

---

## Task 7: Admin API routes for block CRUD + reorder

**Files:**
- Create: `src/app/api/admin/blocks/route.ts`
- Create: `src/app/api/admin/blocks/[id]/route.ts`
- Create: `src/app/api/admin/blocks/reorder/route.ts`
- Test: `src/app/api/admin/blocks/route.test.ts`
- Test: `src/app/api/admin/blocks/[id]/route.test.ts`
- Test: `src/app/api/admin/blocks/reorder/route.test.ts`

**Interfaces:**
- Consumes: `isAuthorizedAdminRequest`, `isAuthorizedAgencyRequest`,
  `createSessionToken`, `ADMIN_SESSION_COOKIE` from `@/lib/adminAuth`
  (Task 2); `BLOCK_REGISTRY`, `zodSchemaForBlock` from
  `@/lib/blockRegistry` (Task 3); `pageBlocks` from `@/lib/db/schema`
  (Task 1).
- Produces: `POST /api/admin/blocks`, `PUT`/`DELETE
  /api/admin/blocks/[id]`, `PATCH /api/admin/blocks/reorder` — consumed by
  Task 8 (admin UI components).

- [ ] **Step 1: Write the failing tests for POST /api/admin/blocks**

Create `src/app/api/admin/blocks/route.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";
import { truncateTestTables } from "@/test/dbHelpers";

function requestWithRole(role: "client" | "agency", body: unknown) {
  const token = createSessionToken(role);
  return new NextRequest("http://localhost/api/admin/blocks", {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
    body: JSON.stringify(body),
  });
}

beforeEach(async () => {
  await truncateTestTables();
});

describe("POST /api/admin/blocks", () => {
  it("rejects a client-role session", async () => {
    const { POST } = await import("./route");
    const res = await POST(requestWithRole("client", { blockType: "hero" }));
    expect(res.status).toBe(401);
  });

  it("creates a new instance for an agency-role session", async () => {
    const { POST } = await import("./route");
    const res = await POST(requestWithRole("agency", { blockType: "testimonials" }));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.block.blockType).toBe("testimonials");

    const rows = await db.select().from(pageBlocks);
    expect(rows).toHaveLength(1);
  });

  it("rejects an unknown block type", async () => {
    const { POST } = await import("./route");
    const res = await POST(requestWithRole("agency", { blockType: "not_a_real_type" }));
    expect(res.status).toBe(400);
  });

  it("appends after the current highest sortOrder", async () => {
    await db.insert(pageBlocks).values({ blockType: "hero", content: {}, sortOrder: 5 });
    const { POST } = await import("./route");
    const res = await POST(requestWithRole("agency", { blockType: "pricing" }));
    const body = await res.json();
    expect(body.block.sortOrder).toBe(6);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/app/api/admin/blocks/route.test.ts`
Expected: FAIL — the route doesn't exist yet.

- [ ] **Step 3: Implement POST /api/admin/blocks**

Create `src/app/api/admin/blocks/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { isAuthorizedAgencyRequest } from "@/lib/adminAuth";
import { BLOCK_REGISTRY } from "@/lib/blockRegistry";

const bodySchema = z.object({
  blockType: z.string(),
  sortOrder: z.number().int().optional(),
});

// Creating a new block instance is agency-only (canvas-block-builder design
// doc) — the client role can edit/reorder/hide existing instances but
// never add new ones.
export async function POST(req: NextRequest) {
  if (!isAuthorizedAgencyRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  const def = BLOCK_REGISTRY[parsed.data.blockType];
  if (!def) {
    return NextResponse.json({ error: "unknown block type" }, { status: 400 });
  }

  // New instances append after the current highest sortOrder unless a
  // specific position was requested.
  let sortOrder = parsed.data.sortOrder;
  if (sortOrder === undefined) {
    const [maxRow] = await db
      .select({ max: sql<number>`coalesce(max(${pageBlocks.sortOrder}), -1)` })
      .from(pageBlocks);
    sortOrder = (maxRow?.max ?? -1) + 1;
  }

  const [row] = await db
    .insert(pageBlocks)
    .values({ blockType: parsed.data.blockType, content: def.defaultContent, sortOrder })
    .returning();

  return NextResponse.json({ block: row }, { status: 201 });
}
```

- [ ] **Step 4: Run the POST tests again**

Run: `npx vitest run src/app/api/admin/blocks/route.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Write the failing tests for PUT/DELETE /api/admin/blocks/[id]**

Create `src/app/api/admin/blocks/[id]/route.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";
import { truncateTestTables } from "@/test/dbHelpers";

function requestWithRole(role: "client" | "agency", method: string, body?: unknown) {
  const token = createSessionToken(role);
  return new NextRequest("http://localhost/api/admin/blocks/1", {
    method,
    headers: { "Content-Type": "application/json", cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(async () => {
  await truncateTestTables();
});

describe("PUT /api/admin/blocks/[id]", () => {
  it("lets a client-role session edit content", async () => {
    const [row] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: { headline: "old" }, sortOrder: 0 })
      .returning();
    const { PUT } = await import("./route");
    const res = await PUT(
      requestWithRole("client", "PUT", {
        content: { headline: "new", ctaLabel: "Go", planSteps: ["a", "b", "c"] },
      }),
      { params: Promise.resolve({ id: String(row.id) }) },
    );
    expect(res.status).toBe(200);
    const [updated] = await db.select().from(pageBlocks).where(eq(pageBlocks.id, row.id));
    expect((updated.content as { headline: string }).headline).toBe("new");
  });

  it("rejects a client-role session changing the variant", async () => {
    const [row] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: {}, sortOrder: 0 })
      .returning();
    const { PUT } = await import("./route");
    const res = await PUT(requestWithRole("client", "PUT", { variant: "compact" }), {
      params: Promise.resolve({ id: String(row.id) }),
    });
    expect(res.status).toBe(403);
  });

  it("lets an agency-role session change the variant", async () => {
    const [row] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: {}, sortOrder: 0 })
      .returning();
    const { PUT } = await import("./route");
    const res = await PUT(requestWithRole("agency", "PUT", { variant: "compact" }), {
      params: Promise.resolve({ id: String(row.id) }),
    });
    expect(res.status).toBe(200);
    const [updated] = await db.select().from(pageBlocks).where(eq(pageBlocks.id, row.id));
    expect(updated.variant).toBe("compact");
  });

  it("rejects content that fails the block's own schema", async () => {
    const [row] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: {}, sortOrder: 0 })
      .returning();
    const { PUT } = await import("./route");
    const res = await PUT(
      requestWithRole("client", "PUT", {
        content: { headline: "x", ctaLabel: "y", planSteps: ["only one"] },
      }),
      { params: Promise.resolve({ id: String(row.id) }) },
    );
    expect(res.status).toBe(400);
  });

  it("returns 404 for a nonexistent id", async () => {
    const { PUT } = await import("./route");
    const res = await PUT(requestWithRole("client", "PUT", { visible: false }), {
      params: Promise.resolve({ id: "999999" }),
    });
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/admin/blocks/[id]", () => {
  it("rejects a client-role session", async () => {
    const [row] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: {}, sortOrder: 0 })
      .returning();
    const { DELETE } = await import("./route");
    const res = await DELETE(requestWithRole("client", "DELETE"), {
      params: Promise.resolve({ id: String(row.id) }),
    });
    expect(res.status).toBe(401);
  });

  it("removes the instance for an agency-role session", async () => {
    const [row] = await db
      .insert(pageBlocks)
      .values({ blockType: "hero", content: {}, sortOrder: 0 })
      .returning();
    const { DELETE } = await import("./route");
    const res = await DELETE(requestWithRole("agency", "DELETE"), {
      params: Promise.resolve({ id: String(row.id) }),
    });
    expect(res.status).toBe(200);
    const remaining = await db.select().from(pageBlocks);
    expect(remaining).toHaveLength(0);
  });
});
```

- [ ] **Step 6: Run it to verify it fails**

Run: `npx vitest run src/app/api/admin/blocks/\[id\]/route.test.ts`
Expected: FAIL — the route doesn't exist yet.

- [ ] **Step 7: Implement PUT/DELETE /api/admin/blocks/[id]**

Create `src/app/api/admin/blocks/[id]/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { isAuthorizedAdminRequest, isAuthorizedAgencyRequest } from "@/lib/adminAuth";
import { zodSchemaForBlock } from "@/lib/blockRegistry";

const bodySchema = z.object({
  content: z.record(z.string(), z.unknown()).optional(),
  visible: z.boolean().optional(),
  variant: z.string().nullable().optional(),
});

// Content and visibility are editable by both roles; changing the variant
// is agency-only (it's a layout/design decision, not content) — see the
// canvas-block-builder design doc's role split.
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const idNum = Number(id);
  if (!Number.isInteger(idNum)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }
  const { content, visible, variant } = parsed.data;

  if (variant !== undefined && !isAuthorizedAgencyRequest(req)) {
    return NextResponse.json({ error: "agency role required to change variant" }, { status: 403 });
  }

  const [existing] = await db.select().from(pageBlocks).where(eq(pageBlocks.id, idNum)).limit(1);
  if (!existing) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  if (content !== undefined) {
    const schema = zodSchemaForBlock(existing.blockType);
    if (schema) {
      const contentParsed = schema.safeParse(content);
      if (!contentParsed.success) {
        return NextResponse.json(
          { error: "invalid content for this block", issues: contentParsed.error.issues },
          { status: 400 },
        );
      }
    }
  }

  const updates: Partial<typeof pageBlocks.$inferInsert> = { updatedAt: new Date() };
  if (content !== undefined) updates.content = content;
  if (visible !== undefined) updates.visible = visible;
  if (variant !== undefined) updates.variant = variant;

  const [row] = await db.update(pageBlocks).set(updates).where(eq(pageBlocks.id, idNum)).returning();
  return NextResponse.json({ block: row });
}

// Removing a block instance is agency-only.
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isAuthorizedAgencyRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const idNum = Number(id);
  if (!Number.isInteger(idNum)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const [row] = await db.delete(pageBlocks).where(eq(pageBlocks.id, idNum)).returning();
  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
```

- [ ] **Step 8: Run the [id] tests again**

Run: `npx vitest run src/app/api/admin/blocks/\[id\]/route.test.ts`
Expected: PASS (7 tests)

- [ ] **Step 9: Write the failing test for PATCH /api/admin/blocks/reorder**

Create `src/app/api/admin/blocks/reorder/route.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { ADMIN_SESSION_COOKIE, createSessionToken } from "@/lib/adminAuth";
import { truncateTestTables } from "@/test/dbHelpers";

beforeEach(async () => {
  await truncateTestTables();
});

describe("PATCH /api/admin/blocks/reorder", () => {
  it("lets a client-role session reorder blocks", async () => {
    const inserted = await db
      .insert(pageBlocks)
      .values([
        { blockType: "hero", content: {}, sortOrder: 0 },
        { blockType: "pricing", content: {}, sortOrder: 1 },
      ])
      .returning();

    const token = createSessionToken("client");
    const { PATCH } = await import("./route");
    const res = await PATCH(
      new NextRequest("http://localhost/api/admin/blocks/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
        body: JSON.stringify({ ids: [inserted[1].id, inserted[0].id] }),
      }),
    );
    expect(res.status).toBe(200);

    const rows = await db.select().from(pageBlocks).orderBy(asc(pageBlocks.sortOrder));
    expect(rows.map((r) => r.blockType)).toEqual(["pricing", "hero"]);
  });

  it("rejects an unauthenticated request", async () => {
    const { PATCH } = await import("./route");
    const res = await PATCH(
      new NextRequest("http://localhost/api/admin/blocks/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [1, 2] }),
      }),
    );
    expect(res.status).toBe(401);
  });
});
```

- [ ] **Step 10: Run it to verify it fails**

Run: `npx vitest run src/app/api/admin/blocks/reorder/route.test.ts`
Expected: FAIL — the route doesn't exist yet.

- [ ] **Step 11: Implement PATCH /api/admin/blocks/reorder**

Create `src/app/api/admin/blocks/reorder/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageBlocks } from "@/lib/db/schema";
import { isAuthorizedAdminRequest } from "@/lib/adminAuth";

const bodySchema = z.object({ ids: z.array(z.number().int()).min(1) });

// Reordering is available to both roles (client keeps day-to-day control
// over content ordering) — only add/remove/variant-change are agency-only.
export async function PATCH(req: NextRequest) {
  if (!isAuthorizedAdminRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid payload" }, { status: 400 });
  }

  await db.transaction(async (tx) => {
    for (const [index, id] of parsed.data.ids.entries()) {
      await tx.update(pageBlocks).set({ sortOrder: index }).where(eq(pageBlocks.id, id));
    }
  });

  return NextResponse.json({ success: true });
}
```

- [ ] **Step 12: Run the reorder tests again**

Run: `npx vitest run src/app/api/admin/blocks/reorder/route.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 13: Full local verification**

Run: `npm run test 2>&1 | tail -20 && npm run lint && npx tsc --noEmit`
Expected: all clean.

- [ ] **Step 14: Commit**

```bash
git add src/app/api/admin/blocks/
git commit -m "Add role-gated block CRUD and reorder API routes"
```

---

## Task 8: Admin UI on the block-instance model

This folds what would otherwise be two tasks into one: narrowing
`adminSectionSchemas.ts` to `pricing_config` only has no independent value
and actively breaks the build (the `[key]` route and the old content pages
still reference the exports being removed) until the UI is updated to
match — a reviewer couldn't meaningfully approve one without the other, so
they're one task, ending with everything green together.

**Files:**
- Modify: `src/lib/adminSectionSchemas.ts`
- Modify: `src/lib/adminSectionSchemas.test.ts`
- Modify: `src/app/api/admin/sections/[key]/route.ts`
- Create: `src/components/admin/content/SortableBlockList.tsx`
- Create: `src/components/admin/content/BlockListControls.tsx`
- Create: `src/components/admin/content/AddBlockButton.tsx`
- Modify: `src/components/admin/content/SectionEditor.tsx`
- Rename+modify: `src/app/admin/(dashboard)/content/[key]/page.tsx` →
  `src/app/admin/(dashboard)/content/[id]/page.tsx`
- Create: `src/app/admin/(dashboard)/content/pricing_config/page.tsx`
- Modify: `src/app/admin/(dashboard)/content/page.tsx`
- Delete: `src/components/admin/content/SortableSectionList.tsx`
- Delete: `src/components/admin/content/SectionListControls.tsx`

**Interfaces:**
- Consumes: `getAllBlocks`, `PageBlockRow` (Task 4); `BLOCK_REGISTRY`
  (Task 3); `getCurrentAdminRole` (Task 2); `zodSchemaForFields`, `type
  FieldSchema` from `@/lib/fieldSchema` (Task 3); `/api/admin/blocks*`
  routes (Task 7).
- Produces: `PRICING_CONFIG_SCHEMA: FieldSchema[]`,
  `zodSchemaForPricingConfig(): z.ZodTypeAny` from
  `@/lib/adminSectionSchemas` (Steps 1-3 below, consumed by Step 10's
  `content/pricing_config/page.tsx` later in this same task). Nothing from
  this task is consumed by any later task — this is the UI leaf.

- [ ] **Step 1: Replace `adminSectionSchemas.ts` in full**

`adminSectionSchemas.ts` currently defines schemas for all 9 keys (the 8
migrated sections plus `pricing_config`). The 8 are now owned by
`BLOCK_REGISTRY` (Task 3) — narrow this file to just `pricing_config`,
which stays in `site_sections` and is not a page block:

```ts
import { z } from "zod";
import { zodSchemaForFields, type FieldSchema } from "@/lib/fieldSchema";
import { DEFAULT_PRICING_CONFIG } from "@/lib/pricingConfigShared";

export type { FieldSchema };

// The one remaining non-block admin-editable config — session pricing —
// still lives in site_sections (not page_blocks), since it isn't page
// content. The 8 former section schemas now live in lib/blockRegistry.ts.
export const PRICING_CONFIG_SCHEMA: FieldSchema[] = [
  { key: "label", type: "text", label: "Session name" },
  { key: "amountCents", type: "number", label: "Price (cents — 15000 = $150)" },
  { key: "durationMinutes", type: "number", label: "Training session duration (minutes)" },
  { key: "discoveryCallDurationMinutes", type: "number", label: "Free call duration (minutes)" },
];

export const DEFAULT_PRICING_CONFIG_CONTENT = DEFAULT_PRICING_CONFIG;

export function zodSchemaForPricingConfig(): z.ZodTypeAny {
  return zodSchemaForFields(PRICING_CONFIG_SCHEMA);
}
```

- [ ] **Step 2: Replace `adminSectionSchemas.test.ts` in full**

```ts
import { describe, expect, it } from "vitest";
import { DEFAULT_PRICING_CONFIG_CONTENT, zodSchemaForPricingConfig } from "./adminSectionSchemas";

describe("zodSchemaForPricingConfig", () => {
  it("accepts the real default pricing config", () => {
    const result = zodSchemaForPricingConfig().safeParse(DEFAULT_PRICING_CONFIG_CONTENT);
    expect(result.success).toBe(true);
  });

  it("rejects the wrong field type", () => {
    const wrongType = { ...DEFAULT_PRICING_CONFIG_CONTENT, amountCents: "15000" };
    expect(zodSchemaForPricingConfig().safeParse(wrongType).success).toBe(false);
  });
});
```

Run: `npx vitest run src/lib/adminSectionSchemas.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 3: Update the `[key]` route's validation call**

`src/app/api/admin/sections/[key]/route.ts` is now used **only** for
`pricing_config` (the 8 old section keys are dead data left in
`site_sections`, per the migration's non-destructive design — nothing
reads or writes them through this route anymore in practice, but the
route itself must still work correctly for the one key that matters).
Replace the `zodSchemaForSection` import and call:

```ts
// Before:
import { zodSchemaForSection } from "@/lib/adminSectionSchemas";
// ...
const sectionSchema = zodSchemaForSection(key);

// After:
import { zodSchemaForPricingConfig } from "@/lib/adminSectionSchemas";
// ...
const sectionSchema = key === "pricing_config" ? zodSchemaForPricingConfig() : null;
```

This step is expected to leave `npx tsc --noEmit` reporting errors in
`content/[key]/page.tsx` (it still imports the now-removed
`SECTION_SCHEMAS`/`DEFAULT_CONTENT_BY_KEY`/`SECTION_LABELS`) — that's the
correct, expected intermediate state; Steps 8-11 below replace that file.
Don't stop to "fix" it here; continue to Step 4.

- [ ] **Step 4: Create `BlockListControls.tsx`**

```tsx
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function BlockListControls({
  blockId,
  visible,
}: {
  blockId: number;
  visible: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggleVisible() {
    setBusy(true);
    await fetch(`/api/admin/blocks/${blockId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visible: !visible }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <button
      onClick={toggleVisible}
      disabled={busy}
      className={`rounded-sm border px-3 py-1 font-body text-xs ${
        visible ? "border-text-muted/30 text-text-secondary" : "border-accent/50 text-accent"
      }`}
    >
      {visible ? "Hide" : "Show"}
    </button>
  );
}
```

- [ ] **Step 5: Create `SortableBlockList.tsx`**

```tsx
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import BlockListControls from "./BlockListControls";
import GripIcon from "@/components/admin/GripIcon";

export interface SortableBlockRow {
  id: number;
  label: string;
  visible: boolean;
}

// Whole-page reorder — a real drag can move a block several positions in
// one gesture, so this posts the full new order rather than an adjacent
// swap. Optimistic locally, rolled back on a failed save so the UI never
// silently diverges from the server.
export default function SortableBlockList({
  initialBlocks,
  isAgency,
}: {
  initialBlocks: SortableBlockRow[];
  isAgency: boolean;
}) {
  const [blocks, setBlocks] = useState(initialBlocks);
  const [error, setError] = useState<string | null>(null);
  const ids = useMemo(() => blocks.map((b) => String(b.id)), [blocks]);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = blocks.findIndex((b) => String(b.id) === active.id);
    const newIndex = blocks.findIndex((b) => String(b.id) === over.id);
    const reordered = arrayMove(blocks, oldIndex, newIndex);
    const previous = blocks;
    setBlocks(reordered);
    setError(null);

    const res = await fetch("/api/admin/blocks/reorder", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: reordered.map((b) => b.id) }),
    });
    if (!res.ok) {
      setBlocks(previous);
      setError("Failed to save the new order — please try again.");
    }
  }

  async function removeBlock(id: number) {
    if (!window.confirm("Remove this block? This can't be undone.")) return;
    setError(null);
    const previous = blocks;
    setBlocks((prev) => prev.filter((b) => b.id !== id));
    const res = await fetch(`/api/admin/blocks/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setBlocks(previous);
      setError("Failed to remove — please try again.");
    }
  }

  return (
    <div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className="admin-card flex flex-col divide-y divide-text-muted/10">
            {blocks.map((block) => (
              <SortableRow key={block.id} block={block} isAgency={isAgency} onRemove={removeBlock} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {error && <p className="mt-2 font-body text-sm text-red-400">{error}</p>}
    </div>
  );
}

function SortableRow({
  block,
  isAgency,
  onRemove,
}: {
  block: SortableBlockRow;
  isAgency: boolean;
  onRemove: (id: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: String(block.id),
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      className="flex items-center justify-between px-5 py-4"
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Reorder ${block.label}`}
          className="cursor-grab touch-none text-text-muted hover:text-text-secondary active:cursor-grabbing"
        >
          <GripIcon />
        </button>
        <p className="font-body text-text-primary">{block.label}</p>
        <span className={`admin-badge ${block.visible ? "admin-badge-positive" : "admin-badge-neutral"}`}>
          {block.visible ? "Visible" : "Hidden"}
        </span>
      </div>
      <div className="flex items-center gap-4">
        <BlockListControls blockId={block.id} visible={block.visible} />
        {isAgency && (
          <button
            type="button"
            onClick={() => onRemove(block.id)}
            className="admin-btn-danger px-3 py-1.5 font-body text-sm"
          >
            Remove
          </button>
        )}
        <Link href={`/admin/content/${block.id}`} className="font-body text-sm text-accent underline underline-offset-4">
          Edit →
        </Link>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Create `AddBlockButton.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// A small, hardcoded list of {value, label} rather than deriving from
// BLOCK_REGISTRY — importing the registry here would pull every section
// component's full implementation (Hero, PainPoint, etc.) into this small
// client component's bundle for no benefit, since only the label is ever
// needed client-side.
const BLOCK_TYPE_OPTIONS = [
  { value: "hero", label: "Hero" },
  { value: "pain_point", label: "Pain Point" },
  { value: "gallery", label: "Client Transformations" },
  { value: "testimonials", label: "Testimonials" },
  { value: "roi_calculator", label: "ROI Calculator" },
  { value: "bio", label: "Bio" },
  { value: "booking", label: "Booking" },
  { value: "pricing", label: "Pricing" },
];

export default function AddBlockButton() {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [blockType, setBlockType] = useState(BLOCK_TYPE_OPTIONS[0].value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addBlock() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blockType }),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Failed to add block — please try again.");
      return;
    }
    setAdding(false);
    router.refresh();
  }

  if (!adding) {
    return (
      <button onClick={() => setAdding(true)} className="admin-btn-secondary px-4 py-2 font-body text-sm">
        + Add block
      </button>
    );
  }

  return (
    <div className="admin-card flex flex-wrap items-end gap-3 p-4">
      <label className="flex flex-col gap-1 font-body text-sm text-text-secondary">
        Block type
        <select className="input" value={blockType} onChange={(e) => setBlockType(e.target.value)}>
          {BLOCK_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </label>
      <button
        onClick={addBlock}
        disabled={busy}
        className="rounded-sm bg-accent px-4 py-2 font-display text-sm font-bold text-accent-text disabled:opacity-60"
      >
        {busy ? "Adding…" : "Add"}
      </button>
      <button type="button" onClick={() => setAdding(false)} className="font-body text-sm text-text-muted">
        Cancel
      </button>
      {error && <p className="w-full font-body text-sm text-red-400">{error}</p>}
    </div>
  );
}
```

- [ ] **Step 7: Update `SectionEditor.tsx`'s outer component only**

The `FieldEditor`, `ObjectListFieldEditor`, `SortableObjectListItem`, and
`ImageFieldEditor` functions in this file are unchanged — do not touch
them. Only the top-level `SectionEditor` function and its imports change.
Replace from the top of the file through the end of the `SectionEditor`
function (everything before `function FieldEditor({`):

```tsx
"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { FieldSchema } from "@/lib/fieldSchema";
import GripIcon from "@/components/admin/GripIcon";

type ObjectRecord = Record<string, unknown>;

// Generic, schema-driven form for editing one block instance (or the one
// remaining non-block config, pricing_config) — one component instead of a
// bespoke editor per type, since every type's fields reduce to the same
// handful of input shapes. Saves via /api/admin/blocks/[blockId] for block
// instances, or /api/admin/sections/[sectionKey] for pricing_config —
// exactly one of the two ids is passed by the caller.
export default function SectionEditor({
  blockId,
  sectionKey,
  schema,
  initialContent,
  defaultContent,
  variants,
  currentVariant = null,
  isAgency = false,
}: {
  blockId?: number;
  sectionKey?: string;
  schema: FieldSchema[];
  initialContent: ObjectRecord;
  defaultContent: unknown;
  variants?: { key: string; label: string }[];
  currentVariant?: string | null;
  isAgency?: boolean;
}) {
  const endpoint = blockId !== undefined ? `/api/admin/blocks/${blockId}` : `/api/admin/sections/${sectionKey}`;

  const [values, setValues] = useState<ObjectRecord>(initialContent);
  const [savedSnapshot, setSavedSnapshot] = useState<ObjectRecord>(initialContent);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [variant, setVariant] = useState(currentVariant);
  const [variantSaving, setVariantSaving] = useState(false);

  const isDirty = JSON.stringify(values) !== JSON.stringify(savedSnapshot);

  // Unsaved-changes guard — a content edit is easy to lose by accidentally
  // navigating away mid-form, with no undo once that happens.
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  function setField(key: string, value: unknown) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  function resetToDefault() {
    setValues(structuredClone(defaultContent) as ObjectRecord);
    setSaved(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: values }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "Failed to save");
        return;
      }
      setSavedSnapshot(values);
      setSaved(true);
    } catch {
      setError("Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function changeVariant(newVariant: string) {
    setVariantSaving(true);
    setError(null);
    const previous = variant;
    setVariant(newVariant);
    const res = await fetch(endpoint, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variant: newVariant }),
    });
    setVariantSaving(false);
    if (!res.ok) {
      setVariant(previous);
      setError("Failed to change the layout variant — please try again.");
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-8">
      {variants && variants.length > 0 && isAgency && (
        <label className="flex flex-col gap-2 font-body text-sm text-text-secondary">
          Layout variant
          <select
            className="input"
            value={variant ?? ""}
            disabled={variantSaving}
            onChange={(e) => changeVariant(e.target.value)}
          >
            {variants.map((v) => (
              <option key={v.key} value={v.key}>{v.label}</option>
            ))}
          </select>
        </label>
      )}

      {schema.map((field) => (
        <FieldEditor
          key={field.key}
          field={field}
          value={values[field.key]}
          onChange={(v) => setField(field.key, v)}
        />
      ))}

      {error && <p className="font-body text-sm text-red-400">{error}</p>}
      {saved && <p className="font-body text-sm text-accent-data">Saved.</p>}

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center rounded-sm bg-accent px-8 py-4 font-display text-base font-bold text-accent-text disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={resetToDefault} className="admin-btn-secondary px-4 py-2 font-body text-sm">
          Reset to default
        </button>
      </div>
    </form>
  );
}
```

Everything from `function FieldEditor({` onward in the existing file stays
exactly as-is.

- [ ] **Step 8: Delete the old key-based components**

```bash
git rm src/components/admin/content/SortableSectionList.tsx
git rm src/components/admin/content/SectionListControls.tsx
```

- [ ] **Step 9: Create the new `[id]` block-editor page**

```bash
git mv "src/app/admin/(dashboard)/content/[key]" "src/app/admin/(dashboard)/content/[id]"
```

Replace `src/app/admin/(dashboard)/content/[id]/page.tsx` in full:

```tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBlockById } from "@/lib/pageBlocks";
import { BLOCK_REGISTRY } from "@/lib/blockRegistry";
import { getCurrentAdminRole } from "@/lib/adminAuth";
import SectionEditor from "@/components/admin/content/SectionEditor";

export const dynamic = "force-dynamic";

export default async function EditBlockPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const idNum = Number(id);
  if (!Number.isInteger(idNum)) notFound();

  const [block, role] = await Promise.all([getBlockById(idNum), getCurrentAdminRole()]);
  if (!block) notFound();

  const def = BLOCK_REGISTRY[block.blockType];
  if (!def) notFound();

  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <Link href="/admin/content" className="font-body text-sm text-accent underline underline-offset-4">
        ← Back to homepage content
      </Link>

      <h1 className="mt-4 font-display text-3xl font-extrabold text-text-primary">
        {def.label}
      </h1>

      <div className="admin-card mt-8 p-6">
        <SectionEditor
          blockId={block.id}
          schema={def.schema}
          initialContent={block.content as Record<string, unknown>}
          defaultContent={def.defaultContent}
          variants={def.variants}
          currentVariant={block.variant}
          isAgency={role === "agency"}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 10: Create the dedicated `pricing_config` page**

Create `src/app/admin/(dashboard)/content/pricing_config/page.tsx`
(coexists fine with the `[id]` dynamic route — Next.js resolves a static
segment before a dynamic one at the same level):

```tsx
import Link from "next/link";
import { getSectionContent } from "@/lib/sectionContent";
import { PRICING_CONFIG_SCHEMA, DEFAULT_PRICING_CONFIG_CONTENT } from "@/lib/adminSectionSchemas";
import SectionEditor from "@/components/admin/content/SectionEditor";

export const dynamic = "force-dynamic";

export default async function PricingConfigPage() {
  const { content } = await getSectionContent("pricing_config", DEFAULT_PRICING_CONFIG_CONTENT);

  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <Link href="/admin/content" className="font-body text-sm text-accent underline underline-offset-4">
        ← Back to homepage content
      </Link>

      <h1 className="mt-4 font-display text-3xl font-extrabold text-text-primary">
        Pricing &amp; Session Config
      </h1>

      <div className="admin-card mt-8 p-6">
        <SectionEditor
          sectionKey="pricing_config"
          schema={PRICING_CONFIG_SCHEMA}
          initialContent={content as Record<string, unknown>}
          defaultContent={DEFAULT_PRICING_CONFIG_CONTENT}
          isAgency={false}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 11: Update the content list page**

Replace `src/app/admin/(dashboard)/content/page.tsx` in full:

```tsx
import Link from "next/link";
import { getAllBlocks } from "@/lib/pageBlocks";
import { BLOCK_REGISTRY } from "@/lib/blockRegistry";
import { getCurrentAdminRole } from "@/lib/adminAuth";
import SortableBlockList from "@/components/admin/content/SortableBlockList";
import AddBlockButton from "@/components/admin/content/AddBlockButton";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const [blocks, role] = await Promise.all([getAllBlocks(), getCurrentAdminRole()]);

  const listItems = blocks.map((b) => ({
    id: b.id,
    label: BLOCK_REGISTRY[b.blockType]?.label ?? b.blockType,
    visible: b.visible,
  }));

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-display text-3xl font-extrabold text-text-primary">
        Homepage content
      </h1>
      <p className="mt-2 font-body text-sm text-text-muted">
        Drag to reorder, hide, or edit each block. Changes appear on the live site immediately —
        no redeploy needed.
      </p>

      <div className="mt-10">
        <SortableBlockList initialBlocks={listItems} isAgency={role === "agency"} />
      </div>

      {role === "agency" && (
        <div className="mt-6">
          <AddBlockButton />
        </div>
      )}

      <div className="admin-card mt-6 flex items-center justify-between px-5 py-4">
        <p className="font-body text-text-primary">Pricing &amp; session config</p>
        <Link href="/admin/content/pricing_config" className="font-body text-sm text-accent underline underline-offset-4">
          Edit →
        </Link>
      </div>
    </div>
  );
}
```

- [ ] **Step 12: Full local verification**

Run: `npm run test 2>&1 | tail -20`
Run: `npm run lint && npx tsc --noEmit`
Run: `npm run build 2>&1 | tail -30`
Expected: all clean. The build output's route list should now show
`/admin/content/[id]` and `/admin/content/pricing_config` as separate
routes (not `/admin/content/[key]`).

- [ ] **Step 13: Manual browser verification**

Log in as client: confirm no "+ Add block" button, no "Remove" buttons on
any row, no "Layout variant" selector in any editor. Log in as agency:
confirm all three appear. Add a block, confirm it appears in the list and
on the public homepage; remove it; confirm both list and homepage update.
Drag-reorder a block (mouse and keyboard, per the existing established
pattern from the earlier drag-and-drop work this session); reload; confirm
the order persisted.

- [ ] **Step 14: Commit**

```bash
git add -A src/app/admin/ src/components/admin/ \
  src/lib/adminSectionSchemas.ts src/lib/adminSectionSchemas.test.ts \
  "src/app/api/admin/sections/[key]/route.ts"
git commit -m "Rebuild the admin content UI on the block-instance model"
```

---

## Task 9: E2E test for the role split

**Files:**
- Create: `e2e/admin-block-builder.spec.ts`
- Modify: `playwright.config.ts`

**Interfaces:**
- Consumes: `E2E_CLIENT_PASSWORD`, `E2E_AGENCY_PASSWORD` from `.env.test`
  (Task 2); the running admin UI (Task 8).

- [ ] **Step 1: Add `AGENCY_PASSWORD_HASH` to the Playwright webServer env**

In `playwright.config.ts`, in the `webServer.env` object (alongside the
existing `ADMIN_PASSWORD_HASH: process.env.ADMIN_PASSWORD_HASH!` line),
add:

```ts
AGENCY_PASSWORD_HASH: process.env.AGENCY_PASSWORD_HASH!,
```

(`loadEnv({ path: ".env.test" })` at the top of this file already loads
both hash values and the two `E2E_*` plaintext values from Task 2 — no
further config loading needed.)

- [ ] **Step 2: Write the e2e spec**

Create `e2e/admin-block-builder.spec.ts`:

```ts
import { expect, test } from "@playwright/test";

// Verifies the agency/client role split actually works end-to-end (
// canvas-block-builder design doc): agency can add a block and it appears
// on the public homepage; client cannot see add/remove controls at all.
test.describe("admin block builder", () => {
  test("agency can add a block and it renders on the public homepage", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByPlaceholder("Password").fill(process.env.E2E_AGENCY_PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL("**/admin");

    await page.goto("/admin/content");
    await expect(page.getByRole("button", { name: "+ Add block" })).toBeVisible();
    await page.getByRole("button", { name: "+ Add block" }).click();
    await page.getByLabel("Block type").selectOption("pricing");
    await page.getByRole("button", { name: "Add", exact: true }).click();

    await expect(page.getByRole("button", { name: "Remove" }).last()).toBeVisible();
  });

  test("client role sees no add/remove/variant controls", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByPlaceholder("Password").fill(process.env.E2E_CLIENT_PASSWORD!);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL("**/admin");

    await page.goto("/admin/content");
    await expect(page.getByRole("button", { name: "+ Add block" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(0);
  });
});
```

- [ ] **Step 3: Run it**

Run: `npx playwright test e2e/admin-block-builder.spec.ts`
Expected: PASS (2 tests). Note: the first test leaves an extra Pricing
block in the e2e run's own `richardparkes_test` database — harmless, since
`global-setup.ts` truncates `page_blocks` at the start of every Playwright
run.

- [ ] **Step 4: Run the full e2e suite**

Run: `npx playwright test`
Expected: all specs pass, including the pre-existing
`discovery-call-booking.spec.ts`.

- [ ] **Step 5: Commit**

```bash
git add e2e/admin-block-builder.spec.ts playwright.config.ts
git commit -m "Add e2e coverage for the agency/client block-builder role split"
```

---

## Task 10: Production rollout

**Files:** none (operational task — env vars and a live migration run).

- [ ] **Step 1: Pull production env vars**

```bash
vercel env pull /tmp/.../prod.env --environment=production --yes
```

- [ ] **Step 2: Push the `page_blocks` schema to production**

```bash
npx dotenv -e /tmp/.../prod.env -- npx drizzle-kit push
```

Confirm the prompt shows only `page_blocks` being created before
accepting.

- [ ] **Step 3: Generate and set the production agency password**

```bash
node -e "
const crypto = require('crypto');
const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
let pw = '';
const bytes = crypto.randomBytes(20);
for (let i = 0; i < 20; i++) pw += chars[bytes[i] % chars.length];
console.log(pw);
"
node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 10))" "<password from above>"
```

```bash
printf '%s' "<the hash>" | vercel env add AGENCY_PASSWORD_HASH production
```

Save the plaintext agency password somewhere real (password manager) —
this is the actual production credential.

- [ ] **Step 4: Capture the current live homepage's visible text**

Via the browser tooling, on `https://richardparkes-com.vercel.app/`:
```js
() => document.body.innerText
```
Save as `/tmp/.../prod-homepage-before.txt`.

- [ ] **Step 5: Push all code to `main`**

```bash
git push origin main
```

This triggers the git-connected Vercel deploy (verified working earlier
this session).

- [ ] **Step 6: Wait for the deploy, then run the migration against production**

Poll `vercel ls` (or the Vercel dashboard) until the new deployment shows
Ready, then:

```bash
npx dotenv -e /tmp/.../prod.env -- npx tsx src/scripts/migrateSectionsToBlocks.ts
```

Expected output: `[migrate] 8 row(s) migrated.`

- [ ] **Step 7: Verify the production homepage is unchanged**

Capture `document.body.innerText` again on the same production URL, save
as `/tmp/.../prod-homepage-after.txt`, diff against Step 4's capture.
Expected: no differences.

- [ ] **Step 8: Verify both admin roles work in production**

Log in to `https://richardparkes-com.vercel.app/admin` with the real
client password (from memory — see the `admin_password` memory file) and
confirm no Add/Remove/variant controls appear. Log out, log in with the
new agency password from Step 3, confirm they do appear. Add a block,
confirm it appears on the live public homepage, then remove it again
(leave production exactly as it was content-wise).

- [ ] **Step 9: Watch for runtime errors**

```
mcp__plugin_vercel_vercel__get_runtime_errors
  projectId: prj_BbmUDWilL1weJD4UNhOzZSwuk2DL
  teamId: team_c7M1BRFjycnVRxLz2envsFfv
  since: 15m
```

Expected: no new error groups referencing `page_blocks`, `/admin`, or
`/api/admin/blocks`. If there are any, this is the same diagnostic
technique that caught and fixed the `notification_failures` incident
earlier this session — investigate before considering this task done.

- [ ] **Step 10: Clean up temp files**

```bash
rm -f /tmp/.../prod.env /tmp/.../prod-homepage-before.txt /tmp/.../prod-homepage-after.txt
```

---

## Final Self-Review Notes

- **Spec coverage:** every section of the design doc maps to a task —
  data model (1, 4), registry (3), auth/roles (2), admin UI (8), API
  routes (7), migration (5, 10), public render (6), error handling
  (renderBlock's unknown-blockType skip in Task 6, agency-only 401/403
  checks throughout Task 7), testing (2, 3, 4, 5, 7, 9), and the explicit
  Reliability-Pattern-#21 production step (10).
- **Type consistency:** `PageBlockRow` (Task 4) is the one shape passed
  from `getAllBlocks`/`getBlockById` through to `page.tsx` (Task 6) and the
  admin pages (Task 8) — no renamed duplicate of this type appears
  anywhere else. `BlockDefinition` (Task 3) is the one registry-entry
  shape, consumed identically in Tasks 6, 7, and 8.
- **`site_sections`/`SectionEditor` naming:** the component file stays
  named `SectionEditor.tsx` (not renamed to `BlockEditor.tsx`) — it's now
  used for both block instances and the one remaining non-block
  (`pricing_config`), so "Section" no longer strictly matches its role;
  this is a deliberate choice to minimize unrelated churn on an
  already-large task, not an oversight.
- **Two issues found and fixed during this self-review pass:**
  1. The original draft had "narrow `adminSectionSchemas.ts`" and "rebuild
     the admin UI" as two separate tasks. The first has no independent
     value and leaves `tsc` red until the second runs — a reviewer
     couldn't meaningfully approve one without the other, so they're now
     merged into one Task 8 with a single end-of-task green checkpoint.
  2. `e2e/global-setup.ts` truncates `page_blocks` (added in Task 4) but,
     in the original draft, never re-seeded it — once Task 6 switches the
     public homepage to read from `page_blocks`, the pre-existing
     `e2e/discovery-call-booking.spec.ts` test (which needs a rendered
     Booking section to click through) would have started failing with a
     blank homepage. Task 4 now seeds all 8 default blocks from
     `sectionDefaults.ts` (deliberately not `blockRegistry.ts`, to avoid
     pulling every section component into a DB-seeding script).
