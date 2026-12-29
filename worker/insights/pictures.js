// Before, launch and now: the same pages of a client's store photographed at each stage of a project
// (link-up step 2 and 3, claude/link-up-build-spec.md, 29 December 2026). For Anthony only.
//
// When a contract is signed, docs calls linkSigned(): the client is found in insights by the quote's key,
// by its domain or by its name, or added as "check-ins only" (no prompts, nothing scheduled, no API
// spend), and the "before" stage is queued. The cron does the rest, one small step a minute:
//   find   read the homepage and pick the pages: homepage, a collection, a product and the basket on
//          Shopify; the homepage and the three most linked pages anywhere else. Saved on the client, so
//          every later stage photographs the same addresses.
//   shoot  one picture a minute, each page whole, on a phone (390 wide) and a desktop (1440 wide).
// The launch stage is queued by itself the day after the client's launch date. "Now" is the Take now
// button. The 30 and 90 day stages are queued by the check-ins when those are built.
//
// The address comes from a lead or a quote, so it is treated as the snapshot treats a stranger's:
// safeSite() only lets a public https site through, and readText() checks every redirect the same way.
// Nothing here emails anyone, and a failure never reaches the signing: linkSigned() catches everything.
//
// No scores and no "changed" flag. He looks at the pictures.

import { db, now, parse, ensureSchema } from './db.js';
import { captureWhole, BlockedError } from './screen.js';
import { safeSite, readText } from './snapshot.js';
import { esc, fmtDate, masthead, eyebrow, topBar, backLink } from '../docs/shared.js';

export const STAGES = [
  ['before', 'Before'],
  ['launch', 'Launch'],
  ['d30', '30 days'],
  ['d90', '90 days'],
  ['now', 'Now'],
];
const STAGE_LABEL = Object.fromEntries(STAGES);
const DEVICES = ['phone', 'desktop'];
const MAX_HTML = 700_000;
const MAX_PAGES = 6;
const hostOf = (url) => String(url || '').replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '').toLowerCase();

// The pages every stage photographs, from the homepage's own links: [{ key, label, url }].
export function findPages(html, homeUrl) {
  let home;
  try {
    home = new URL(homeUrl);
  } catch {
    return [];
  }
  const same = (h) => h.replace(/^www\./, '') === home.hostname.replace(/^www\./, '');
  const links = [];
  for (const m of String(html || '').matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["']/gi)) {
    let u;
    try {
      u = new URL(m[1].replace(/&amp;/g, '&'), home);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol) || !same(u.hostname)) continue;
    links.push(u.pathname);
  }
  const at = (path) => `${home.origin}${path}`;
  const pages = [{ key: 'home', label: 'Homepage', url: at('/') }];
  const collection = links.find((p) => /^\/collections\/(?!all\/?$|vendors\b|types\b)[^/]+\/?$/.test(p)) || links.find((p) => /^\/collections\/[^/]+\/?$/.test(p));
  const product = links.find((p) => /\/products\/[^/]+\/?$/.test(p));
  if (collection || product) {
    if (collection) pages.push({ key: 'collection', label: 'Collection', url: at(collection) });
    if (product) pages.push({ key: 'product', label: 'Product', url: at(`/products/${product.split('/products/')[1]}`) });
    pages.push({ key: 'basket', label: 'Basket', url: at('/cart') });
    return pages;
  }
  // Not Shopify: the three pages the homepage links to most.
  const skip = /^\/(cart|basket|checkout|account|my-account|login|register|search|privacy|terms|cookies?|policies|wp-|cdn-cgi|feed)\b|\.(pdf|jpe?g|png|svg|webp|gif|xml|css|js|zip)$/i;
  const count = new Map();
  for (const p of links) {
    const path = p.replace(/\/+$/, '') || '/';
    if (path === '/' || skip.test(path)) continue;
    count.set(path, (count.get(path) || 0) + 1);
  }
  [...count]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .forEach(([path], i) => pages.push({ key: `page${i + 1}`, label: labelOf(path), url: at(path) }));
  return pages;
}

