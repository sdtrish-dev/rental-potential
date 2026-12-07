import { slugifyVoterName } from "../src/lib/slugify.ts";
import { TOWN, type DemoProperty } from "./demo-data.ts";

/**
 * Turns the demo data into Sanity document fields. Shared by the seed script
 * (seed/seed.ts) and the Worker's nightly reset (worker/index.ts), so both
 * always produce exactly the same demo.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export interface SeedVote {
  _key: string;
  _type: "vote";
  voterName: string;
  rating: number;
  comment?: string;
  votedAt: string;
}

export function seedVotes(property: DemoProperty, now: Date): SeedVote[] {
  return property.votes.map((vote) => ({
    // Same key the Worker gives a real vote, so a visitor's vote replaces
    // the seeded one for that person instead of adding a second one.
    _key: slugifyVoterName(vote.voter),
    _type: "vote",
    voterName: vote.voter,
    rating: vote.rating,
    ...(vote.comment ? { comment: vote.comment } : {}),
    votedAt: new Date(now.getTime() - vote.daysAgo * DAY_MS).toISOString(),
  }));
}

/** A booked viewing always sits a few days ahead, at 22:30 UTC (early evening in North America). */
export function seedViewingAt(property: DemoProperty, now: Date): string | undefined {
  if (property.viewingInDays == null) return undefined;
  const date = new Date(now.getTime() + property.viewingInDays * DAY_MS);
  date.setUTCHours(22, 30, 0, 0);
  return date.toISOString();
}

/** Every field except images, which the seed script adds after uploading the photos. */
export function seedDocument(property: DemoProperty, now: Date) {
  const viewingAt = seedViewingAt(property, now);
  return {
    _id: property.id,
    _type: "property" as const,
    title: property.title,
    address: `${property.street}, ${TOWN}`,
    // example.com is reserved for documentation, so these links can never
    // point at a real listing.
    listingUrl: `https://example.com/listings/${property.id.replace(/^property-/, "")}`,
    status: property.status,
    ...(viewingAt ? { viewingAt } : {}),
    price: property.price,
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms,
    sqft: property.sqft,
    notes: property.notes,
    votes: seedVotes(property, now),
  };
}
