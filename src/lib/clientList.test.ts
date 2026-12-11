import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { bookings, checkoutSessions } from "@/lib/db/schema";
import { truncateTestTables } from "@/test/dbHelpers";
import { listClients, parseClientListParams } from "./clientList";

const days = (d: number) => new Date(Date.now() + d * 86_400_000);

async function book(
  name: string,
  startInDays: number,
  type: "training_session" | "discovery_call" = "training_session",
  status = "confirmed",
) {
  const email = `${name.split(" ")[0].toLowerCase()}@example.com`;
  const [b] = await db
    .insert(bookings)
    .values({
      sessionType: type,
      scheduledStart: days(startInDays),
      scheduledEnd: new Date(days(startInDays).getTime() + 3_600_000),
      clientName: name,
      clientEmail: email,
      status,
      createdAt: days(Math.min(startInDays, 0) - 2),
    })
    .returning();
  return b;
}

beforeEach(async () => {
  await truncateTestTables();
  // Ana: trained 6 weeks ago, nothing since. Gone quiet.
  await book("Ana Lopez", -42);
  // Ben: trained 8 weeks ago, but booked again for next week. Fine.
  await book("Ben Ortiz", -56);
  await book("Ben Ortiz", 7);
  // Cara: trained 10 days ago. Not quiet yet.
  await book("Cara Diaz", -10);
  // Dev: call 3 weeks ago, never booked. Gone cold.
  await book("Dev Shah", -21, "discovery_call");
  // Eve: call 2 days ago. Still warm.
  await book("Eve Park", -2, "discovery_call");
  // Finn: trained 90 days ago; a cancelled booking next week doesn't count.
  await book("Finn Moss", -90);
  await book("Finn Moss", 7, "training_session", "cancelled");
  // Revenue, for sorting.
  const g = await book("Gia Rossi", -3);
  await db.insert(checkoutSessions).values({
    stripeCheckoutSessionId: "cs_gia",
    clientEmail: "gia@example.com",
    kind: "one_time_session",
    status: "completed",
    bookingId: g.id,
    amountCents: 30000,
    currency: "usd",
    completedAt: days(-4),
  });
});

const names = async (p: Parameters<typeof listClients>[0]) => (await listClients(p)).rows.map((r) => r.name);

describe("gone quiet and gone cold", () => {
  it("lists clients who trained before with nothing booked for 4+ weeks, quietest first", async () => {
    expect(await names({ segment: "lapsed" })).toEqual(["Finn Moss", "Ana Lopez"]);
  });

  it("lists leads whose call was over a week ago and who never booked", async () => {
    expect(await names({ segment: "cold" })).toEqual(["Dev Shah"]);
  });

  it("counts both for the banner, whatever list is showing", async () => {
    expect((await listClients({ segment: "paying" })).reachOut).toEqual({ lapsed: 2, cold: 1 });
  });
});

describe("sorting", () => {
  it("sorts by revenue, biggest first, and flips on request", async () => {
    const desc = await names({ sort: "revenue" });
    expect(desc[0]).toBe("Gia Rossi");
    const asc = await names({ sort: "revenue", dir: "asc" });
    expect(asc[asc.length - 1]).toBe("Gia Rossi");
  });

  it("sorts names A–Z and keeps people with no next session last either way", async () => {
    expect((await names({ sort: "name" }))[0]).toBe("Ana Lopez");
    expect((await names({ sort: "next" }))[0]).toBe("Ben Ortiz");
    expect((await names({ sort: "next", dir: "desc" }))[0]).toBe("Ben Ortiz");
  });

  it("ignores unknown sort, direction and segment values", () => {
    expect(parseClientListParams({ sort: "drop table", dir: "sideways", segment: "nope" })).toEqual({
      q: undefined,
      segment: undefined,
      sort: "activity",
      dir: "desc",
    });
    expect(parseClientListParams({ segment: "lapsed" })).toMatchObject({ sort: "last", dir: "asc" });
    expect(parseClientListParams({ segment: "lapsed", sort: "revenue" })).toMatchObject({ dir: "desc" });
  });
});
