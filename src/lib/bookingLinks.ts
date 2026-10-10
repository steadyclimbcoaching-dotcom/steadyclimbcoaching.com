// Deep links into the Booking block that also preselect a session type.
// Kept out of components/Booking.tsx ("use client") so server components
// like Pricing get the real string values, not client references.
export const BOOK_CALL_HASH = "#book-call";
export const BOOK_SESSION_HASH = "#book-session";
