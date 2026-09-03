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
