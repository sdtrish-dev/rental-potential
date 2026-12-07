import { createClient } from "@sanity/client";
import { slugifyVoterName } from "../src/lib/slugify";
import { isHouseholdMember } from "../src/lib/household";
import { DEMO_PROPERTIES } from "../seed/demo-data.ts";
import { seedVotes, seedViewingAt } from "../seed/build.ts";

// Not secrets - same rationale as the astro.config.mjs build-time fallback.
// Cloudflare's dashboard-configured env vars for this project have proven
// unreliable (likely reset by the Pages/Workers reconnect troubleshooting),
// so default to these directly instead of depending on env injection.
// SANITY_API_WRITE_TOKEN is a real secret and has no fallback - it must
// come from env.
const DEFAULT_PROJECT_ID = "707wf99b";
const DEFAULT_DATASET = "demo";

// Household PIN gate — see handleLogin/isAuthenticated below. A shared PIN
// isn't strong security (low-stakes household use), just enough friction to
// keep the site away from search engines and random visitors. The session
// cookie it hands out is signed, though, so it can't be forged.
const SESSION_COOKIE = "auth_session";
const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;
const MAX_COMMENT_LENGTH = 280;

interface Env {
  ASSETS: Fetcher;
  PUBLIC_SANITY_PROJECT_ID?: string;
  PUBLIC_SANITY_DATASET?: string;
  SANITY_API_WRITE_TOKEN: string;
  /** The private household PIN. Ignored when DEMO_PIN is set. */
  AUTH_PIN?: string;
  /**
   * Demo mode: this PIN is shown on the login page for anyone to use, and
   * the nightly cron resets the votes to the seed data. Leave it unset for a
   * real household deployment.
   */
  DEMO_PIN?: string;
  /** Random secret used to sign session cookies (e.g. `openssl rand -base64 32`). */
  SESSION_SECRET?: string;
}

interface VoteRequestBody {
  propertyId?: unknown;
  voterName?: unknown;
  rating?: unknown;
  comment?: unknown;
}

interface StoredVote {
  _key: string;
  _type: "vote";
  voterName: string;
  rating: number;
  comment?: string;
  votedAt: string;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function badRequest(message: string): Response {
  return json({ error: message }, 400);
}

function writeClient(env: Env) {
  return createClient({
    projectId: env.PUBLIC_SANITY_PROJECT_ID || DEFAULT_PROJECT_ID,
    dataset: env.PUBLIC_SANITY_DATASET || DEFAULT_DATASET,
    apiVersion: "2026-01-01",
    token: env.SANITY_API_WRITE_TOKEN,
    useCdn: false,
  });
}

// Comments are always rendered as text (textContent / Astro's escaping), so
// HTML in them can't run. Stripping tags anyway keeps the stored data clean
// and stops "<b>" showing up literally for everyone else.
function cleanComment(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

async function handleVote(request: Request, env: Env): Promise<Response> {
  let body: VoteRequestBody;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body.");
  }

  const propertyId =
    typeof body.propertyId === "string" ? body.propertyId.trim() : "";
  const voterName =
    typeof body.voterName === "string" ? body.voterName.trim() : "";
  const rating =
    typeof body.rating === "number" ? body.rating : Number(body.rating);
  const comment =
    typeof body.comment === "string" ? cleanComment(body.comment) : "";

  if (!propertyId) return badRequest("propertyId is required.");
  if (!isHouseholdMember(voterName)) {
    return badRequest("voterName must be one of the household members.");
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return badRequest("rating must be an integer from 1 to 5.");
  }
  if (comment.length > MAX_COMMENT_LENGTH) {
    return badRequest(`comment must be ${MAX_COMMENT_LENGTH} characters or fewer.`);
  }

  const key = slugifyVoterName(voterName);

  try {
    const client = writeClient(env);

    const property = await client.fetch<{ _id: string; votes?: { _key: string }[] } | null>(
      `*[_type == "property" && _id == $propertyId][0]{ _id, votes[]{ _key } }`,
      { propertyId }
    );

    if (!property) return json({ error: "Property not found." }, 404);

    const voteObj: StoredVote = {
      _key: key,
      _type: "vote",
      voterName,
      rating,
      votedAt: new Date().toISOString(),
      ...(comment ? { comment } : {}),
    };

    const alreadyVoted = (property.votes ?? []).some((v) => v._key === key);

    let patch = client.patch(propertyId);
    patch = alreadyVoted
      ? patch.set({ [`votes[_key=="${key}"]`]: voteObj })
      : patch.setIfMissing({ votes: [] }).append("votes", [voteObj]);

    const updated = await patch.commit<{ votes?: StoredVote[] }>({
      returnDocuments: true,
    });

    return json({ votes: updated.votes ?? [voteObj] });
  } catch (err) {
    console.error("vote upsert failed", err);
    return json({ error: "Could not save vote. Try again." }, 500);
  }
}

// --- PIN gate -----------------------------------------------------------

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)
  );
}

function getCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("Cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}

// --- Signed session cookie -----------------------------------------------
//
// The cookie value is "<expiry>.<signature>", where the signature is an
// HMAC-SHA256 of the expiry made with SESSION_SECRET. Anyone can read the
// expiry, but without the secret nobody can make a valid signature, so a
// hand-made cookie (or an old one with the expiry edited) is rejected.
// Web Crypto is built into Workers, so this needs no library.

const encoder = new TextEncoder();

function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

function toBase64Url(bytes: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

async function createSessionToken(secret: string): Promise<string> {
  const expires = String(Math.floor(Date.now() / 1000) + THIRTY_DAYS_SECONDS);
  const signature = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(secret),
    encoder.encode(expires)
  );
  return `${expires}.${toBase64Url(signature)}`;
}

async function isValidSessionToken(secret: string, token: string): Promise<boolean> {
  const [expires, signature, ...rest] = token.split(".");
  if (!expires || !signature || rest.length > 0) return false;
  if (!/^\d+$/.test(expires) || Number(expires) < Date.now() / 1000) return false;

  const signatureBytes = fromBase64Url(signature);
  if (!signatureBytes) return false;

  // verify() compares in constant time, so the response time doesn't leak
  // how much of a guessed signature was right.
  return crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret),
    signatureBytes,
    encoder.encode(expires)
  );
}

async function isAuthenticated(request: Request, env: Env): Promise<boolean> {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token || !env.SESSION_SECRET) return false;
  return isValidSessionToken(env.SESSION_SECRET, token);
}

/** The PIN that unlocks the site, or undefined if none is configured. */
function expectedPin(env: Env): string | undefined {
  return env.DEMO_PIN || env.AUTH_PIN || undefined;
}

// _astro/ (hashed JS/CSS bundles) plus any request for a plain static file,
// so the login page's own assets (and the real site's, once authenticated)
// always load — they carry no private data, just UI.
function isStaticAsset(pathname: string): boolean {
  return (
    pathname.startsWith("/_astro/") ||
    /\.[a-z0-9]+$/i.test(pathname)
  );
}

// Only "/" or "/some/path" is accepted — rejects "//evil.com" (protocol-
// relative) and anything with a scheme, so the redirect can't leave the site.
function safeRedirectPath(path: string): string {
  if (!path.startsWith("/") || path.startsWith("//")) return "/";
  return path;
}

