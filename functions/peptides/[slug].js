// Compound pages: /peptides/<slug>
//
// index.html draws these pages in the browser, and used to be served as-is by
// the "/peptides/* /index.html 200" rule in _redirects. That meant every
// compound URL arrived with the home page's <title>, description and
// canonical link, and only JavaScript corrected them afterwards. Search
// engines read the first response, saw 77 copies of the home page pointing at
// "/", and left the compound pages out of the index.
//
// This Function serves the same index.html, with the head tags already set
// for the compound: title, description, canonical, og:* and twitter:*.
// Nothing else on the page changes. The page script still sets the same tags
// (and adds the vendor count to the description) once it runs.
//
// The compound names come from the `const DATA = ...` line of index.html
// itself, so there is no second list to keep in step with the catalogue.
// An unknown slug gets the page with a 404 status and noindex, instead of a
// 200 "we don't list that compound" page.
//
// If this Function throws, the _redirects rule is still there as a fallback.

const SITE = "https://discountspeptides.com";

// Same rule as compoundSlug() in index.html.
export function compoundSlug(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function escapeAttr(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Finds the compound name for a slug by scanning the DATA line of index.html.
export function findCompoundName(html, slug) {
  const start = html.indexOf("const DATA = ");
  if (start === -1) return null;
  const end = html.indexOf("\n", start);
  const line = html.slice(start, end === -1 ? html.length : end);
  const seen = new Set();
  for (const m of line.matchAll(/"peptide":("(?:[^"\\]|\\.)*")/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    let name;
    try { name = JSON.parse(m[1]); } catch (e) { continue; }
    if (compoundSlug(name) === slug) return name;
  }
  return null;
}

// Replaces the value of the first matching tag in <head>. `re` must capture
// the text before the value (1) and after it (2).
function swap(head, re, value) {
  return head.replace(re, (all, before, after) => before + value + after);
}

export function compoundHead(name, slug) {
  const url = `${SITE}/peptides/${slug}`;
  return {
    url,
    title: `${name} prices — compare research vendors | Discount Peptides`,
    desc: `${name} (research use only): vendor prices compared side by side, with discount codes and daily price checks.`,
  };
}

export function rewriteHead(html, { name, slug, found }) {
  const cut = html.indexOf("</head>");
  if (cut === -1) return html;
  let head = html.slice(0, cut);
  const rest = html.slice(cut);

  if (!found) {
    head = swap(head, /(<title>)[^<]*(<\/title>)/, "Compound not found — Discount Peptides");
    head = swap(head, /(<meta name="robots" content=")[^"]*(")/, "noindex, follow");
    return head + rest;
  }

  const { url, title, desc } = compoundHead(name, slug);
  const t = escapeAttr(title), d = escapeAttr(desc), u = escapeAttr(url);
  head = swap(head, /(<title>)[^<]*(<\/title>)/, t);
  head = swap(head, /(<link rel="canonical" href=")[^"]*(")/, u);
  head = swap(head, /(<meta property="og:url" content=")[^"]*(")/, u);
  head = swap(head, /(<meta name="description" content=")[^"]*(")/, d);
  head = swap(head, /(<meta property="og:title" content=")[^"]*(")/, t);
  head = swap(head, /(<meta property="og:description" content=")[^"]*(")/, d);
  head = swap(head, /(<meta name="twitter:title" content=")[^"]*(")/, t);
  head = swap(head, /(<meta name="twitter:description" content=")[^"]*(")/, d);
  return head + rest;
}

export async function onRequestGet(context) {
  const { request, env, params } = context;
  const slug = String(params.slug || "").toLowerCase();

  // "/" is index.html ("/index.html" itself answers with a redirect to "/").
  const asset = await env.ASSETS.fetch(new Request(new URL("/", request.url).toString(), { method: "GET" }));
  if (!asset.ok) return asset;
  const html = await asset.text();

  const name = findCompoundName(html, slug);
  const body = rewriteHead(html, { name, slug, found: !!name });

  const headers = new Headers(asset.headers);
  // The body differs from index.html, so its validators and length don't apply.
  headers.delete("ETag");
  headers.delete("Content-Length");
  headers.delete("Last-Modified");
  headers.set("Content-Type", "text/html; charset=utf-8");
  return new Response(body, { status: name ? 200 : 404, headers });
}
