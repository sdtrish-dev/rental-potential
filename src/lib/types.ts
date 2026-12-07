export type RatingValue = 1 | 2 | 3 | 4 | 5;

export type PropertyStatus =
  | "to-visit"
  | "booked"
  | "visited"
  | "applied"
  | "rejected"
  | "leased";

export interface Vote {
  _key: string;
  voterName: string;
  rating: RatingValue;
  comment?: string;
  votedAt: string;
}

export interface SanityImageRef {
  _type: "image";
  _key?: string;
  asset: { _ref: string; _type: "reference" };
}

export interface Property {
  _id: string;
  title: string;
  address: string;
  listingUrl: string;
  status: PropertyStatus;
  viewingAt?: string;
  price?: number;
  bedrooms?: number;
  bathrooms?: number;
  sqft?: number;
  notes?: string;
  images?: SanityImageRef[];
  votes?: Vote[];
}
