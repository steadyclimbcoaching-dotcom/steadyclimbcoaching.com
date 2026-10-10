import { describe, expect, it, vi } from "vitest";
import { conversionCalls, hasAnyPixel, mergePixelIds, parseConsent, pixelSnippets, readPixelIds } from "./marketingPixels";

describe("readPixelIds", () => {
  it("keeps only IDs that match each platform's format", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const ids = readPixelIds({
      NEXT_PUBLIC_GTM_ID: "GTM-AB12CD3",
      NEXT_PUBLIC_META_PIXEL_ID: "123456789012345",
      NEXT_PUBLIC_MS_UET_TAG_ID: "187000123",
      NEXT_PUBLIC_MS_CLARITY_ID: "abc123xyz",
      NEXT_PUBLIC_X_PIXEL_ID: "o1abc",
      NEXT_PUBLIC_TIKTOK_PIXEL_ID: "C4ABCDEF1234567890",
    });
    expect(Object.keys(ids).sort()).toEqual(["clarity", "gtm", "meta", "tiktok", "uet", "x"]);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("drops a malformed value instead of injecting it into an inline script", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const ids = readPixelIds({ NEXT_PUBLIC_META_PIXEL_ID: "123');alert(1)//", NEXT_PUBLIC_GTM_ID: "  " });
    expect(ids).toEqual({});
    expect(hasAnyPixel(ids)).toBe(false);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it("emits one snippet per configured platform, nothing otherwise", () => {
    expect(pixelSnippets({})).toEqual([]);
    const snippets = pixelSnippets({ meta: "123456789012345", tiktok: "C4ABCDEF1234567890" });
    expect(snippets.map((s) => s.id)).toEqual(["px-meta", "px-tiktok"]);
    expect(snippets[0].code).toContain(`fbq('init',"123456789012345")`);
  });
});

describe("parseConsent", () => {
  it("reads the consent cookie and treats anything else as unset", () => {
    expect(parseConsent("a=1; rp_marketing_consent=granted; b=2")).toBe("granted");
    expect(parseConsent("rp_marketing_consent=denied")).toBe("denied");
    expect(parseConsent("rp_marketing_consent=maybe")).toBe("unset");
    expect(parseConsent("")).toBe("unset");
  });
});

describe("conversionCalls", () => {
  it("maps a paid session to each platform's purchase event with value and dedupe id", () => {
    const c = conversionCalls("checkout_completed", { value: 150, currency: "usd", eventId: "cs_test_1" });
    expect(c.meta).toEqual(["Purchase", { value: 150, currency: "USD" }]);
    expect(c.tiktok[0]).toBe("CompletePayment");
    expect(c.gtm).toMatchObject({ event: "purchase", value: 150, transaction_id: "cs_test_1" });
    expect(c.uet).toEqual(["purchase", { revenue_value: 150, currency: "USD" }]);
  });

  it("maps a confirmed free call to a lead", () => {
    const c = conversionCalls("booking_completed");
    expect(c.meta[0]).toBe("Lead");
    expect(c.gtm.event).toBe("generate_lead");
  });
});

describe("mergePixelIds", () => {
  it("prefers an ID saved in admin Settings, falls back to the env var, and skips invalid saved values", () => {
    const merged = mergePixelIds(
      { meta: "999999999999999", tiktok: "not valid!", gtm: "" },
      { meta: "123456789012345", tiktok: "C4ABCDEF1234567890", gtm: "GTM-ENV1234" },
    );
    expect(merged.meta).toBe("999999999999999");
    expect(merged.tiktok).toBe("C4ABCDEF1234567890");
    expect(merged.gtm).toBe("GTM-ENV1234");
  });
});
