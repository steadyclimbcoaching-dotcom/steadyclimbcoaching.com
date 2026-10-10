import { inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { integrationSettings } from "@/lib/db/schema";
import { PIXEL_FIELDS, mergePixelIds, readPixelIds, type PixelIds, type PixelKey } from "@/lib/marketingPixels";

// Pixel IDs entered in /admin/settings live in the existing key/value
// integration_settings table as "pixel_<platform>" rows. They're public
// identifiers (visible in any page's HTML once loaded), unlike the API
// secrets that stay in env vars.
const rowKey = (k: PixelKey) => `pixel_${k}`;
const ROW_KEYS = PIXEL_FIELDS.map((f) => rowKey(f.key));

export async function getStoredPixelIds(): Promise<Partial<Record<PixelKey, string>>> {
  const rows = await db.select().from(integrationSettings).where(inArray(integrationSettings.key, ROW_KEYS));
  const out: Partial<Record<PixelKey, string>> = {};
  for (const f of PIXEL_FIELDS) {
    const row = rows.find((r) => r.key === rowKey(f.key));
    if (row) out[f.key] = row.value;
  }
  return out;
}

// Empty string = clear that platform (falls back to its env var, if any).
export async function savePixelIds(values: Partial<Record<PixelKey, string>>): Promise<void> {
  await db.transaction(async (tx) => {
    for (const f of PIXEL_FIELDS) {
      if (!(f.key in values)) continue;
      const value = values[f.key]!.trim();
      if (value) {
        await tx
          .insert(integrationSettings)
          .values({ key: rowKey(f.key), value })
          .onConflictDoUpdate({ target: integrationSettings.key, set: { value, updatedAt: new Date() } });
      } else {
        await tx.delete(integrationSettings).where(inArray(integrationSettings.key, [rowKey(f.key)]));
      }
    }
  });
}

export async function getEffectivePixelIds(): Promise<PixelIds> {
  return mergePixelIds(await getStoredPixelIds(), readPixelIds());
}
