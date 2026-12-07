import { createImageUrlBuilder } from "@sanity/image-url";
import { sanityClient } from "sanity:client";
import type { SanityImageRef, Vote } from "./types";

const builder = createImageUrlBuilder(sanityClient);

export function urlFor(source: SanityImageRef) {
  return builder.image(source);
}

export interface RatingSummary {
  average: number | null;
  count: number;
}

export function summarizeRatings(
  votes: Pick<Vote, "rating">[] | null | undefined
): RatingSummary {
  const list = votes ?? [];
  if (list.length === 0) return { average: null, count: 0 };
  const sum = list.reduce((total, v) => total + v.rating, 0);
  return { average: sum / list.length, count: list.length };
}