function labelOf(path) {
  const last = decodeURIComponent(path.split('/').filter(Boolean).pop() || 'Page').replace(/[-_]+/g, ' ').replace(/\.\w+$/, '');
  return (last.charAt(0).toUpperCase() + last.slice(1)).slice(0, 40);
}

const infoOf = (brand) => {
  const v = parse(brand?.picture_pages, {});
  return { site: typeof v.site === 'string' ? v.site : '', pages: Array.isArray(v.pages) ? v.pages : [] };
};

// Queues one stage for a client. With the pages known it queues a picture of each on each device; without
// them it queues the find step first. Pictures already taken for the stage stay until their new ones land.
export async function queueStage(env, brand, stage) {
  if (!STAGE_LABEL[stage]) return { ok: false, error: 'That stage is not one of the options.' };
  const info = infoOf(brand);
  if (!info.site) return { ok: false, error: 'This client has no website address yet. Add it below, then try again.' };
  const d = db(env);
  const t = now();
  if (!info.pages.length) {
    await d
      .prepare(`INSERT INTO pictures (brand_id, stage, page, device, url, status, tries, error, queued_at) VALUES (?, ?, '', '', ?, 'find', 0, NULL, ?)
        ON CONFLICT(brand_id, stage, page, device) DO UPDATE SET url = excluded.url, status = 'find', tries = 0, error = NULL, queued_at = excluded.queued_at`)
      .bind(brand.id, stage, info.site, t)
      .run();
    return { ok: true, finding: true };
  }
  await d.batch(shootRows(d, brand.id, stage, info.pages, t));
  return { ok: true, pictures: info.pages.length * DEVICES.length };
}

function shootRows(d, brandId, stage, pages, t) {
  const out = [d.prepare(`DELETE FROM pictures WHERE brand_id = ? AND stage = ? AND page = ''`).bind(brandId, stage)];
  for (const p of pages.slice(0, MAX_PAGES)) {
    for (const device of DEVICES) {
      out.push(
        d
          .prepare(`INSERT INTO pictures (brand_id, stage, page, device, url, status, tries, error, queued_at) VALUES (?, ?, ?, ?, ?, 'queued', 0, NULL, ?)
            ON CONFLICT(brand_id, stage, page, device) DO UPDATE SET url = excluded.url, status = 'queued', tries = 0, error = NULL, queued_at = excluded.queued_at`)
          .bind(brandId, stage, p.key, device, p.url, t),
      );
    }
  }
  return out;
}

