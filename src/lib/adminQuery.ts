// User text goes into an ILIKE pattern — escape its wildcards so a search
// for "50%" or "a_b" matches literally instead of as a pattern.
export function likePattern(q: string) {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
