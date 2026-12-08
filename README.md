# Rental Potential 🏡

A small website for a household hunting for a rental. Everyone adds listings from their phone,
rates each place out of five stars, and sees everyone else's ratings update live. The
favourites and the hard noes sort themselves out.

**Live demo:** https://rental-potential.gilltrish-developer.workers.dev · **Demo PIN:** `2468`

The demo runs on made-up houses in a made-up town, and its votes reset every night, so rate
away.

<!-- TODO: screenshot of the card grid (docs/screenshot.png) -->

## What it does

- **Add a listing in Sanity Studio** (works on a phone): address, price, beds, baths, square
  feet, notes, photos, and a status: *To visit*, *Viewing booked*, *Visited*, *Applied*,
  *Rejected* or *Leased*.
- **Rate it 1–5 stars**, with an optional comment. Ratings appear on everyone's screen live,
  with no reload.
- **Cards sort themselves** into *Not yet rated*, *Viewing booked* (soonest first), *Ranked*
  (highest average first), *Rejected* and *No longer available*.
- **A compare page** puts every listing in one sortable table.
- **A PIN login** keeps it away from search engines and random visitors.

## How it fits together

```mermaid
flowchart LR
  Studio["Sanity Studio<br/>(add & edit listings)"] -->|publish| Sanity[(Sanity dataset)]
  Sanity -->|webhook: listing changed| Hook[Cloudflare deploy hook]
  Hook -->|rebuild| Site["Static Astro site"]
  Browser((Browser)) -->|PIN login, pages| Worker[Cloudflare Worker]
  Worker -->|serves| Site
  Browser -->|POST /api/vote| Worker
  Worker -->|"write vote (only thing with a token)"| Sanity
  Sanity -.->|"live updates (listen API)"| Browser
```

- **Astro** builds plain static pages from Sanity at build time, so they load instantly.
- **One Cloudflare Worker** (`worker/index.ts`) serves those pages, checks the PIN, and handles
  votes. It's the only thing that holds a Sanity write token, so the token never reaches the
  browser.
- **Sanity** stores everything. Its realtime listen API pushes vote changes to every open tab.

## The interesting bits

**A static site with live ratings.** Listings are baked into HTML, but ratings change all the
time. `src/scripts/live.ts` subscribes to Sanity's listen API and updates the stars as votes
come in.

**"Where did my vote go?"** Right after voting and reloading, the baked page is older than your
vote, and Sanity's CDN can lag a few seconds. So on load, the page fetches the current votes
once from the live (non-CDN) API and patches itself before the voting UI reads it.