function slugOf(text) {
  return String(text || '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'client';
}

// Finds the client a docs project belongs to, or adds it as check-ins only. Returns the brand row.
export async function clientFor(env, { key, name, website }) {
  const d = db(env);
  const site = safeSite(website) || '';
  const host = hostOf(site);
  let b = key ? await d.prepare(`SELECT * FROM brands WHERE docs_key = ?`).bind(String(key)).first() : null;
  if (!b && (host || name)) {
    const { results } = await d.prepare(`SELECT * FROM brands`).all();
    const wanted = String(name || '').trim().toLowerCase();
    b = (results || []).find((r) => host && parse(r.match_domains, []).some((x) => hostOf(x) === host)) || (wanted ? (results || []).find((r) => String(r.name).trim().toLowerCase() === wanted) : null) || null;
  }
  const t = now();
  if (!b) {
    if (!name && !key) return null;
    let slug = slugOf(key || name);
    for (let n = 2; await d.prepare(`SELECT 1 FROM brands WHERE slug = ?`).bind(slug).first(); n++) slug = `${slugOf(key || name).slice(0, 36)}-${n}`;
    // Check-ins only: no prompts and not scheduled, so nothing runs or costs until he chooses.
    await d
      .prepare(`INSERT INTO brands (slug, name, match_names, match_domains, active, docs_key, picture_pages, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?)`)
      .bind(slug, String(name || key).slice(0, 80), JSON.stringify([String(name || key).slice(0, 80)]), JSON.stringify(host ? [host] : []), String(key || ''), JSON.stringify(site ? { site, pages: [] } : {}), t, t)
      .run();
    return d.prepare(`SELECT * FROM brands WHERE slug = ?`).bind(slug).first();
  }
  const info = infoOf(b);
  const sets = [];
  const binds = [];
  if (key && !b.docs_key) { sets.push('docs_key = ?'); binds.push(String(key)); }
  if (site && !info.site) { sets.push('picture_pages = ?'); binds.push(JSON.stringify({ site, pages: [] })); }
  if (!site && !info.site && parse(b.match_domains, [])[0]) {
    const own = safeSite(parse(b.match_domains, [])[0]);
    if (own) { sets.push('picture_pages = ?'); binds.push(JSON.stringify({ site: own, pages: [] })); }
  }
  if (sets.length) {
    await d.prepare(`UPDATE brands SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`).bind(...binds, t, b.id).run();
    b = await d.prepare(`SELECT * FROM brands WHERE id = ?`).bind(b.id).first();
  }
  return b;
}

// Called by docs when a contract is signed. Never throws: the signing must not depend on it.
export async function linkSigned(env, { key, name, website }) {
  try {
    if (!env.INSIGHTS_DB) return { ok: false, error: 'Insights is not set up here.' };
    await ensureSchema(env);
    const brand = await clientFor(env, { key, name, website });
    if (!brand) return { ok: false, error: 'No client to link.' };
    const has = await db(env).prepare(`SELECT 1 FROM pictures WHERE brand_id = ? AND stage = 'before' LIMIT 1`).bind(brand.id).first();
    const queued = has ? { ok: true, already: true } : await queueStage(env, brand, 'before');
    return { ok: true, slug: brand.slug, before: queued.ok === true, why: queued.error || '' };
  } catch (e) {
    console.error('[pictures] link at signing failed:', e.message);
    return { ok: false, error: 'The pictures could not be queued.' };
  }
}

// The launch stage, by itself: the day after a client's launch date, for up to 30 days after it.
async function queueLaunches(env, today) {
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - 30 * 86400000).toISOString().slice(0, 10);
  const b = await db(env)
    .prepare(`SELECT * FROM brands b WHERE b.launch_date IS NOT NULL AND b.launch_date != '' AND b.launch_date < ? AND b.launch_date >= ?
      AND EXISTS (SELECT 1 FROM pictures p WHERE p.brand_id = b.id AND p.stage = 'before')
      AND NOT EXISTS (SELECT 1 FROM pictures p WHERE p.brand_id = b.id AND p.stage = 'launch') LIMIT 1`)
    .bind(today, from)
    .first();
  if (!b) return null;
  const r = await queueStage(env, b, 'launch');
  return r.ok ? b.slug : null;
}

async function findStep(env, row) {
  const d = db(env);
  await d.prepare(`UPDATE pictures SET tries = tries + 1 WHERE brand_id = ? AND stage = ? AND page = '' AND device = ''`).bind(row.brand_id, row.stage).run();
  const site = safeSite(row.url);
  // Local work (INSIGHTS_FAKE_AI=1) reads a made-up homepage instead of opening the site.
  const read = !site
    ? { ok: false, status: 0 }
    : env.INSIGHTS_FAKE_AI === '1'
      ? { ok: true, status: 200, url: site, text: '<a href="/collections/made-up">Shop</a><a href="/products/made-up-product">A product</a>' }
      : await readText(site, MAX_HTML);
  if (!read.ok) {
    const gone = row.tries + 1 >= 3;
    await d
      .prepare(`UPDATE pictures SET status = ?, error = ?, queued_at = ? WHERE brand_id = ? AND stage = ? AND page = '' AND device = ''`)
      .bind(gone ? 'failed' : 'find', gone ? `The homepage could not be read${read.status ? ` (it answered ${read.status})` : ''}.` : null, later(row.tries + 1), row.brand_id, row.stage)
      .run();
    return { step: 'find', ok: false, gone };
  }
  const pages = findPages(read.text, read.url);
  const origin = new URL(read.url).origin;
  await d.batch([
    d.prepare(`UPDATE brands SET picture_pages = ?, updated_at = ? WHERE id = ?`).bind(JSON.stringify({ site: `${origin}/`, pages, found_at: now() }), now(), row.brand_id),
    ...shootRows(d, row.brand_id, row.stage, pages, now()),
  ]);
  return { step: 'find', ok: true, pages: pages.length };
}

