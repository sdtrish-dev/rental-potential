/**
 * Loads the demo data (seed/demo-data.ts) into a Sanity dataset.
 *
 *   npm run seed
 *
 * which runs `node --env-file=.dev.vars seed/seed.ts`. Node 22.18+ runs
 * TypeScript files directly, so there's no build step. Reads from .dev.vars:
 *   PUBLIC_SANITY_PROJECT_ID, PUBLIC_SANITY_DATASET, SANITY_API_WRITE_TOKEN
 *
 * Safe to run again: documents have fixed IDs, so they're replaced, not
 * duplicated, and Sanity skips re-uploading a photo it already has.
 * It only touches the demo documents and never deletes anything else.
 */
import { createClient } from "@sanity/client";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { DEMO_PROPERTIES } from "./demo-data.ts";
import { seedDocument } from "./build.ts";

const projectId = process.env.PUBLIC_SANITY_PROJECT_ID;
const dataset = process.env.PUBLIC_SANITY_DATASET;
const token = process.env.SANITY_API_WRITE_TOKEN;

if (!projectId || !dataset || !token) {
  console.error(
    "Missing PUBLIC_SANITY_PROJECT_ID, PUBLIC_SANITY_DATASET or SANITY_API_WRITE_TOKEN (see .dev.vars.example)."
  );
  process.exit(1);
}

const client = createClient({
  projectId,
  dataset,
  token,
  apiVersion: "2026-01-01",
  useCdn: false,
});

const photosDir = new URL("./photos/", import.meta.url);
const uploaded = new Map<string, string>();

async function uploadPhoto(fileName: string): Promise<string | null> {
  const cached = uploaded.get(fileName);
  if (cached) return cached;
  let file: Buffer;
  try {
    file = await readFile(new URL(fileName, photosDir));
  } catch {
    console.warn(`  ! seed/photos/${fileName} not found, skipping it`);
    return null;
  }
  const asset = await client.assets.upload("image", file, { filename: fileName });
  uploaded.set(fileName, asset._id);
  return asset._id;
}

console.log(`Seeding ${DEMO_PROPERTIES.length} properties into ${projectId}/${dataset}`);
const now = new Date();

for (const property of DEMO_PROPERTIES) {
  const images = [];
  for (const [index, fileName] of property.photos.entries()) {
    const assetId = await uploadPhoto(fileName);
    if (assetId) {
      images.push({
        _type: "image" as const,
        _key: `photo-${index}`,
        asset: { _type: "reference" as const, _ref: assetId },
      });
    }
  }

  await client.createOrReplace({ ...seedDocument(property, now), images });
  console.log(`  ✓ ${property.title} (${images.length} photos)`);
}

console.log("Done. Seeded documents go live straight away (they're not drafts).");
console.log(`Photos folder: ${fileURLToPath(photosDir)}`);
