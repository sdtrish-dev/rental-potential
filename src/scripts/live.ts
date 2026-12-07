import { sanityClient } from "sanity:client";
import { createClient } from "@sanity/client";
import { renderCardVotes } from "./domUpdates";
import { PROPERTY_VOTES_QUERY } from "../lib/queries";
import type { Vote } from "../lib/types";

interface PropertyVotesResult {
  _id: string;
  votes?: Vote[];
}

// sanityClient (from sanity:client) is configured with useCdn: true for the
// build, which can lag a few seconds behind. That's fine for images/details,
// but not for "did the vote I just cast actually stick" right after voting -
// so the one-time catch-up fetch below uses a non-CDN client instead.
function freshClient() {
  const { projectId, dataset, apiVersion } = sanityClient.config();
  return createClient({ projectId, dataset, apiVersion, useCdn: false });
}

/**
 * The static page reflects whatever was true at the last build. Anyone who
 * voted since then - including you, seconds before this exact reload - won't
 * be in the baked HTML. Fetch current vote state once on load and patch the
 * DOM before the voting UI reads it for prefill, so a reload never looks
 * like a lost vote.
 */
async function hydrateVotes(): Promise<void> {
  try {
    const properties = await freshClient().fetch<PropertyVotesResult[]>(
      PROPERTY_VOTES_QUERY
    );
    for (const property of properties) {
      renderCardVotes(property._id, property.votes ?? []);
    }
  } catch (err) {
    console.error("vote hydration failed", err);
  }
}

/** Subscribes to Sanity's realtime listen API so every open tab keeps seeing
 * everyone's votes update live afterward, without a rebuild/redeploy. Runs
 * over the same SSE connection regardless of the client's useCdn setting -
 * listen always hits the live API, never the CDN.
 */
function subscribeLiveVotes(): void {
  sanityClient
    .listen<PropertyVotesResult>(
      `*[_type == "property"]{ _id, votes }`,
      {},
      { includeResult: true, visibility: "query" }
    )
    .subscribe({
      next: (event) => {
        if (event.type !== "mutation" || !event.result) return;
        renderCardVotes(event.result._id, event.result.votes ?? []);
      },
      error: (err) => {
        console.error("live vote subscription error", err);
      },
    });
}

export async function initLiveVotes(): Promise<void> {
  // Subscribe before hydrating so there's no gap where a vote landing
  // between the two could be missed entirely.
  subscribeLiveVotes();
  await hydrateVotes();
}
