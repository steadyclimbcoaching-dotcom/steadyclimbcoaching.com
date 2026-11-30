import { describe, expect, it } from "vitest";
import { reviseContent } from "./applyClientRevisions";
import { DEFAULT_BIO_CONTENT, DEFAULT_PRICING_CONTENT, DEFAULT_TESTIMONIALS_CONTENT } from "@/lib/sectionDefaults";

describe("reviseContent", () => {
  it("rewrites a field that still holds the old text", () => {
    const r = reviseContent("hero", { headline: "Be who you were meant to be.", ctaLabel: "Start" }, {});
    expect(r.content.headline).toBe("Be who you were meant to be");
    expect(r.changed).toContain("headline");
  });

  it("leaves a field edited in admin alone and reports it", () => {
    const r = reviseContent("hero", { headline: "Richard's own headline" }, {});
    expect(r.content.headline).toBe("Richard's own headline");
    expect(r.skipped).toContain("headline (edited in admin)");
  });

  it("empties a list of placeholder reviews", () => {
    const items = [
      { name: "Ari, 41", quote: "q", beat: "b" },
      { name: "Nina, 47", quote: "q", beat: "b" },
    ];
    const r = reviseContent(
      "testimonials",
      { headline: "Hear it from them.", items },
      DEFAULT_TESTIMONIALS_CONTENT as never,
    );
    expect(r.content.items).toEqual([]);
  });

  it("keeps the review list once it holds a real review", () => {
    const items = [
      { name: "Ari, 41", quote: "q", beat: "b" },
      { name: "A real client", quote: "q", beat: "b" },
    ];
    const r = reviseContent("testimonials", { items }, {});
    expect(r.content.items).toEqual(items);
  });

  it("swaps the old About fields for the new paragraphs", () => {
    const r = reviseContent(
      "bio",
      {
        identityText:
          "I'm a husband, a father to two beautiful girls, and — in whatever time's left over — a hobbyist trader.",
      },
      DEFAULT_BIO_CONTENT as never,
    );
    expect(r.content.paragraphs).toEqual(DEFAULT_BIO_CONTENT.paragraphs);
    expect(r.content).not.toHaveProperty("identityText");
  });

  it("adds the rate list to a pricing row that predates it", () => {
    const r = reviseContent("pricing", {}, DEFAULT_PRICING_CONTENT as never);
    expect(r.content.rates).toEqual(DEFAULT_PRICING_CONTENT.rates);
  });

  it("drops the one-week options but keeps an edited one", () => {
    const rates = [
      { label: "1 session a week", price: "$550/month", detail: "" },
      { label: "1 week, 2 sessions", price: "$270", detail: "" },
      { label: "1 week, 3 sessions", price: "$400", detail: "" },
    ];
    const r = reviseContent("pricing", { rates }, DEFAULT_PRICING_CONTENT as never);
    expect((r.content.rates as unknown[]).map((x) => (x as { label: string }).label)).toEqual([
      "1 session a week",
      "1 week, 3 sessions",
    ]);
    expect(r.content.ratesScope).toBe(DEFAULT_PRICING_CONTENT.ratesScope);
  });

  it("switches the in-person wording to online only", () => {
    const r = reviseContent(
      "pricing",
      {
        ...DEFAULT_PRICING_CONTENT,
        ratesScope: "Virtual coaching rates. In-person training rates available on request.",
      },
      DEFAULT_PRICING_CONTENT as never,
    );
    expect(r.content.ratesScope).toBe("All coaching is online.");
    const bio = reviseContent(
      "bio",
      {
        paragraphs: [
          "I coach a small number of clients, in person in Manhattan and online anywhere, so each one gets my full attention.",
        ],
      },
      DEFAULT_BIO_CONTENT as never,
    );
    expect(bio.content.paragraphs).toEqual([
      "I coach a small number of clients online, wherever they are, so each one gets my full attention.",
    ]);
  });

  it("is a no-op the second time", () => {
    const first = reviseContent("roi_calculator", { headline: "What's another year the same actually cost you?" }, {});
    expect(reviseContent("roi_calculator", first.content, {}).changed).toEqual([]);
  });
});