// When to try a picture again: half an hour, then twelve hours (the day's free browser time may be spent).
const later = (tries) => new Date(Date.now() + (tries <= 1 ? 30 * 60000 : 12 * 3600000)).toISOString();

async function shootStep(env, row) {
  const d = db(env);
  const where = `WHERE brand_id = ? AND stage = ? AND page = ? AND device = ?`;
  const key = [row.brand_id, row.stage, row.page, row.device];
  // Counted before the work, so a run that is cut off part-way still counts as a try.
  await d.prepare(`UPDATE pictures SET tries = tries + 1, queued_at = ? ${where}`).bind(later(row.tries + 1), ...key).run();
  try {
    const shot = await captureWhole(env, row.url, row.name || '', row.device);
    await d.prepare(`UPDATE pictures SET status = 'done', error = NULL, type = ?, image = ?, taken_at = ? ${where}`).bind(shot.type, shot.bytes, now(), ...key).run();
    return { step: 'shoot', ok: true, stage: row.stage, page: row.page, device: row.device };
  } catch (e) {
    const blocked = e instanceof BlockedError;
    if (blocked || row.tries + 1 >= 3) {
      const why = blocked ? `The site turned the screenshot browser away (${e.status}).` : `The picture did not finish: ${String(e.message || e).slice(0, 120)}`;
      await d.prepare(`UPDATE pictures SET status = 'failed', error = ? ${where}`).bind(why, ...key).run();
    }
    return { step: 'shoot', ok: false, stage: row.stage, page: row.page, device: row.device };
  }
}

// One step a minute. Finding pages needs no browser; a picture waits when another job has it this minute.
export async function picturesTick(env, when = new Date(), { browserFree = true, today = when.toISOString().slice(0, 10) } = {}) {
  const d = db(env);
  let launched = null;
  if (when.getUTCMinutes() % 5 === 2 || env.INSIGHTS_FAKE_AI === '1') launched = await queueLaunches(env, today).catch(() => null);
  const row = await d
    .prepare(`SELECT p.brand_id, p.stage, p.page, p.device, p.url, p.status, p.tries, b.name FROM pictures p JOIN brands b ON b.id = p.brand_id
      WHERE p.status IN ('find', 'queued') AND p.queued_at <= ? ORDER BY (p.status = 'find') DESC, p.queued_at, p.page, p.device LIMIT 1`)
    .bind(when.toISOString())
    .first();
  if (!row) return launched ? { step: 'launch', slug: launched } : null;
  if (row.status === 'find') return findStep(env, row);
  if (!browserFree) return { step: 'wait' };
  return shootStep(env, row);
}

export async function picturesOf(env, brandId) {
  const { results } = await db(env)
    .prepare(`SELECT stage, page, device, url, status, error, taken_at, queued_at, image IS NOT NULL AS has FROM pictures WHERE brand_id = ? ORDER BY queued_at`)
    .bind(brandId)
    .all();
  return results || [];
}

export async function pictureImage(env, brandId, stage, page, device) {
  const row = await db(env).prepare(`SELECT type, image FROM pictures WHERE brand_id = ? AND stage = ? AND page = ? AND device = ?`).bind(brandId, String(stage), String(page), String(device)).first();
  return row?.image ? { type: row.type || 'image/jpeg', bytes: new Uint8Array(row.image) } : null;
}

