import { defineQuery } from "groq";

// Grouping (booked / ranked / rejected / unrated / gone) and the ranked-list
// ordering both happen in JS after fetch (see index.astro), so this only
// needs a stable base order - newest first.
export const PROPERTIES_QUERY = defineQuery(`
  *[_type == "property"] | order(_createdAt desc) {
    _id,
    title,
    address,
    listingUrl,
    status,
    viewingAt,
    price,
    bedrooms,
    bathrooms,
    sqft,
    notes,
    images,
    "votes": coalesce(votes[] {
      _key,
      voterName,
      rating,
      comment,
      votedAt
    }, [])
  }
`);

// Lightweight catch-up query for hydrating current vote state on page load,
// since the static build can be stale by the time someone opens the page.
export const PROPERTY_VOTES_QUERY = defineQuery(`
  *[_type == "property"]{
    _id,
    "votes": coalesce(votes[] {
      _key,
      voterName,
      rating,
      comment,
      votedAt
    }, [])
  }
`);
