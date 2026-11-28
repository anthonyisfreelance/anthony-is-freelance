// The brand's cover image for the Overview: a lifestyle shot from its own site. Taken from the
// address in Settings, else the image the homepage shares (og:image or twitter:image). Saved in
// D1 and served from this site, as the pages' security policy only allows images from here.
// Shopify's image server is asked for a 1800px wide copy, so the file stays small.

import { db, now } from './db.js';
import { homepageOf } from './screen.js';

const MAX_BYTES = 1_900_000; // D1 keeps a row under 2 MB.
const TYPES = /^image\/(jpeg|png|webp|avif)$/;

export class CoverError extends Error {}

// The image the page shares, from its <meta> tags. Relative addresses are made whole.
export function sharedImage(html, pageUrl) {
  const metas = String(html).match(/<meta\b[^>]*>/gi) || [];
  for (const want of ['og:image:secure_url', 'og:image', 'twitter:image']) {
    for (const m of metas) {
      const key = m.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
      if (key !== want) continue;
      const content = m.match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1];
      if (!content) continue;
      try {
        const u = new URL(content.replace(/&amp;/g, '&'), pageUrl);
        if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
      } catch {}
    }
  }
  return '';
}

// Shopify serves any width on request; other hosts are left as they are.
export function sized(url) {
  try {
    const u = new URL(url);
    if (u.hostname === 'cdn.shopify.com' || u.pathname.includes('/cdn/shop/')) u.searchParams.set('width', '1800');
    return u.href;
  } catch {
    return url;
  }
}

async function get(env, url, accept) {
  try {
    return await fetch(url, { headers: { accept, 'user-agent': 'Mozilla/5.0 (compatible; anthonyis-insights/1.0; +https://anthonyis.uk/)' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
  } catch {
    throw new CoverError(`Could not reach ${new URL(url).hostname}.`);
  }
}

export async function fetchCover(env, brand) {
  let src = String(brand.cover_url || '').trim();
  if (env.INSIGHTS_FAKE_AI === '1' && !src) return saveCover(env, brand, 'fake', 'image/svg+xml', new TextEncoder().encode(FAKE_SVG));
  if (!src) {
    const home = homepageOf(brand);
    if (!home) throw new CoverError('Add a domain in Settings first.');
    const res = await get(env, home, 'text/html');
    if (!res.ok) throw new CoverError(`The homepage answered ${res.status}.`);
    const html = (await res.text()).slice(0, 600_000);
    src = sharedImage(html, res.url || home);
    if (!src) throw new CoverError('The homepage doesn’t share an image. Paste one into Cover image in Settings.');
  }
  const res = await get(env, sized(src), 'image/avif,image/webp,image/jpeg,image/png');
  if (!res.ok) throw new CoverError(`The image answered ${res.status}.`);
  const type = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!TYPES.test(type)) throw new CoverError('That address isn’t a JPEG, PNG, WebP or AVIF image.');
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > MAX_BYTES) throw new CoverError('That image is over 1.9 MB. Use a smaller one.');
  return saveCover(env, brand, src, type, bytes);
}

async function saveCover(env, brand, src, type, bytes) {
  await db(env)
    .prepare(`INSERT INTO covers (brand_id, src, type, image, fetched_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(brand_id) DO UPDATE SET src = excluded.src, type = excluded.type, image = excluded.image, fetched_at = excluded.fetched_at`)
    .bind(brand.id, String(src).slice(0, 1000), type, bytes, now())
    .run();
  return { ok: true };
}

export async function coverInfo(env, brandId) {
  return db(env).prepare(`SELECT src, fetched_at FROM covers WHERE brand_id = ?`).bind(brandId).first();
}

export async function coverImage(env, brandId) {
  const row = await db(env).prepare(`SELECT type, image FROM covers WHERE brand_id = ?`).bind(brandId).first();
  return row?.image ? { bytes: new Uint8Array(row.image), type: row.type } : null;
}

// A calm stand-in for local tests and the samples: sea and sand, no words.
export const FAKE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000"><rect width="800" height="1000" fill="#3f6577"/><path d="M0 560 C 200 500 420 620 800 540 L800 1000 L0 1000Z" fill="#2c4b59"/><path d="M0 720 C 240 660 520 780 800 700 L800 1000 L0 1000Z" fill="#d9cdb8"/><circle cx="600" cy="260" r="70" fill="#e9dcc3" opacity="0.8"/></svg>`;
