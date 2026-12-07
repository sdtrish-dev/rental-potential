import { defineConfig } from "astro/config";
import { loadEnv } from "vite";
import sanity from "@sanity/astro";

// Not secrets — the project ID and dataset name get embedded in client-side
// code either way (that's what the PUBLIC_ prefix means), so hardcoded
// defaults are fine here. Cloudflare Pages wasn't injecting the
// dashboard-configured PUBLIC_SANITY_* vars into the build step, so we fall
// back to these literals instead of depending on that. Env vars (local .env
// or a future Cloudflare fix) still override when present.
const DEFAULT_PROJECT_ID = "707wf99b";
const DEFAULT_DATASET = "demo";

const { PUBLIC_SANITY_PROJECT_ID, PUBLIC_SANITY_DATASET } = loadEnv(
  process.env.NODE_ENV ?? "development",
  process.cwd(),
  ""
);

export default defineConfig({
  output: "static",
  integrations: [
    sanity({
      projectId: PUBLIC_SANITY_PROJECT_ID || DEFAULT_PROJECT_ID,
      dataset: PUBLIC_SANITY_DATASET || DEFAULT_DATASET,
      apiVersion: "2026-01-01",
      useCdn: true, // read-only content fetch at build time; voting goes through /api/vote instead
    }),
  ],
});
