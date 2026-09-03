# Canvas-style block builder — design

**Status:** Approved (brainstorming), pending implementation plan.
**Scope:** richardparkes.com only, this pass. Extracting this into reusable
`prompt-template.md` infrastructure for future client sites is a deliberately
separate, later sub-project — not designed here, so as not to generalize a
pattern that hasn't been proven on a real site yet.

## Problem

The admin wants "canvas-style" page building — but the actual site has a
locked visual identity (`prompt.md`'s Brand Identity: specific fonts,
verified-contrast colors, a deliberate motion system) built precisely to
avoid the generic look most AI-assisted builders produce. A literal
Besigner/Webflow-style free-position canvas would let that discipline be
undone by whoever uses it. This design resolves that tension by scoping
"canvas" down to **free composition, not free positioning** — an agency-only
capability to add, remove, reorder, and duplicate blocks from a curated,
hand-built library — while keeping colors/fonts/motion untouched, and
keeping the client's own editing surface unchanged in spirit (content only).

## Roles

Two roles, one login form:
- **Client** (today's password) — edit block content, reorder blocks, toggle
  visibility. Cannot add, remove, or change a block's type/variant. This is
  materially what `/admin/content` already does today, just backed by a
  different data model.
- **Agency** (new, second password) — everything client can do, plus add a
  new block instance from the registry, remove an instance, and switch a
  block's layout variant (if it declares any).

`AGENCY_PASSWORD_HASH` (new env var) is checked alongside the existing
`ADMIN_PASSWORD_HASH` at `/api/admin/login`; whichever matches determines a
`role: "client" | "agency"` claim carried in the existing signed session
cookie (same signature mechanism as today, one more field). Route handlers
that need agency-only access check the role server-side — hiding the
corresponding UI controls is a UX nicety, not the actual guard.

## Data model

New table `page_blocks` replaces `site_sections` for renderable page content
(`site_sections` keeps its narrower remaining purpose — `pricing_config`,
which is not a page block):

```ts
export const pageBlocks = pgTable("page_blocks", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  blockType: text("block_type").notNull(),   // registry key, e.g. 'hero', 'testimonials'
  variant: text("variant"),                  // optional, block-type-specific
  content: jsonb("content").notNull(),
  visible: boolean("visible").notNull().default(true),
  sortOrder: integer("sort_order").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
```

The shift from `site_sections`: `key` (primary key, exactly one row per
section) becomes `id` (surrogate key) + `blockType` (not unique) — that's
what allows multiple instances of the same block type to exist.

## Block registry

`lib/blockRegistry.ts` unifies what's currently split across
`adminSectionSchemas.ts` (field schemas) and `sectionDefaults.ts`
(types/defaults) into one object per block type:

```ts
interface BlockDefinition<T> {
  label: string;
  component: React.ComponentType<{ content: T; variant?: string }>;
  schema: FieldSchema[];                      // reuses the existing FieldSchema union
  defaultContent: T;
  variants?: { key: string; label: string }[]; // omitted = no variant switcher shown
}

const BLOCK_REGISTRY: Record<string, BlockDefinition<any>> = {
  hero: { label: "Hero", component: Hero, schema: HERO_SCHEMA, defaultContent: DEFAULT_HERO_CONTENT },
  // ... one entry per existing section component
};
```

`page.tsx` fetches `page_blocks` ordered by `sortOrder`, looks each row's
`blockType` up in the registry, and renders `<Component content={row.content}
variant={row.variant} />`. The Hero/Testimonials/etc. components themselves
don't change — they already render from a plain `{ content }` prop.

`lib/sectionContent.ts`'s current key-based helpers (`SECTION_DEFS`,
`getSectionContent`, `getAllSectionRows`, `getAllSectionsMap`) are replaced
by equivalent instance-based helpers over `page_blocks` (e.g.
`getAllBlockRows`, `getBlocksMap`) — same shape, different underlying table
and no more assumption of "one row per key." `SECTION_LABELS` folds into
each `BlockDefinition`'s `label` field rather than staying a parallel map.

## Variants

