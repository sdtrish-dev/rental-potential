import { defineType, defineField } from "sanity";
import { UserIcon } from "@sanity/icons/User";

const STAR_OPTIONS = [1, 2, 3, 4, 5].map((value) => ({
  title: `${"★".repeat(value)}${"☆".repeat(5 - value)} (${value})`,
  value,
}));

/**
 * Nested inside property.votes. _key is set explicitly by the Worker's
 * /api/vote handler (slugified voterName) rather than Sanity's auto-generated
 * key, so a vote can be upserted by looking up `votes[_key == "..."]`
 * instead of scanning for a matching voterName field.
 */
export const vote = defineType({
  name: "vote",
  title: "Vote",
  type: "object",
  icon: UserIcon,
  fields: [
    defineField({
      name: "voterName",
      title: "Voter Name",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "rating",
      title: "Rating",
      type: "number",
      description: "1 star = worst, 5 stars = best",
      options: {
        list: STAR_OPTIONS,
        layout: "radio",
      },
      validation: (rule) => rule.required().integer().min(1).max(5),
    }),
    defineField({
      name: "comment",
      title: "Comment",
      type: "text",
      rows: 2,
    }),
    defineField({
      name: "votedAt",
      title: "Voted At",
      type: "datetime",
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: {
      title: "voterName",
      rating: "rating",
      comment: "comment",
    },
    prepare({ title, rating, comment }) {
      const stars =
        "★".repeat(rating ?? 0) + "☆".repeat(5 - (rating ?? 0));
      return {
        title: `${stars} ${title ?? "Unnamed"}`,
        subtitle: comment,
      };
    },
  },
});
