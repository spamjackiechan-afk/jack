// Unit test for functions/peptides/[slug].js: every compound URL must arrive
// with its own <title>, description and canonical link in the first response.
// Run: node scripts/test_compound_head.mjs   (Node 18+; no dependencies)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as page from "../functions/peptides/[slug].js";

const INDEX = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const SITEMAP = readFileSync(new URL("../sitemap.xml", import.meta.url), "utf8");
const BASE = "https://discountspeptides.com";
const env = {
  ASSETS: { fetch: async () => new Response(INDEX, { headers: { "Content-Type": "text/html; charset=utf-8", ETag: '"home"' } }) },
};
const get = slug => page.onRequestGet({ request: new Request(`${BASE}/peptides/${slug}`), env, params: { slug } });
const head = html => html.slice(0, html.indexOf("</head>"));
const attr = (h, re) => (h.match(re) || [])[1];

const slugs = [...SITEMAP.matchAll(/<loc>https:\/\/discountspeptides\.com\/peptides\/([^<]+)<\/loc>/g)].map(m => m[1]);
assert.ok(slugs.length > 20, "sitemap should list the compound pages");

const titles = new Set();
for (const slug of slugs) {
  const res = await get(slug);
  assert.equal(res.status, 200, `${slug}: status`);
  assert.equal(res.headers.get("ETag"), null, `${slug}: home page ETag must not be reused`);
  const html = await res.text();
  const h = head(html);
  const url = `${BASE}/peptides/${slug}`;
  const title = attr(h, /<title>([^<]*)<\/title>/);
  assert.match(title, / prices — compare research vendors \| Discount Peptides$/, `${slug}: title`);
  titles.add(title);
  assert.equal(attr(h, /<link rel="canonical" href="([^"]*)"/), url, `${slug}: canonical`);
  assert.equal(attr(h, /<meta property="og:url" content="([^"]*)"/), url, `${slug}: og:url`);
  assert.equal(attr(h, /<meta property="og:title" content="([^"]*)"/), title, `${slug}: og:title`);
  assert.equal(attr(h, /<meta name="twitter:title" content="([^"]*)"/), title, `${slug}: twitter:title`);
  const desc = attr(h, /<meta name="description" content="([^"]*)"/);
  assert.match(desc, /\(research use only\)/, `${slug}: description keeps research-use-only`);
  assert.equal(attr(h, /<meta property="og:description" content="([^"]*)"/), desc, `${slug}: og:description`);
  assert.equal(attr(h, /<meta name="twitter:description" content="([^"]*)"/), desc, `${slug}: twitter:description`);
  assert.match(attr(h, /<meta name="robots" content="([^"]*)"/), /^index/, `${slug}: indexable`);
  // Only the head changes: everything from </head> on is index.html untouched.
  assert.equal(html.slice(html.indexOf("</head>")), INDEX.slice(INDEX.indexOf("</head>")), `${slug}: body unchanged`);
}
assert.equal(titles.size, slugs.length, "every compound page has its own title");

// The server-side title is the one the page script sets (index.html, renderCompound).
assert.ok(INDEX.includes("const title = `${name} prices — compare research vendors | Discount Peptides`;"),
  "index.html title template changed: update compoundHead() in functions/peptides/[slug].js to match");

// Unknown compound: 404 and noindex, canonical left alone.
{
  const res = await get("not-a-real-compound");
  assert.equal(res.status, 404);
  const h = head(await res.text());
  assert.equal(attr(h, /<title>([^<]*)<\/title>/), "Compound not found — Discount Peptides");
  assert.match(attr(h, /<meta name="robots" content="([^"]*)"/), /^noindex/);
}

// A failing asset fetch is passed through, not rewritten.
{
  const res = await page.onRequestGet({
    request: new Request(`${BASE}/peptides/bpc-157`), params: { slug: "bpc-157" },
    env: { ASSETS: { fetch: async () => new Response("nope", { status: 500 }) } },
  });
  assert.equal(res.status, 500);
}

console.log(`compound head: ${slugs.length} compound pages OK`);