function loginPage(redirectTo: string, env: Env, error?: string): Response {
  const demoHint = env.DEMO_PIN
    ? `<p class="demo-hint">This is a demo. The PIN is <strong>${escapeHtml(env.DEMO_PIN)}</strong></p>`
    : "";
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Enter PIN</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet" />
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100dvh;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: "Space Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: #f3ede0;
    padding: 1.5rem;
    position: relative;
  }
  .brand-bar { position: fixed; top: 0; left: 0; right: 0; height: 5px; background: #d6431f; }
  .card {
    width: 100%;
    max-width: 320px;
    background: #fbf8f0;
    border: 1.5px solid #17151a;
    box-shadow: 5px 5px 0 #17151a;
    padding: 2.25rem 1.75rem;
    text-align: center;
  }
  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    margin: 0 0 0.9rem;
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    color: #625c4d;
  }
  .eyebrow::before { content: ""; width: 8px; height: 8px; background: #d6431f; }
  h1 {
    font-family: "Fraunces", Georgia, serif;
    font-weight: 600;
    font-size: 1.5rem;
    margin: 0 0 1.5rem;
    color: #17151a;
    letter-spacing: -0.01em;
  }
  input[type="password"] {
    width: 100%;
    font-family: ui-monospace, Menlo, Consolas, monospace;
    font-size: 1.5rem;
    letter-spacing: 0.5rem;
    text-align: center;
    padding: 0.75rem;
    border: 1.5px solid #d9cfb4;
    border-radius: 0;
    background: #fff;
    color: #17151a;
    margin-bottom: 1rem;
  }
  input[type="password"]:focus { outline: none; border-color: #a3321a; }
  button {
    width: 100%;
    font-family: "Space Grotesk", sans-serif;
    font-size: 0.85rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    padding: 0.8rem;
    border: 1.5px solid #17151a;
    border-radius: 0;
    background: #17151a;
    color: #fbf8f0;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;
  }
  button:hover { background: #d6431f; border-color: #d6431f; }
  button:active { opacity: 0.9; }
  .error { color: #a3321a; font-weight: 600; font-size: 0.85rem; margin: -0.75rem 0 1rem; }
  .demo-hint { margin: -0.5rem 0 1.25rem; font-size: 0.9rem; color: #3b372e; }
  .demo-hint strong { font-family: ui-monospace, Menlo, Consolas, monospace; letter-spacing: 0.15em; }
</style>
</head>
<body>
  <div class="brand-bar" aria-hidden="true"></div>
  <div class="card">
    <p class="eyebrow">House Hunt</p>
    <h1>Household access only</h1>
    ${demoHint}
    <form method="POST" action="/api/login">
      <input type="hidden" name="redirect" value="${escapeHtml(redirectTo)}" />
      <input type="password" name="pin" inputmode="numeric" autocomplete="off" placeholder="PIN" autofocus required />
      ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
      <button type="submit">Enter →</button>
    </form>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

async function handleLogin(request: Request, env: Env): Promise<Response> {
  const form = await request.formData();
  const pin = String(form.get("pin") ?? "").trim();
  const redirectTo = safeRedirectPath(String(form.get("redirect") ?? "/"));
  const expected = expectedPin(env);

  if (!expected || !env.SESSION_SECRET) return notConfiguredPage();

  if (!pin || pin !== expected) {
    return loginPage(redirectTo, env, "Incorrect PIN. Try again.");
  }

  const token = await createSessionToken(env.SESSION_SECRET);
  const url = new URL(request.url);
  const headers = new Headers({ Location: redirectTo });
  headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${THIRTY_DAYS_SECONDS}; HttpOnly; SameSite=Lax${
      url.protocol === "https:" ? "; Secure" : ""
    }`
  );
  return new Response(null, { status: 303, headers });
}

// Fail closed: with no PIN or no signing secret configured, nobody gets in,
// instead of quietly falling back to a default PIN everyone can read on GitHub.
function notConfiguredPage(): Response {
  return new Response(
    "This site isn't set up yet: set AUTH_PIN (or DEMO_PIN) and SESSION_SECRET. See the README.",
    { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }
  );
}

// --- Nightly demo reset -----------------------------------------------------
//
// Runs on the cron in wrangler.toml, but only in demo mode (DEMO_PIN set), so
// a real household deployment never loses its votes. Puts every demo
// property's votes back to the seed votes, and moves the booked viewing a few
// days ahead again so it never shows a date in the past.

async function resetDemo(env: Env): Promise<void> {
  const client = writeClient(env);
  const now = new Date();
  const ids = DEMO_PROPERTIES.map((p) => p.id);
  const existing = new Set(
    await client.fetch<string[]>(`*[_type == "property" && _id in $ids]._id`, { ids })
  );

  const transaction = client.transaction();
  for (const property of DEMO_PROPERTIES) {
    if (!existing.has(property.id)) continue;
    const viewingAt = seedViewingAt(property, now);
    transaction.patch(property.id, (patch) =>
      patch.set({ votes: seedVotes(property, now), ...(viewingAt ? { viewingAt } : {}) })
    );
  }
  await transaction.commit();
  console.log(`demo reset: ${existing.size} properties`);
}

// --------------------------------------------------------------------------

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (isStaticAsset(url.pathname)) {
      return env.ASSETS.fetch(request);
    }

    if (url.pathname === "/api/login" && request.method === "POST") {
      return handleLogin(request, env);
    }

    if (!expectedPin(env) || !env.SESSION_SECRET) {
      return notConfiguredPage();
    }

    if (!(await isAuthenticated(request, env))) {
      return loginPage(url.pathname + url.search, env);
    }

    if (url.pathname === "/api/vote" && request.method === "POST") {
      return handleVote(request, env);
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(_controller, env, ctx) {
    if (!env.DEMO_PIN) return;
    ctx.waitUntil(resetDemo(env));
  },
} satisfies ExportedHandler<Env>;
