/**
 * The fixed list of people who can rate a place. Shared by the voting form
 * (src/components/PropertyCard.astro), the Worker (worker/index.ts), which
 * rejects any other name, and the demo seed data (seed/).
 *
 * A fixed list instead of a free-text name box: on a public demo, a free-text
 * name would let any visitor post any name for everyone else to see. For a
 * real household, swap these for your own names.
 */
export const HOUSEHOLD = ["Mitch", "Jordan", "Priya"] as const;

export type HouseholdMember = (typeof HOUSEHOLD)[number];

export function isHouseholdMember(name: string): name is HouseholdMember {
  return (HOUSEHOLD as readonly string[]).includes(name);
}
