import { beforeEach, describe, expect, it } from "vitest";
import { like } from "drizzle-orm";
import { db } from "@/lib/db";
import { integrationSettings } from "@/lib/db/schema";
import { getStoredPixelIds, savePixelIds } from "./pixelSettings";

beforeEach(async () => {
  await db.delete(integrationSettings).where(like(integrationSettings.key, "pixel_%"));
});

describe("pixel settings store", () => {
  it("saves, updates and clears IDs, leaving untouched platforms alone", async () => {
    await savePixelIds({ meta: "123456789012345", gtm: "GTM-AB12CD3" });
    expect(await getStoredPixelIds()).toEqual({ meta: "123456789012345", gtm: "GTM-AB12CD3" });

    // Update one, clear another; tiktok was never mentioned so stays absent.
    await savePixelIds({ meta: "999999999999999", gtm: "" });
    expect(await getStoredPixelIds()).toEqual({ meta: "999999999999999" });
  });
});
