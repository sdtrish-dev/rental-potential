import type { PropertyStatus } from "./types";

export type CardGroup = "unrated" | "booked" | "ranked" | "rejected" | "gone";

// Booked/rejected/leased are facts, not opinions - a scheduled viewing, a
// deliberate rejection, and an unavailable unit all override rating
// entirely, regardless of how many stars a place has. Everything else
// splits only on whether it's been rated yet; relative order among rated
// places is a sort (by average, see index.astro), not a bucket.
export function classifyGroup(
  status: PropertyStatus,
  voteCount: number
): CardGroup {
  if (status === "booked") return "booked";
  if (status === "rejected") return "rejected";
  if (status === "leased") return "gone";
  return voteCount > 0 ? "ranked" : "unrated";
}