// Saves the site and the page list from the form: one address a line, the homepage first. Every address
// must be on the client's own site.
export async function savePages(env, brand, { site, pages }) {
  const home = safeSite(site);
  if (!home) return { ok: false, error: 'That website address can’t be used. It needs to be the store’s own public site, for example example.co.uk.' };
  const origin = new URL(home).origin;
  const list = [{ key: 'home', label: 'Homepage', url: `${origin}/` }];
  const lines = String(pages || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    let u;
    try {
      u = new URL(/^https?:\/\//i.test(line) ? line : line.startsWith('/') ? `${origin}${line}` : `https://${line}`);
    } catch {
      return { ok: false, error: `“${line.slice(0, 60)}” isn’t an address.` };
    }
    if (hostOf(u.href) !== hostOf(origin)) return { ok: false, error: `“${line.slice(0, 60)}” isn’t on ${hostOf(origin)}.` };
    const path = u.pathname.replace(/\/+$/, '') || '/';
    if (path === '/') continue;
    const key = /^\/collections\//.test(path) && !list.some((p) => p.key === 'collection') ? 'collection' : /\/products\//.test(path) && !list.some((p) => p.key === 'product') ? 'product' : /^\/(cart|basket)$/.test(path) && !list.some((p) => p.key === 'basket') ? 'basket' : `page${list.length}`;
    const label = key === 'collection' ? 'Collection' : key === 'product' ? 'Product' : key === 'basket' ? 'Basket' : labelOf(path);
    if (!list.some((p) => p.url === `${origin}${path}`)) list.push({ key, label, url: `${origin}${path}` });
    if (list.length >= MAX_PAGES) break;
  }
  await db(env).prepare(`UPDATE brands SET picture_pages = ?, updated_at = ? WHERE id = ?`).bind(JSON.stringify({ site: `${origin}/`, pages: lines.length ? list : [], found_at: now() }), now(), brand.id).run();
  return { ok: true, found: lines.length ? list.length : 0 };
}

export const PICTURES_CSS = `
.pic-stages { display: flex; gap: 24px; overflow-x: auto; padding-bottom: 8px; }
.pic-stage { flex: 0 0 auto; }
.pic-stage h3 { font: 500 14px/1.3 var(--display); letter-spacing: 0.02em; margin: 0 0 8px; }
.pic-stage h3 span { color: var(--muted); font-weight: 400; }
.pic-pair { display: flex; gap: 12px; align-items: flex-start; }
.pic-pair a, .pic-pair .pic-none { display: block; border: 1px solid var(--line); background: var(--sunken, #f4f4f4); overflow: hidden; height: 320px; }
.pic-pair .phone { width: 110px; }
.pic-pair .desktop { width: 260px; }
.pic-pair img { display: block; width: 100%; height: auto; }
.pic-none { font: 400 13px/1.4 var(--serif); color: var(--muted); padding: 12px; box-sizing: border-box; }
@media (max-width: 700px) { .pic-pair a, .pic-pair .pic-none { height: 240px; } .pic-pair .phone { width: 84px; } .pic-pair .desktop { width: 200px; } }
`;

const btn = (action, slug, label, wait, kind = 'ghost') => `<button type="button" class="${kind}" data-action="${action}" data-token="${esc(slug)}" data-label="${esc(label)}" data-wait="${esc(wait)}">${esc(label)}</button>`;

export function picturesPage({ base, brand, rows = [], shell }) {
  const info = infoOf(brand);
  const here = `/admin/brands/${brand.slug}/pictures/`;
  const waiting = rows.filter((r) => r.status === 'queued' || r.status === 'find').length;
  const finding = rows.some((r) => r.status === 'find');
  const failed = rows.filter((r) => r.status === 'failed');
  const stagesUsed = STAGES.filter(([k]) => rows.some((r) => r.stage === k && r.page));
  const cell = (stage, page, device) => {
    const r = rows.find((x) => x.stage === stage && x.page === page.key && x.device === device);
    if (r?.has) return `<a class="${device}" href="${here}${stage}/${esc(page.key)}-${device}/" target="_blank" rel="noopener"><img src="${here}${stage}/${esc(page.key)}-${device}/?t=${encodeURIComponent(r.taken_at || '')}" alt="${esc(`${page.label} on a ${device}, ${STAGE_LABEL[stage].toLowerCase()}`)}" loading="lazy"></a>`;
    const why = !r ? 'Not taken.' : r.status === 'failed' ? r.error || 'It did not work.' : 'On its way.';
    return `<div class="pic-none ${device}">${esc(why)}</div>`;
  };
  const taken = (stage) => {
    const dates = rows.filter((r) => r.stage === stage && r.taken_at).map((r) => r.taken_at).sort();
    return dates.length ? fmtDate(dates[0].slice(0, 10)) : '';
  };
  const sections = info.pages.length && stagesUsed.length
    ? info.pages
        .map((p) => `<section class="sec full"><h2>${esc(p.label)}</h2>
      <p class="sec-note"><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(p.url.replace(/^https?:\/\//, ''))}</a></p>
      <div class="pic-stages">${stagesUsed.map(([k, label]) => `<div class="pic-stage"><h3>${esc(label)} <span>${esc(taken(k))}</span></h3><div class="pic-pair">${cell(k, p, 'phone')}${cell(k, p, 'desktop')}</div></div>`).join('')}</div>
    </section>`)
        .join('')
    : `<p class="empty">${finding ? 'Finding the pages to photograph. Give it a minute or two.' : info.site ? 'No pictures yet. Press Take the before pictures, or Take now.' : 'No website address yet. Add it below and the pictures can start.'}</p>`;
  const status = waiting ? `<p class="sec-note"><b>${waiting} ${waiting === 1 ? 'picture' : 'pictures'} on ${waiting === 1 ? 'its' : 'their'} way.</b> One a minute, in the background. Refresh to see them land.</p>` : '';
  const problems = failed.length ? `<p class="sec-note"><b>${failed.length} did not work.</b> ${esc(failed[0].error || '')} Press Take now to try the pages again.</p>` : '';
  const hasBefore = rows.some((r) => r.stage === 'before');
  const body = `<style>${PICTURES_CSS}</style>
  ${masthead('Insights', 'Admin')}
  <h1>${eyebrow(brand.name)}Pictures</h1>
  <p class="sec-note">The same pages photographed when the contract was signed, at launch and now, on a phone and a desktop. For you only: the client doesn't see this page.</p>
  ${status}${problems}
  <p class="btn-row">${btn('pictures-now', brand.slug, 'Take now', 'Queuing…', 'ghost primary')}${hasBefore ? '' : btn('pictures-before', brand.slug, 'Take the before pictures', 'Queuing…')}<a class="ghost" href="/admin/brands/${esc(brand.slug)}/pack/">Case study pack</a></p>
  <div id="msg" class="status" role="status" hidden></div>
  ${sections}
  <section class="sec full" id="pages"><h2>Pages to photograph</h2>
    <p class="sec-note">The homepage is always first. Add up to five more, one address a line. Leave the list empty and the pages are found from the homepage: a collection, a product and the basket.</p>
    <form class="form" data-save="pictures-pages" data-token="${esc(brand.slug)}">
      <label class="wide"><span>Website</span><input name="site" value="${esc(info.site.replace(/^https?:\/\//, '').replace(/\/$/, ''))}" placeholder="example.co.uk" maxlength="200"></label>
      <label class="wide"><span>Pages</span><textarea name="pages" rows="5" maxlength="2000" spellcheck="false" placeholder="/collections/best-sellers&#10;/products/example&#10;/cart">${esc(info.pages.filter((p) => p.key !== 'home').map((p) => new URL(p.url).pathname).join('\n'))}</textarea></label>
      <div class="wide"><button type="submit" class="btn">Save pages</button></div>
      <p class="status wide" role="status" hidden></p>
    </form>
  </section>`;
  return shell({ base, title: `Pictures: ${brand.name}`, body, bar: topBar(backLink(`/admin/brands/${brand.slug}/`, brand.name)) });
}
