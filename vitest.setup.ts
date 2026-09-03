import { config } from "dotenv";

// Vitest doesn't auto-load .env files (only Next.js's own dev/build commands
// do) — load the dedicated test environment (richardparkes_test DB + dev-mode
// placeholder secrets) before any test module evaluates.
config({ path: ".env.test" });
