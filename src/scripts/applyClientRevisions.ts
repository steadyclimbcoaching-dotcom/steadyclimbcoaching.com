import { fileURLToPath } from "node:url";

// Richard's 11/20/2026 change list, applied to content already saved in the
// database. sectionDefaults.ts only covers a fresh database — the live site
// renders the page_blocks / site_sections rows, so they need the same edits.
//
// Every change is conditional: a field is only rewritten while it still
// holds the exact pre-revision text (or, for the placeholder lists, the
// exact placeholder entries). Anything edited in admin since is left alone
// and reported, so this can never overwrite Richard's own changes. Running
// it twice is a no-op.

type Content = Record<string, unknown>;

export interface Revision {
  content: Content;
  changed: string[];
  skipped: string[];
}

const TEXT_EDITS: Record<string, Record<string, [old: string, next: string]>> = {
  hero: {
    headline: ["Be who you were meant to be.", "Be who you were meant to be"],
    ctaLabel: ["Get Your Free Strategy Call", "Get your free strategy call"],
  },
  gallery: {
    headline: ["Not reel progress — real progress.", "Not reel progress — real progress"],
    subhead: [
      "They walked in lost and stuck. This is what showing up, one step up the hill at a time, turned them into.",
      "They walked in lost and stuck. Showing up, one step at a time, turned them into this.",
    ],
    proofHeadline: ["You won't need the scale to know it's working.", "You won't need the scale to know it's working"],
  },
  testimonials: {
    headline: ["Hear it from them.", "Hear it from them"],
  },
  roi_calculator: {
    headline: [
      "What's another year the same actually cost you?",
      "What would another year of staying the same actually cost you?",
    ],
    ctaLabel: ["Get Your Free Strategy Call", "Get your free strategy call"],
  },
  bio: {
    headline: ["Why I coach.", "Why I coach"],
    certificationsHeadline: ["Certifications & Qualifications", "Certifications & qualifications"],
    philosophyHeadline: ["How every program is built.", "How every program is built"],
  },
  booking: {
    headline: ["Book a Session", "Book a session"],
    discoveryCallLabel: ["Free Strategy Call", "Free strategy call"],
    discoveryCallSub: ["15 min · no pressure", "15-min · no pressure"],
  },
  pricing: {
    headline: ["Become the person you were always meant to be.", "Be who you were meant to be"],
    noteText: [
      "Pick a time that's actually open first — payment is collected when you confirm your slot.",
      "Choose an open time. Payment is collected when you confirm your slot.",
    ],
    // 11/30: coaching is online only.
    ratesScope: ["Virtual coaching rates. In-person training rates available on request.", "All coaching is online."],
  },
  pricing_config: {
    label: ["Build Session", "Single session"],
  },
};

// Single items inside string lists.
const LIST_ITEM_EDITS: Record<string, Record<string, [old: string, next: string][]>> = {
  pain_point: {
    frustrations: [["Doing everything right and still feel stuck?", "Doing everything right and still feeling stuck?"]],
  },
  gallery: {
    progressMarkers: [["The way your clothes fit, changing.", "The way your clothes fit is changing."]],
  },
  // 11/30: coaching is online only.
  bio: {
    paragraphs: [
      [
        "I coach a small number of clients, in person in Manhattan and online anywhere, so each one gets my full attention.",
        "I coach a small number of clients online, wherever they are, so each one gets my full attention.",
      ],
    ],
  },
};

// Placeholder lists to empty — matched on the placeholder names, so a list
// that already holds any real entry is never touched.
const PLACEHOLDER_LISTS: Record<string, { field: string; nameKey: string; names: string[] }> = {
  gallery: { field: "entries", nameKey: "clientInitial", names: ["Ben Rosen", "Katarzyna Wolski", "Tyler Brooks"] },
  testimonials: { field: "items", nameKey: "name", names: ["Ari, 41", "Nina, 47", "Jake, 29"] },
};

// Follow-up review (11/30): drop the one-week options, matched exactly so a
// rate Richard has since edited in admin is kept.
const DROPPED_RATES = [
  { label: "1 week, 2 sessions", price: "$270" },
  { label: "1 week, 3 sessions", price: "$375" },
];

const OLD_IDENTITY_TEXT =
  "I'm a husband, a father to two beautiful girls, and — in whatever time's left over — a hobbyist trader.";
const OLD_TURNING_POINT_TEXT =
  "The reason I coach isn't complicated. Staying healthy was never about how I looked — it was about staying around for my family, not just present, but actually there, at full strength, for a long time. That's the whole philosophy, really: \"This is what it takes.\"";