A block type optionally declares `variants` in its registry entry; its
component receives `variant` as a plain prop and branches internally (e.g.
`variant === "carousel" ? <Carousel/> : <Grid/>`) — a normal conditional
inside an existing component, no new rendering machinery. No block type
needs to declare any variant to ship this design — it's an extensibility
point for later, not something to design per-block now (YAGNI).

## Admin UI

- **Client mode** (`/admin/content`): `SortableSectionList`/`SectionEditor`
  (unchanged components) now list block *instances* instead of fixed
  section keys — content-edit, drag-reorder, visibility toggle, and
  per-instance "Reset to default" (resets to
  `BLOCK_REGISTRY[blockType].defaultContent`) all carry over unchanged in
  spirit.
- **Agency mode**: the same UI gains "+ Add block" (picks a type from the
  registry, inserts a new instance), "Remove instance" (same confirm-first
  pattern already built for object-list entries), and a variant switcher
  where a block type declares one.

## API routes

Replace the fixed-key routes (`api/admin/sections/[key]`, `.../reorder`)
with instance-based ones:
- `POST /api/admin/blocks` — create (agency-only)
- `PUT /api/admin/blocks/[id]` — content/visibility/variant (variant change
  is agency-only; content/visibility available to both roles)
- `DELETE /api/admin/blocks/[id]` — remove (agency-only)
- `PATCH /api/admin/blocks/reorder` — full-order reorder (both roles), same
  shape as the existing `api/admin/sections/reorder` built this session

## Migration

One-time, lossless, idempotent:
1. Add `page_blocks` to `schema.ts`; push to **local dev, local test, and
   production** (explicitly calling out production this time — see
   Reliability Pattern #21, `prompt-template.md`, which exists because this
   exact step was missed earlier today).
2. For each of the 8 existing `site_sections` rows (hero, pain_point,
   gallery, testimonials, roi_calculator, bio, booking, pricing), insert one
   `page_blocks` row: `blockType = <old key>`, `variant = null`, same
   `content`/`visible`/`sortOrder`. Guard on "does `page_blocks` already have
   rows" so a re-run after a partial failure can't duplicate data.
3. `pricing_config` stays in `site_sections` untouched, including its admin
   entry point — `/admin/content` keeps its separate "Pricing & session
   config" link exactly as today, unaffected by the block-instance list
   above it.
4. Switch `page.tsx` to read from `page_blocks` + the registry.
5. Leave the now-unused 8 rows in `site_sections` in place rather than
   deleting production data as part of this change; clean up in a later,
   separate pass once `page_blocks` has run in production for a while.

## Error handling

- A `page_blocks` row whose `blockType` isn't in the registry (e.g. after a
  deploy renames/removes a type) is skipped at render time with a
  server-side warning logged — never crashes the page. Same "one failure
  must not cascade" discipline already applied to video-meeting-creation
  and notification-send failures elsewhere in this app.
- Content saves are validated against the block type's schema (extending
  the existing `zodSchemaForSection` generator) — rejected server-side on
  mismatch, same as today.
- Agency-only routes return 401/403 for a client-role session — enforced
  server-side regardless of what the UI shows.

## Testing

All on infrastructure already built this session (Vitest + Playwright):
- Unit: block-registry validator accepts every real default, rejects wrong
  shapes (same pattern as `adminSectionSchemas.test.ts`).
- Integration: agency-only routes reject client-role sessions and accept
  agency ones; reorder/content-edit/visibility work for both roles; the
  migration script produces correct 1:1 rows from a seeded fixture.
- E2E: agency adds a block and it renders on the public homepage; client
  session shows no Add/Remove/variant controls.

## Explicitly out of scope (this pass)

- True x/y pixel-canvas positioning or responsive-breakpoint-specific
  layout — ruled out early; this design is document-flow composition only.
- Nested layout containers (blocks arranged side-by-side/in columns via
  agency composition) — same reasoning; revisit only if flat ordering
  proves limiting in real use.
- Admin-editable design tokens (colors/fonts/spacing) or motion — stays
  locked, unrelated to this feature.
- Extracting this into reusable `prompt-template.md` infrastructure for
  future client sites — deliberately deferred until proven here once.
