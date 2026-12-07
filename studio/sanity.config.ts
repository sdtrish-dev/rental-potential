import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { schemaTypes } from "./schemaTypes";

export default defineConfig({
  name: "rental-potential",
  title: "Rental Potential",

  projectId: process.env.SANITY_STUDIO_PROJECT_ID ?? "YOUR_PROJECT_ID",
  dataset: process.env.SANITY_STUDIO_DATASET ?? "demo",

  plugins: [structureTool()],

  schema: {
    types: schemaTypes,
  },
});
