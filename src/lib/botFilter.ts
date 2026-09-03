// Bot-filtered analytics, checked server-side BEFORE a row is ever written
// (Reliability Patterns, prompt.md) — a sibling project's pageviews table
// got 8,500+ fake rows from unfiltered bot traffic before anyone noticed,
// and there was no way to retroactively tell which stored rows were bot
// noise. Filter before insertion, not after.
const BOT_USER_AGENT_PATTERNS = [
  /bot/i,
  /crawl/i,
  /spider/i,
  /slurp/i,
  /bingpreview/i,
  /facebookexternalhit/i,
  /headless/i,
  /phantomjs/i,
  /puppeteer/i,
  /playwright/i,
  /curl\//i,
  /wget\//i,
  /python-requests/i,
  /^$/, // empty user-agent
];

export function isLikelyBot(userAgent: string | null): boolean {
  if (!userAgent) return true;
  return BOT_USER_AGENT_PATTERNS.some((pattern) => pattern.test(userAgent));
}