export function reviseContent(key: string, input: unknown, defaults: Content): Revision {
  const content: Content = structuredClone((input ?? {}) as Content);
  const changed: string[] = [];
  const skipped: string[] = [];

  for (const [field, [oldText, next]] of Object.entries(TEXT_EDITS[key] ?? {})) {
    if (content[field] === next) continue;
    if (content[field] === oldText) {
      content[field] = next;
      changed.push(field);
    } else {
      skipped.push(`${field} (edited in admin)`);
    }
  }

  for (const [field, edits] of Object.entries(LIST_ITEM_EDITS[key] ?? {})) {
    const list = content[field];
    if (!Array.isArray(list)) continue;
    for (const [oldText, next] of edits) {
      const i = list.indexOf(oldText);
      if (i >= 0) {
        list[i] = next;
        changed.push(`${field}[${i}]`);
      } else if (!list.includes(next)) {
        skipped.push(`${field}: "${oldText}" (edited in admin)`);
      }
    }
  }

  const placeholder = PLACEHOLDER_LISTS[key];
  if (placeholder) {
    const list = content[placeholder.field];
    if (Array.isArray(list) && list.length > 0) {
      const allPlaceholders = list.every((item) =>
        placeholder.names.includes(String((item as Content)?.[placeholder.nameKey] ?? "")),
      );
      if (allPlaceholders) {
        content[placeholder.field] = [];
        changed.push(`${placeholder.field} (placeholders removed)`);
      } else {
        skipped.push(`${placeholder.field} (holds non-placeholder entries)`);
      }
    }
  }

  if (key === "bio" && content.paragraphs === undefined) {
    const identityUnchanged = content.identityText === undefined || content.identityText === OLD_IDENTITY_TEXT;
    const turningUnchanged =
      content.turningPointText === undefined || content.turningPointText === OLD_TURNING_POINT_TEXT;
    if (identityUnchanged && turningUnchanged) {
      content.paragraphs = structuredClone(defaults.paragraphs);
      delete content.identityText;
      delete content.turningPointText;
      changed.push("paragraphs (new About text)");
    } else {
      skipped.push("paragraphs (About text edited in admin)");
    }
  }

  if (key === "pricing") {
    for (const field of ["ratesScope", "ratesHeadline", "rates", "ratesNote"]) {
      if (content[field] === undefined) {
        content[field] = structuredClone(defaults[field]);
        changed.push(field);
      }
    }
    if (Array.isArray(content.rates)) {
      const rates = content.rates as Content[];
      const kept = rates.filter((r) => !DROPPED_RATES.some((d) => d.label === r?.label && d.price === r?.price));
      if (kept.length < rates.length) {
        content.rates = kept;
        changed.push(`rates (removed ${rates.length - kept.length} one-week options)`);
      }
    }
  }

  return { content, changed, skipped };
}

async function main() {
  const dryRun = !process.argv.includes("--apply");
  const { db } = await import("@/lib/db");
  const { pageBlocks, siteSections } = await import("@/lib/db/schema");
  const { BLOCK_REGISTRY } = await import("@/lib/blockRegistry");
  const { eq } = await import("drizzle-orm");

  const blocks = await db.select().from(pageBlocks);
  const sections = await db.select().from(siteSections);

  const work = [
    ...blocks.map((b) => ({
      label: `page_blocks #${b.id} (${b.blockType})`,
      key: b.blockType,
      content: b.content,
      defaults: (BLOCK_REGISTRY[b.blockType]?.defaultContent ?? {}) as Content,
      save: (content: Content) => db.update(pageBlocks).set({ content }).where(eq(pageBlocks.id, b.id)),
    })),
    ...sections
      .filter((s) => s.key === "pricing_config")
      .map((s) => ({
        label: "site_sections pricing_config",
        key: s.key,
        content: s.content,
        defaults: {} as Content,
        save: (content: Content) => db.update(siteSections).set({ content }).where(eq(siteSections.key, s.key)),
      })),
  ];

  for (const item of work) {
    const { content, changed, skipped } = reviseContent(item.key, item.content, item.defaults);
    console.log(`${item.label}: ${changed.length ? `change ${changed.join(", ")}` : "nothing to change"}`);
    for (const s of skipped) console.log(`  left alone: ${s}`);
    if (!dryRun && changed.length) await item.save(content);
  }

  console.log(dryRun ? "\nDry run — nothing written. Re-run with --apply to save." : "\nSaved.");
  process.exit(0);
}

// Dry run:  npx dotenv -e .env.local -- npx tsx src/scripts/applyClientRevisions.ts
// Apply:    ... src/scripts/applyClientRevisions.ts --apply
const isMain = process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
