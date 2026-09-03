// Stock placeholder photography — real Unsplash photos, curated and
// supplied locally, for visual/layout verification. Content Dependencies
// (prompt.md) is explicit that real trainer/client photography is
// non-negotiable before production; every one of these must be swapped out.
// The on-page "stock photo" label that used to disclose this visually was
// removed at the user's explicit request — this comment is now the only
// remaining signal, so don't lose track of it when real photography lands.
//
// No before/after PHOTO pairs exist or ever will — the trainer has never
// collected before/after photos from clients, a real business constraint,
// not a content gap to fill later. Client stories are represented with one
// photo + a written before/after narrative instead (see TearSheetCard.tsx).
// hero.jpg (alexander-red-qo1pyCD02t4, B&W action shot) and bio.jpg
// (charles-gaudreault-xXofYCc3hqc, hooded portrait) are both deliberately
// face-hidden — different photos, but the same "anonymous Richard Parkes"
// visual identity carries across both rather than introducing a visible
// stock face that would need replacing separately.
export const STOCK_PHOTOS = {
  hero: "/images/hero.jpg",
  bio: "/images/bio.jpg",
  clientStories: ["/images/client-a.jpg", "/images/client-b.jpg", "/images/client-c.jpg"],
} as const;