**Rebuild when a listing changes, not when someone votes.** A Sanity webhook calls a Cloudflare
deploy hook, but its filter skips changes that only touch `votes` (they're live already). See
[Rebuild on publish](#5-rebuild-on-publish).

**A login cookie you can't fake.** After a correct PIN, the Worker sets a cookie of the form
`<expiry>.<signature>`: an HMAC-SHA256 of the expiry, made with `SESSION_SECRET` using Web
Crypto (built into Workers). Edit the expiry or invent a cookie and the signature check fails.
If the PIN or the secret isn't configured, the Worker refuses every request instead of falling
back to a default.

**A public demo that stays tidy.** With `DEMO_PIN` set:

- the PIN is shown on the login page;
- voters pick a name from a fixed list (`src/lib/household.ts`), and the Worker rejects any
  other name, so visitors can't post names for everyone else to see;
- comments are capped at 280 characters, with HTML stripped;
- a cron trigger resets the votes to the seed data every night and moves the booked viewing a
  few days ahead. Without `DEMO_PIN` the cron does nothing, so a real household never loses
  its votes.

## Project layout

```
src/pages/           index.astro (card grid), compare.astro (table)
src/components/      PropertyCard.astro, StarRating.astro
src/scripts/         vote.ts (voting UI), live.ts (live updates), compare sorting, local times
src/lib/             Sanity client + queries, types, household list, slugify()
worker/index.ts      Cloudflare Worker: serves dist/, PIN login, POST /api/vote, nightly reset
seed/                Demo data + seed script (npm run seed), shared with the nightly reset
studio/              Standalone Sanity Studio (schema: property, vote)
.githooks/           Optional pre-push hook (see "Contributing")
```

## Run your own

You'll need Node 22.23.4 or newer (Astro 7 requires it; `.nvmrc` pins Node 24, which Cloudflare's build also reads), a free
[Sanity](https://www.sanity.io) account and a free Cloudflare account.

### 1. Install

```bash
npm install
cd studio && npm install
```

### 2. Sanity project

1. Create a project at [sanity.io/manage](https://sanity.io/manage), with a public dataset
   (e.g. `demo`).
2. Copy `.env.example` to `.env` and `studio/.env.example` to `studio/.env`, and fill in the
   project ID and dataset.
3. Update the fallback `DEFAULT_PROJECT_ID` in `astro.config.mjs` and `worker/index.ts`. Neither
   value is secret: `PUBLIC_` values end up in browser code anyway. The fallbacks exist because
   Cloudflare's build step didn't reliably pass dashboard variables into the build.
4. Under **API → Tokens**, add a token with **Editor** permissions for the Worker. Sanity shows
   it once.

### 3. Local variables

Copy `.dev.vars.example` to `.dev.vars` (used by `wrangler dev` and `npm run seed`) and fill in:

| Name | What it is |
|---|---|
| `PUBLIC_SANITY_PROJECT_ID`, `PUBLIC_SANITY_DATASET` | your project and dataset |
| `SANITY_API_WRITE_TOKEN` | the Editor token from step 2 |
| `SESSION_SECRET` | any long random string, e.g. `openssl rand -base64 32` |
| `AUTH_PIN` **or** `DEMO_PIN` | a private PIN, or a public demo PIN (turns on demo mode) |

Then load the demo data (optional) and run it:

```bash
npm run seed          # 8 made-up houses with photos; safe to re-run
npm run worker:dev    # build + run the site, login and voting together
npm run dev           # Astro only: fast, but no login and no voting
cd studio && npm run dev   # Studio at localhost:3333
```

### 4. Deploy to Cloudflare

Connect the repo in **Workers & Pages → Create → Import a repository**. Build command
`npm run build`, deploy command `npx wrangler deploy`. Then, on the Worker:

- **Settings → Variables and Secrets:** `SANITY_API_WRITE_TOKEN` (secret), `SESSION_SECRET`
  (secret), and `AUTH_PIN` (secret) or `DEMO_PIN` (text).
- **Settings → Build → Variables:** `PUBLIC_SANITY_PROJECT_ID` and `PUBLIC_SANITY_DATASET`
  only. Don't copy the secrets into the build: it never reads them.

`wrangler.toml` sets `keep_vars = true`, so deploys keep the dashboard variables instead of
replacing them with the (empty) `[vars]` list in the file.

Add your site's URL to the Sanity project's **CORS origins** so the live updates can connect.

### 5. Rebuild on publish

New or edited listings need a rebuild, but votes don't. In Cloudflare, create a deploy hook
(**Worker → Settings → Build → Deploy hooks**) and copy its URL. Then, in
[sanity.io/manage](https://sanity.io/manage) → **API → Webhooks**, create a webhook:

| Field | Value |
|---|---|
| URL | the deploy hook URL |
| Dataset | your dataset |
| Trigger on | Create, Update, Delete |
| HTTP method | `POST` |
| Filter | `_type == "property" && (!defined(after()) \|\| !defined(before()) \|\| delta::changedAny((title, address, listingUrl, price, bedrooms, bathrooms, sqft, status, notes, images, viewingAt)))` |

The filter leaves `votes` out of the list of watched fields, so a vote never triggers a build.

## Deployment notes

This started as a Cloudflare **Pages** project with a Pages Function for `/api/vote`. The
account only offered the newer "Create application" flow, which creates a **Worker**, so
`worker/index.ts` became a plain Worker that serves `dist/` as static assets
(`run_worker_first = true`, so the PIN check runs before any file is served) and handles the
API itself.

## Contributing

`.githooks/pre-push` blocks pushes Monday–Friday, 09:00–17:00. It's the maintainer's
work-hours rule, and it's off unless you opt in with `git config core.hooksPath .githooks`.

## Licence

[MIT](LICENSE). The demo photos are from Pexels; see [CREDITS.md](CREDITS.md).
