import type { HouseholdMember } from "../src/lib/household.ts";
import type { PropertyStatus, RatingValue } from "../src/lib/types.ts";

/**
 * Demo data: every place, street and note here is made up. The town is
 * fictional too, so no address can match a real house.
 *
 * Dates are stored relative to "now" (daysAgo / viewingInDays) and turned
 * into real timestamps by seed/build.ts, so the demo never looks stale: the
 * seed script and the Worker's nightly reset both rebuild them from today.
 */
export const TOWN = "Maple Hollow";

export interface DemoVote {
  voter: HouseholdMember;
  rating: RatingValue;
  comment?: string;
  daysAgo: number;
}

export interface DemoProperty {
  /** Fixed document ID, so re-seeding replaces instead of duplicating. */
  id: string;
  title: string;
  street: string;
  status: PropertyStatus;
  /** Only for status "booked": the viewing is this many days from now. */
  viewingInDays?: number;
  price: number;
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  notes: string;
  /** File names in seed/photos/. Missing files are skipped with a warning. */
  photos: string[];
  votes: DemoVote[];
}

export const DEMO_PROPERTIES: DemoProperty[] = [
  {
    id: "property-larkspur-lane",
    title: "The brick one with the big windows",
    street: "14 Larkspur Lane",
    status: "visited",
    price: 2450,
    bedrooms: 3,
    bathrooms: 1.5,
    sqft: 1380,
    notes:
      "Kitchen is great. Backyard is 90% trampoline (landlord says it stays). Ten-minute walk to the grocery store.",
    photos: ["larkspur.jpg"],
    votes: [
      { voter: "Mitch", rating: 5, comment: "Those front windows. I'm sold.", daysAgo: 4 },
      { voter: "Jordan", rating: 4, comment: "Only one full bath, but everything else is right.", daysAgo: 4 },
      { voter: "Priya", rating: 4, daysAgo: 3 },
    ],
  },
  {
    id: "property-thimbleberry-court",
    title: "Blue one on Thimbleberry",
    street: "7B Thimbleberry Court",
    status: "applied",
    price: 2195,
    bedrooms: 2,
    bathrooms: 2,
    sqft: 1120,
    notes:
      "Applied! Landlord wants two references and proof of income. Parking spot included. Next-door neighbour plays the drums (we asked).",
    photos: ["thimbleberry.jpg"],
    votes: [
      { voter: "Mitch", rating: 4, comment: "Drummer practises afternoons only, apparently.", daysAgo: 6 },
      { voter: "Jordan", rating: 5, comment: "Two full baths. No more morning queue.", daysAgo: 6 },
      { voter: "Priya", rating: 3, comment: "Smaller bedrooms than the photos suggest.", daysAgo: 5 },
    ],
  },
  {
    id: "property-old-mill-crescent",
    title: "Old Mill one with the red door",
    street: "221 Old Mill Crescent",
    status: "booked",
    viewingInDays: 3,
    price: 2600,
    bedrooms: 3,
    bathrooms: 2,
    sqft: 1540,
    notes:
      "Viewing booked. Ask about the furnace age, snow clearing, and whether the shed is ours to use.",
    photos: ["old-mill-crescent.jpg"],
    votes: [],
  },
  {
    id: "property-quillfeather-road",
    title: "Quillfeather semi",
    street: "48 Quillfeather Road",
    status: "to-visit",
    price: 2300,
    bedrooms: 3,
    bathrooms: 1,
    sqft: 1290,
    notes: "Listing only shows the front steps, which is suspicious. Worth a look anyway.",
    photos: ["quillfeather.jpg"],
    votes: [],
  },
  {
    id: "property-pemberton-row",
    title: "Little blue one on Pemberton",
    street: "3 Pemberton Row",
    status: "to-visit",
    price: 1975,
    bedrooms: 1,
    bathrooms: 1,
    sqft: 860,
    notes: "Probably too small, but that front garden is very nice. Rated from the listing alone.",
    photos: ["pemberton.jpg"],
    votes: [
      { voter: "Priya", rating: 3, comment: "Love it, can't fit a desk in it.", daysAgo: 2 },
    ],
  },
  {
    id: "property-bramblewood-drive",
    title: "Big one on Bramblewood",
    street: "95 Bramblewood Drive",
    status: "visited",
    price: 3350,
    bedrooms: 4,
    bathrooms: 2.5,
    sqft: 2100,
    notes:
      "Huge, finished basement, double garage. Way over budget unless someone wins a raffle.",
    photos: ["bramblewood.jpg"],
    votes: [
      { voter: "Mitch", rating: 3, comment: "Gorgeous. Also our whole budget plus snacks.", daysAgo: 9 },
      { voter: "Jordan", rating: 2, daysAgo: 9 },
      { voter: "Priya", rating: 4, comment: "The basement could be a studio...", daysAgo: 8 },
    ],
  },
  {
    id: "property-kettle-pond-way",
    title: "Orange one on Kettle Pond",
    street: "12 Kettle Pond Way",
    status: "rejected",
    price: 2250,
    bedrooms: 3,
    bathrooms: 1,
    sqft: 1310,
    notes:
      "Basement smelled like a damp tent. Landlord described it as 'character'. Hard no.",
    photos: ["kettle-pond.jpg"],
    votes: [
      { voter: "Mitch", rating: 1, comment: "The smell is still with me.", daysAgo: 12 },
      { voter: "Jordan", rating: 2, comment: "Nice yard. Can't live in the yard.", daysAgo: 12 },
      { voter: "Priya", rating: 1, daysAgo: 11 },
    ],
  },
  {
    id: "property-cobblers-bend",
    title: "White one on Cobbler's Bend",
    street: "6 Cobbler's Bend",
    status: "leased",
    price: 2100,
    bedrooms: 2,
    bathrooms: 1,
    sqft: 980,
    notes: "Gone before we could book a viewing. It was very cute. We will not talk about it.",
    photos: ["cobblers.jpg"],
    votes: [
      { voter: "Jordan", rating: 5, comment: "The one that got away.", daysAgo: 15 },
    ],
  },
];
