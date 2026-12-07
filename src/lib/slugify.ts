/**
 * Shared by the frontend (to look up a voter's existing vote) and
 * the Worker's /api/vote handler in worker/index.ts (to compute the array item's _key). Must stay
 * in sync between the two — changing this changes what counts as "the
 * same voter" for upsert purposes.
 */
export function slugifyVoterName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
