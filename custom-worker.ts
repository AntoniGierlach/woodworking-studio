// @ts-nocheck -- ./.open-next/worker.js is generated at build time
import openNext from "./.open-next/worker.js";

export * from "./.open-next/worker.js";

const PAGE_TTL_SECONDS = 300;
const MEDIA_TTL_SECONDS = 60 * 60 * 24 * 30;

const PAGE_PATHS = new Set([
  "/",
  "/oferta",
  "/kontakt",
  "/realizacje",
  "/polityka-prywatnosci",
  "/sitemap.xml",
  "/robots.txt",
]);
const MEDIA_PATH = /^\/api\/media\/[0-9a-f-]{36}$/i;
const VARY_HEADERS = [
  "rsc",
  "next-router-prefetch",
  "next-router-segment-prefetch",
  "next-router-state-tree",
];

function ttlFor(pathname) {
  if (MEDIA_PATH.test(pathname)) return { ttl: MEDIA_TTL_SECONDS, media: true };
  if (PAGE_PATHS.has(pathname) || pathname.startsWith("/realizacje/")) {
    return { ttl: PAGE_TTL_SECONDS, media: false };
  }
  return null;
}

// Cache API ignores Vary, so RSC/prefetch variants must be part of the key.
function cacheKey(request) {
  const url = new URL(request.url);
  for (const name of VARY_HEADERS) {
    const value = request.headers.get(name);
    if (value) url.searchParams.set(`__h_${name}`, value);
  }
  return new Request(url.toString(), { method: "GET" });
}

function forBrowser(response, media) {
  const result = new Response(response.body, response);
  if (media) {
    result.headers.set("Cache-Control", `public, max-age=${MEDIA_TTL_SECONDS}, immutable`);
  } else {
    // Browsers always revalidate so admin edits are visible after at most the edge TTL.
    result.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
    result.headers.set("Vary", VARY_HEADERS.join(", "));
  }
  return result;
}

export default {
  async fetch(request, env, ctx) {
    const policy = request.method === "GET" ? ttlFor(new URL(request.url).pathname) : null;
    const cache = globalThis.caches?.default;
    if (!policy || !cache) return openNext.fetch(request, env, ctx);

    const key = cacheKey(request);
    const hit = await cache.match(key);
    if (hit) return forBrowser(hit, policy.media);

    const response = await openNext.fetch(request, env, ctx);
    if (response.status !== 200 || response.headers.has("set-cookie")) return response;

    const stored = new Response(response.clone().body, response);
    stored.headers.set("Cache-Control", `public, max-age=${policy.ttl}`);
    stored.headers.delete("Vary");
    ctx.waitUntil(cache.put(key, stored));
    return forBrowser(response, policy.media);
  },
};
