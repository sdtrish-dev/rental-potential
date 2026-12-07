import { defineType, defineField, defineArrayMember } from "sanity";
import { HomeIcon } from "@sanity/icons/Home";

export const property = defineType({
  name: "property",
  title: "Property",
  type: "document",
  icon: HomeIcon,
  groups: [
    { name: "details", title: "Details", default: true },
    { name: "media", title: "Photos" },
    { name: "votes", title: "Votes" },
  ],
  fields: [
    defineField({
      name: "title",
      title: "Title",
      type: "string",
      description: "A short nickname, e.g. \"The blue house on Elm St\"",
      group: "details",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "address",
      title: "Address",
      type: "string",
      group: "details",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "listingUrl",
      title: "Listing URL",
      type: "url",
      description: "Link to the original listing (Zillow, Craigslist, etc.)",
      group: "details",
      validation: (rule) =>
        rule.required().uri({ scheme: ["http", "https"] }),
    }),
    defineField({
      name: "status",
      title: "Status",
      type: "string",
      group: "details",
      options: {
        list: [
          { title: "To Visit", value: "to-visit" },
          { title: "Viewing Booked", value: "booked" },
          { title: "Visited", value: "visited" },
          { title: "Applied", value: "applied" },
          { title: "Rejected", value: "rejected" },
          { title: "Leased / Unavailable", value: "leased" },
        ],
      },
      initialValue: "to-visit",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "viewingAt",
      title: "Viewing date & time",
      type: "datetime",
      group: "details",
      hidden: ({ parent }) => parent?.status !== "booked",
      validation: (rule) =>
        rule.custom((value, context) => {
          const status = (context.parent as { status?: string } | undefined)
            ?.status;
          if (status === "booked" && !value) {
            return "Required once status is Viewing Booked";
          }
          return true;
        }),
    }),
    defineField({
      name: "price",
      title: "Price (per month)",
      type: "number",
      group: "details",
      validation: (rule) => rule.positive(),
    }),
    defineField({
      name: "bedrooms",
      title: "Bedrooms",
      type: "number",
      group: "details",
      validation: (rule) => rule.min(0),
    }),
    defineField({
      name: "bathrooms",
      title: "Bathrooms",
      type: "number",
      group: "details",
      description: "Decimals ok, e.g. 1.5",
      validation: (rule) => rule.min(0),
    }),
    defineField({
      name: "sqft",
      title: "Square Feet",
      type: "number",
      group: "details",
      validation: (rule) => rule.positive(),
    }),
    defineField({
      name: "notes",
      title: "Notes",
      type: "text",
      description: "Your own private observations about this place",
      group: "details",
    }),
    defineField({
      name: "images",
      title: "Images",
      type: "array",
      group: "media",
      of: [
        defineArrayMember({
          type: "image",
          options: { hotspot: true },
        }),
      ],
    }),
    defineField({
      name: "votes",
      title: "Votes",
      type: "array",
      group: "votes",
      description:
        "Managed by the household voting UI. _key on each item is a slugified voter name, set by the Worker's /api/vote handler — avoid hand-editing keys here.",
      of: [defineArrayMember({ type: "vote" })],
    }),
  ],
  preview: {
    select: {
      title: "title",
      subtitle: "address",
      status: "status",
      media: "images.0",
    },
    prepare({ title, subtitle, status, media }) {
      return {
        title,
        subtitle: `${subtitle ?? ""} · ${status ?? ""}`,
        media,
      };
    },
  },
});
