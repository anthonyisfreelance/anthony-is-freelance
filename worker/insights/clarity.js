// Microsoft Clarity: how people behave on the site. Clarity's Data Export API gives numbers only
// (no heatmaps or recordings), for the last 1 to 3 days, 10 calls per project per day (checked
// 28 Nov 2026). So the platform saves one snapshot a day, two calls: the whole site and by page.
// The history builds from the first snapshot; the Behaviour tab reads the last 28 days of it.
//
// The token is per Clarity project and lives as a Cloudflare secret named after the brand
// (CLARITY_TOKEN_<SLUG>), never in the database. The project id on the brand is for links only.
//
// Clarity only documents the Traffic block of its response, so every other field is read
// defensively: a missing field shows as a dash, and the raw first row of each block is kept on
// each day so the reading can be put right later from saved data.

import { esc, fmtDate } from '../docs/shared.js';
import { tabHero } from './hero.js';
import { info } from './info.js';
import { db, now, parse, brandOf } from './db.js';
import { latestAudit } from './audit.js';
import { capture, cleanColour, homepageOf } from './screen.js';
import { phoneTile, ARROW } from './parts.js';
import { num, rangeShort } from './ga4view.js';

const API = 'https://www.clarity.ms/export-data/api/v1/project-live-insights';
const DAYS = 28;
const TOP_PAGES = 60;
const MIN_PAGE_SESSIONS = 20;
const SHOTS = 3;

export const claritySecret = (slug) => `CLARITY_TOKEN_${String(slug).toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`;
const tokenOf = (env, brand) => String(env[claritySecret(brand.slug)] || '').trim();
export const clarityReady = (env, brand) => env.INSIGHTS_FAKE_CLARITY === '1' || !!tokenOf(env, brand);

export class ClarityError extends Error {}

/* ---------- The API ---------- */

async function exportCall(env, brand, params) {
  const q = new URLSearchParams({ numOfDays: '1', ...params });
  if (env.INSIGHTS_FAKE_CLARITY === '1') return fakeExport(params);
  let res;
  try {
    res = await fetch(`${env.CLARITY_URL || API}?${q}`, { headers: { authorization: `Bearer ${tokenOf(env, brand)}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(60000) });
  } catch {
    throw new ClarityError('Could not reach Clarity.');
  }
  if (res.status === 401) throw new ClarityError('Clarity did not accept the token. Make a new one in Clarity (Settings, Data Export) and replace the secret.');
  if (res.status === 403) throw new ClarityError('That token is for a different Clarity project.');
  if (res.status === 429) throw new ClarityError('Clarity’s limit of 10 calls a day is used up. It resets tomorrow.');
  if (!res.ok) throw new ClarityError(`Clarity said ${res.status}.`);
  const json = await res.json();
  if (!Array.isArray(json)) throw new ClarityError('Clarity sent something unexpected.');
  return json;
}

/* ---------- Reading a response ---------- */

const n = (v) => {
  const x = Number(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(x) ? x : null;
};
const keyOf = (name) => String(name || '').toLowerCase().replace(/[^a-z]/g, '');
// The frustration signals, by Clarity's metric name squashed to letters.
export const SIGNALS = {
  rageclickcount: 'rage',
  deadclickcount: 'dead',
  quickbackclick: 'quickback',
  excessivescroll: 'excessive',
  scripterrorcount: 'script',
  errorclickcount: 'errorClick',
};
const pick = (row, ...names) => {
  for (const want of names) {
    const k = Object.keys(row).find((x) => x.toLowerCase() === want.toLowerCase());
    if (k != null && n(row[k]) != null) return n(row[k]);
  }
  return null;
};
// The page a URL row is about: the field named Url (or URL), or any value that is a web address.
const urlOf = (row) => {
  const k = Object.keys(row).find((x) => /^url$/i.test(x)) || Object.keys(row).find((x) => /^https?:\/\//i.test(String(row[x])));
  return k ? cleanPage(row[k]) : '';
};
export function cleanPage(raw) {
  try {
    const u = new URL(String(raw));
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    u.search = '';
    u.hash = '';
    return u.href.slice(0, 500);
  } catch {
    return '';
  }
}

// One block's numbers: sessions and the share with the signal for frustration blocks, scroll
// depth, time, or the traffic figures.
function readRow(kind, row) {
  if (kind === 'traffic') return { sessions: pick(row, 'totalSessionCount', 'sessionsCount'), bots: pick(row, 'totalBotSessionCount'), users: pick(row, 'distantUserCount'), pps: pick(row, 'PagesPerSessionPercentage', 'pagesPerSession') };
  if (kind === 'scroll') return { scroll: pick(row, 'averageScrollDepth', 'scrollDepth', 'avgScrollDepth') };
  if (kind === 'time') return { active: pick(row, 'activeTime', 'averageActiveTime'), total: pick(row, 'totalTime', 'averageTotalTime') };
  return { pct: pick(row, 'sessionsWithMetricPercentage', 'percentage'), sessions: pick(row, 'sessionsCount', 'totalSessionCount'), count: pick(row, 'subTotal', 'count') };
}
const kindOf = (metricName) => {
  const k = keyOf(metricName);
  if (k === 'traffic') return 'traffic';
  if (k === 'scrolldepth') return 'scroll';
  if (k === 'engagementtime') return 'time';
  if (SIGNALS[k]) return SIGNALS[k];
  if (k === 'device') return 'device';
  return null;
};

// A day from the two calls: the whole site (no dimension) and by page (dimension1=URL).
export function readDay(site, byPage) {
  const totals = {};
  const sample = {};
  const devices = [];
  for (const block of site || []) {
    const kind = kindOf(block.metricName);
    const rows = Array.isArray(block.information) ? block.information : [];
    if (rows[0]) sample[block.metricName] = rows[0];
    if (!kind) continue;
    if (kind === 'device') {
      for (const r of rows.slice(0, 6)) {
        const name = String(r.name || r.Device || r.device || '').slice(0, 40);
        const sessions = pick(r, 'sessionsCount', 'totalSessionCount', 'count');
        if (name) devices.push({ name, sessions });
      }
      continue;
    }
    if (rows[0]) totals[kind] = readRow(kind, rows[0]);
  }
  const pages = new Map();
  for (const block of byPage || []) {
    const kind = kindOf(block.metricName);
    if (!kind || kind === 'device') continue;
    for (const r of Array.isArray(block.information) ? block.information : []) {
      const url = urlOf(r);
      if (!url) continue;
      const p = pages.get(url) || { url };
      p[kind] = readRow(kind, r);
      pages.set(url, p);
    }
  }
  const sessionsOf = (p) => p.traffic?.sessions ?? Math.max(0, ...Object.values(SIGNALS).map((k) => p[k]?.sessions || 0));
  const list = [...pages.values()].sort((a, b) => sessionsOf(b) - sessionsOf(a)).slice(0, TOP_PAGES).map((p) => ({ ...p, sessions: sessionsOf(p) }));
  return { totals, pages: list, devices, sample };
}

/* ---------- Saving a day ---------- */

// Takes today's snapshot for a brand, unless there is one. The day saved is yesterday: the call
// covers the 24 hours before it, and the cron makes it in the morning.
export async function snapshot(env, brand, today) {
  const day = addDays(today, -1);
  const d = db(env);
  const have = await d.prepare(`SELECT 1 FROM clarity_days WHERE brand_id = ? AND day = ?`).bind(brand.id, day).first();
  if (have) return { ok: true, day, skipped: true };
  const [site, byPage] = await Promise.all([exportCall(env, brand, {}), exportCall(env, brand, { dimension1: 'URL' })]);
  const data = readDay(site, byPage);
  await d.prepare(`INSERT INTO clarity_days (brand_id, day, data, fetched_at) VALUES (?, ?, ?, ?) ON CONFLICT(brand_id, day) DO NOTHING`).bind(brand.id, day, JSON.stringify(data), now()).run();
  return { ok: true, day };
}

const addDays = (day, k) => new Date(Date.parse(`${day}T12:00:00Z`) + k * 864e5).toISOString().slice(0, 10);

// The brands due a snapshot today (the cron calls this once an hour from 7am UK).
export async function clarityDue(env, today) {
  const { results } = await db(env)
    .prepare(`SELECT * FROM brands b WHERE b.active = 1 AND NOT EXISTS (SELECT 1 FROM clarity_days c WHERE c.brand_id = b.id AND c.day = ?)`)
    .bind(addDays(today, -1))
    .all();
  return results;
}

/* ---------- The last 28 days ---------- */

// Adds days up: sessions summed, shares and scroll depth weighted by sessions.
export function behaviourOf(days) {
  const t = { sessions: 0, days: days.length, first: null, last: null };
  const w = {};
  const add = (key, value, weight) => {
    if (value == null || !weight) return;
    w[key] = w[key] || { v: 0, n: 0 };
    w[key].v += value * weight;
    w[key].n += weight;
  };
  const pages = new Map();
  const devices = new Map();
  for (const { day, data } of days) {
    t.first = !t.first || day < t.first ? day : t.first;
    t.last = !t.last || day > t.last ? day : t.last;
    const s = data.totals?.traffic?.sessions || 0;
    t.sessions += s;
    add('scroll', data.totals?.scroll?.scroll, s);
    add('active', data.totals?.time?.active, s);
    for (const k of Object.values(SIGNALS)) add(k, data.totals?.[k]?.pct, s);
    for (const p of data.pages || []) {
      const e = pages.get(p.url) || { url: p.url, sessions: 0, w: {} };
      const ps = p.sessions || 0;
      e.sessions += ps;
      const padd = (key, value) => {
        if (value == null || !ps) return;
        e.w[key] = e.w[key] || { v: 0, n: 0 };
        e.w[key].v += value * ps;
        e.w[key].n += ps;
      };
      padd('scroll', p.scroll?.scroll);
      for (const k of Object.values(SIGNALS)) padd(k, p[k]?.pct);
      pages.set(p.url, e);
    }
    for (const dv of data.devices || []) devices.set(dv.name, (devices.get(dv.name) || 0) + (dv.sessions || 0));
  }
  const avg = (o, k) => (o[k] && o[k].n ? o[k].v / o[k].n : null);
  for (const k of ['scroll', 'active', ...Object.values(SIGNALS)]) t[k] = avg(w, k);
  const list = [...pages.values()].map((e) => {
    const out = { url: e.url, sessions: e.sessions, scroll: avg(e.w, 'scroll') };
    for (const k of Object.values(SIGNALS)) out[k] = avg(e.w, k);
    // Friction: the share of visits with a rage click, a dead click or a quick back, added up.
    out.friction = (out.rage || 0) + (out.dead || 0) + (out.quickback || 0);
    return out;
  });
  const worst = list.filter((p) => p.sessions >= MIN_PAGE_SESSIONS && p.friction > 0).sort((a, b) => b.friction - a.friction || b.sessions - a.sessions);
  return { totals: t, worst, pages: list.sort((a, b) => b.sessions - a.sessions), devices: [...devices.entries()].map(([name, sessions]) => ({ name, sessions })).sort((a, b) => b.sessions - a.sessions) };
}

export async function clarityDays(env, brandId, today) {
  const { results } = await db(env)
    .prepare(`SELECT day, data FROM clarity_days WHERE brand_id = ? AND day >= ? AND day <= ? ORDER BY day`)
    .bind(brandId, addDays(today, -DAYS), today)
    .all();
  return results.map((r) => ({ day: r.day, data: parse(r.data, {}) }));
}

/* ---------- Phone screenshots of the pages it flags ---------- */

// tall: the whole page as well, top to bottom (the shop floor's page scrolls on the Overview).
export async function shootPages(env, brand, urls, { tall = false } = {}) {
  const d = db(env);
  let taken = 0;
  for (const url of urls.slice(0, SHOTS)) {
    const shot = await capture(env, url, new URL(url).pathname, { tall });
    await d
      .prepare(`INSERT INTO page_shots (brand_id, url, type, image, tint, taken_at, tall, tall_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(brand_id, url) DO UPDATE SET type = excluded.type, image = excluded.image, tint = excluded.tint, taken_at = excluded.taken_at,
        tall = coalesce(excluded.tall, page_shots.tall), tall_type = coalesce(excluded.tall_type, page_shots.tall_type)`)
      .bind(brand.id, url, shot.type, shot.bytes, cleanColour(shot.tint), now(), shot.tall || null, shot.tallType || null)
      .run();
    taken++;
  }
  return taken;
}

export async function pageShots(env, brandId) {
  const { results } = await db(env).prepare(`SELECT url, tint, taken_at, tall IS NOT NULL AS has_tall FROM page_shots WHERE brand_id = ? AND image IS NOT NULL`).bind(brandId).all();
  return new Map(results.map((r) => [r.url, r]));
}

export async function pageShotImage(env, brandId, url, { tall = false } = {}) {
  const row = await db(env).prepare(`SELECT type, image, tall, tall_type FROM page_shots WHERE brand_id = ? AND url = ?`).bind(brandId, url).first();
  if (tall && row?.tall) return { bytes: new Uint8Array(row.tall), type: row.tall_type };
  return row?.image ? { bytes: new Uint8Array(row.image), type: row.type } : null;
}

// The page on the Overview's shop floor: the most visited page after the homepage, from Clarity.
// The homepage itself is at the top of the Overview.
// The shop floor's page: the most visited landing page after the homepage, from the latest GA4
// audit, else from Clarity.
export function floorPage(b, audit = null, brand = null) {
  const home = brand ? homepageOf(brand) : null;
  if (home) {
    const top = (audit?.data?.landing || []).find((l) => {
      const p = String(l.page || '');
      return p.startsWith('/') && p !== '/' && !/^\/(\?|#)/.test(p) && !/not set/i.test(p);
    });
    if (top) {
      try {
        return { url: new URL(top.page, home).href, sessions: top.sessions, from: 'ga4' };
      } catch {
        /* fall through to Clarity */
      }
    }
  }
  return (b?.pages || []).find((p) => {
    try {
      return new URL(p.url).pathname !== '/';
    } catch {
      return false;
    }
  }) || null;
}

// Kept fresh without pressing anything: one client a cron tick whose shop-floor page has no
// whole-page picture from the last week is photographed. A try that fails is noted, so it waits a
// day before the next.
export async function floorSweep(env, today) {
  if (env.INSIGHTS_FAKE_AI !== '1' && !env.BROWSER) return null;
  const d = db(env);
  const { results } = await d.prepare(`SELECT * FROM brands WHERE active = 1 AND (EXISTS (SELECT 1 FROM clarity_days c WHERE c.brand_id = brands.id) OR EXISTS (SELECT 1 FROM audits a WHERE a.brand_id = brands.id)) ORDER BY id`).all();
  for (const row of results) {
    const brand = brandOf(row);
    const p = floorPage(behaviourOf(await clarityDays(env, brand.id, today)), await latestAudit(env, brand.id), brand);
    if (!p) continue;
    const had = await d.prepare(`SELECT taken_at, tall IS NOT NULL AS has_tall FROM page_shots WHERE brand_id = ? AND url = ?`).bind(brand.id, p.url).first();
    if (had?.has_tall && Date.now() - Date.parse(had.taken_at) < 7 * 864e5) continue;
    if (had && !had.has_tall && Date.now() - Date.parse(had.taken_at) < 864e5) continue;
    try {
      await shootPages(env, brand, [p.url], { tall: true });
    } catch (e) {
      console.error('[insights] shop floor shot', brand.id, e.message);
      await d.prepare(`INSERT INTO page_shots (brand_id, url, taken_at) VALUES (?, ?, ?) ON CONFLICT(brand_id, url) DO UPDATE SET taken_at = excluded.taken_at`).bind(brand.id, p.url, now()).run();
    }
    return { brand: brand.id, url: p.url };
  }
  return null;
}

/* ---------- The tab ---------- */

const pct = (v) => (v == null ? '–' : `${v < 10 && v > 0 ? Math.round(v * 10) / 10 : Math.round(v)}%`);
const oneIn = (v) => (v && v > 0 ? `about 1 in ${Math.max(2, Math.round(100 / v))}` : null);
const pathOf = (url) => {
  try {
    const u = new URL(url);
    return u.pathname === '/' ? 'Homepage' : decodeURIComponent(u.pathname);
  } catch {
    return url;
  }
};
const seconds = (v) => (v == null ? '–' : v >= 90 ? `${Math.round(v / 60)} min` : `${Math.round(v)} s`);

export const MEANS = {
  rage: 'Clicked the same spot again and again, usually because nothing happened.',
  dead: 'Clicked something that isn’t a link or a button.',
  quickback: 'Opened a page and went straight back.',
  excessive: 'Scrolled up and down more than usual, often hunting for something.',
  script: 'Hit a JavaScript error. Something on the page may have stopped working.',
};

// The one line for a page: its biggest signal, in words.
export function pageLine(p) {
  const top = ['rage', 'dead', 'quickback'].map((k) => [k, p[k] || 0]).sort((a, b) => b[1] - a[1])[0];
  if (!top || !top[1]) return '';
  const words = { rage: 'rage-click here', dead: 'click something that does nothing', quickback: 'leave straight back' };
  return `${oneIn(top[1]) ? oneIn(top[1]).replace(/^a/, 'A') : 'Some'} visits ${words[top[0]]}.`;
}

export function behaviourHeadline(b) {
  const t = b.totals;
  if (!t.sessions) return '';
  const out = [`Across ${num(t.sessions)} visits, ${pct(t.rage)} hit a rage click, ${pct(t.dead)} a dead click and ${pct(t.quickback)} went straight back.`];
  const w = b.worst[0];
  if (w) out.push(`${pathOf(w.url)} is where it happens most: ${pageLine(w).charAt(0).toLowerCase()}${pageLine(w).slice(1)}`);
  return out.join(' ');
}

export function behaviourTab({ brand, ready, days, shots = new Map(), today, secret, sample = false, hrefs = {} }) {
  const b = behaviourOf(days);
  const t = b.totals;
  const project = String(brand.clarity_project || '').trim();
  const clarityLink = project ? `https://clarity.microsoft.com/projects/view/${encodeURIComponent(project)}/dashboard` : 'https://clarity.microsoft.com/projects';
  const fetchBtn = ready ? `<button type="button" class="ghost small" data-action="clarity-fetch" data-token="${sample ? 'SAMPLE' : esc(brand.slug)}" data-label="Save today’s snapshot" data-wait="Asking Clarity…">Save today’s snapshot</button>` : '';
  if (!ready) {
    return `<p class="empty">No behaviour numbers yet.</p><section class="sec full" data-admin><h2>Connect Microsoft Clarity</h2>
      <ol class="setup">
        <li>Clarity needs to be on the site. On Shopify, the Microsoft Clarity app does it in a few clicks.</li>
        <li>In Clarity, open the project, then Settings, Data Export, and Generate new API token. Name it <code>insights</code>.</li>
        <li>In Cloudflare, add it to the site worker as a secret named <code>${esc(secret)}</code>. Don’t paste it anywhere else.</li>
        <li>Optional: put the Clarity project id in Settings, so the links here open the right project.</li>
      </ol>
      <p class="sec-note">Clarity’s API gives numbers for the last 24 hours only, so the history builds from the first day it’s connected: one snapshot every morning.</p></section>`;
  }
  if (!t.days) {
    return `<p class="empty">No behaviour numbers for this date.</p><div class="run-bar"><div class="grow">No snapshots yet<span>The first one is saved tomorrow morning, or now with the button.</span></div>${fetchBtn}</div>`;
  }
  const ABOUT = { 'Rage clicks': 'rage', 'Dead clicks': 'dead', 'Quick backs': 'quickback' };
  const card = (label, value, means, lead = false) => `<div class="ga-card${lead ? ' lead' : ''}"><p class="lbl">${esc(label)}${info(ABOUT[label] || '')}</p><p class="big">${value}</p><p class="means">${esc(means)}</p></div>`;
  const worst = b.worst.slice(0, 5);
  const shotSrc = (url) => (sample ? hrefs.shot?.(url) : `/admin/brands/${brand.slug}/page-shot/?u=${encodeURIComponent(url)}&t=${encodeURIComponent(shots.get(url)?.taken_at || '')}`);
  const rows = worst
    .map((p, i) => {
      const shot = shots.get(p.url);
      const chips = [['Rage clicks', p.rage], ['Dead clicks', p.dead], ['Quick backs', p.quickback], ['Script errors', p.script]]
        .filter(([, v]) => v != null)
        .map(([l, v]) => `<li><b>${pct(v)}</b> ${esc(l)}</li>`)
        .join('');
      return `<li class="bh-page${shot ? '' : ' no-shot'}">
        ${shot ? `<div class="bh-shot">${phoneTile(pathOf(p.url), { src: shotSrc(p.url), taken_at: shot.taken_at, alt: `${pathOf(p.url)} on a phone` })}<p class="bh-when">${esc(pathOf(p.url))} on a phone, ${esc(fmtDate(shot.taken_at))}</p></div>` : ''}
        <div class="bh-body">
          <span class="n">${String(i + 1).padStart(2, '0')}</span>
          <h3>${esc(pathOf(p.url))}</h3>
          <p class="bh-line">${esc(pageLine(p))}</p>
          <ul class="bh-chips">${chips}<li><b>${num(p.sessions)}</b> visits</li>${p.scroll != null ? `<li><b>${pct(p.scroll)}</b> scrolled on average</li>` : ''}</ul>
          <p class="bh-links"><a href="${esc(p.url)}" rel="noopener noreferrer" target="_blank">Open the page</a> · <a href="${esc(clarityLink)}" rel="noopener noreferrer" target="_blank">Heatmap and recordings in Clarity</a></p>
        </div></li>`;
    })
    .join('');
  const shootBtn = worst.length && !sample ? `<button type="button" class="ghost small" data-action="clarity-shots" data-token="${esc(brand.slug)}" data-label="Take phone screenshots" data-wait="Taking screenshots of ${Math.min(SHOTS, worst.length)} pages…">Take phone screenshots</button>` : '';
  const all = b.pages.slice(0, 15)
    .map((p) => `<tr><td>${esc(pathOf(p.url))}</td><td class="r">${num(p.sessions)}</td><td class="r">${pct(p.rage)}</td><td class="r">${pct(p.dead)}</td><td class="r">${pct(p.quickback)}</td><td class="r">${pct(p.scroll)}</td></tr>`)
    .join('');
  const deviceTotal = b.devices.reduce((s, d) => s + (d.sessions || 0), 0);
  const devices = b.devices.length && deviceTotal ? `<p class="sec-note">Devices: ${b.devices.map((d) => `${esc(d.name)} ${Math.round((d.sessions / deviceTotal) * 100)}%`).join(', ')}.</p>` : '';
  return `<div class="run-bar"><div class="grow">${t.days === 1 ? 'One day saved' : `${t.days} days saved`}, ${esc(fmtDate(t.first))} to ${esc(fmtDate(t.last))}<span>A snapshot is saved every morning. The page reads the last ${DAYS} days.</span></div>${fetchBtn}</div>
  ${tabHero({ eyebrow: 'What people do on your site', title: 'How people use the site', copy: esc(behaviourHeadline(b)) })}
  <section class="summary ga2 ov" aria-label="Behaviour">
    <div class="ga-head"><div><p class="ga-when">${esc(rangeShort(t.first, t.last))}</p></div>
      <a class="ov-link out" href="${esc(clarityLink)}" rel="noopener noreferrer" target="_blank">Open Clarity${ARROW}</a></div>
    <div class="ga-cards">
      ${card('Visits', num(t.sessions), `Recorded by Clarity over ${t.days === 1 ? 'one day' : `${t.days} days`}, bots left out.`, true)}
      ${card('Rage clicks', pct(t.rage), `Of visits. ${MEANS.rage}`)}
      ${card('Dead clicks', pct(t.dead), `Of visits. ${MEANS.dead}`)}
      ${card('Quick backs', pct(t.quickback), `Of visits. ${MEANS.quickback}`)}
    </div>
    <p class="bh-more">Scroll depth ${pct(t.scroll)} on average · active time ${seconds(t.active)} a visit · excessive scrolling ${pct(t.excessive)} · script errors ${pct(t.script)} of visits</p>
  </section>
  <section class="sec full"><h2>Pages to look at first</h2>
    <p class="sec-note">Pages with at least ${MIN_PAGE_SESSIONS} visits, ranked by the share of visits with a rage click, a dead click or a quick back. Open each in Clarity to watch the recordings and see the heatmap.</p>
    ${shootBtn}
    ${rows ? `<ol class="bh-pages">${rows}</ol>` : '<p class="muted">No page stands out yet.</p>'}
  </section>
  <section class="sec full"><h2>Most visited pages</h2>
    <div class="table-wrap"><table><thead><tr><th>Page</th><th class="r">Visits</th><th class="r">Rage</th><th class="r">Dead</th><th class="r">Quick back</th><th class="r">Scrolled</th></tr></thead><tbody>${all || '<tr><td colspan="6" class="muted">No pages yet.</td></tr>'}</tbody></table></div>
    ${devices}
  </section>
  <section class="fine method"><h2>Method</h2><div class="cols"><p>From Microsoft Clarity’s Data Export API: one snapshot a morning of the 24 hours before, for the whole site and by page (the ${TOP_PAGES} busiest pages each day). Shares are of visits, weighted by visits across days. Clarity’s API has no heatmaps or recordings; those are in Clarity itself.</p><p>Clarity samples very busy sites and leaves out bots it spots, so its visit counts won’t match GA4.</p></div></section>`;
}

export const CLARITY_CSS = `
.bh-more { margin-top: 24px; font: 400 15px/1.5 var(--serif); color: #bdbdbd; }
.bh-pages { list-style: none; margin: 24px 0 0; padding: 0; display: grid; gap: 40px; }
.bh-page { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 48px; align-items: start; padding-top: 32px; border-top: 1px solid var(--line, #d9d9d9); }
.bh-shot .ov-phone { margin: 0; }
.bh-when { margin: 12px 0 0; font: 500 12px/1.4 var(--display); color: var(--muted); }
.bh-page.no-shot { grid-template-columns: minmax(0, 1fr); }
.bh-page .phone { margin: 0; }
.bh-page .phone figcaption { margin-top: 10px; font: 500 12px/1.4 var(--display); color: var(--muted); text-align: center; }
.bh-body .n { font: 400 40px/1 var(--display); color: var(--blue); }
.bh-body h3 { margin: 12px 0 0; font: 500 24px/1.25 var(--display); overflow-wrap: anywhere; }
.bh-line { margin: 10px 0 0; font: 400 18px/1.45 var(--serif); }
.bh-chips { list-style: none; margin: 16px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.bh-chips li { padding: 6px 10px; background: var(--box); font: 400 14px/1.3 var(--serif); }
.bh-chips b { font: 500 15px/1 var(--display); }
.bh-links { margin: 16px 0 0; font: 400 15px/1.4 var(--serif); }
.setup { margin: 16px 0 0; padding-left: 20px; font: 400 17px/1.55 var(--serif); }
.setup li + li { margin-top: 8px; }
@media (max-width: 760px) {
  .bh-page { grid-template-columns: 1fr; }
}
`;

/* ---------- Fake Clarity (INSIGHTS_FAKE_CLARITY=1) ---------- */

// Shaped like Clarity's response: the Traffic block as documented, the rest as best known.
export function fakeExport(params = {}) {
  const pages = ['/', '/collections/jackets/', '/products/harbour-smock/', '/pages/delivery/', '/cart/', '/products/tide-beanie/'].map((p) => `https://saltwatersupply.example${p}`);
  const sig = (name, base) => ({ metricName: name, information: (params.dimension1 ? pages : [null]).map((url, i) => ({ sessionsCount: String(params.dimension1 ? 400 - i * 55 : 1800), sessionsWithMetricPercentage: Math.round((base + (url ? (i % 3) * base * 0.8 : 0)) * 100) / 100, sessionsWithoutMetricPercentage: 100 - base, pagesViews: '2100', subTotal: String(Math.round(base * 18)), ...(url ? { Url: `${url}?utm_source=x` } : {}) })) });
  return [
    { metricName: 'Traffic', information: (params.dimension1 ? pages : [null]).map((url, i) => ({ totalSessionCount: String(params.dimension1 ? 400 - i * 55 : 1800), totalBotSessionCount: '120', distantUserCount: '1500', PagesPerSessionPercentage: 2.1, ...(url ? { Url: url } : {}) })) },
    { metricName: 'ScrollDepth', information: (params.dimension1 ? pages : [null]).map((url, i) => ({ averageScrollDepth: 62 - i * 6, ...(url ? { Url: url } : {}) })) },
    { metricName: 'EngagementTime', information: [{ totalTime: 140, activeTime: 61 }] },
    sig('DeadClickCount', 7.5),
    sig('RageClickCount', 2.4),
    sig('QuickbackClick', 9.1),
    sig('ExcessiveScroll', 1.2),
    sig('ScriptErrorCount', 0.8),
    sig('ErrorClickCount', 0.3),
    ...(params.dimension1 ? [] : [{ metricName: 'Device', information: [{ name: 'Mobile', sessionsCount: '1260' }, { name: 'PC', sessionsCount: '480' }, { name: 'Tablet', sessionsCount: '60' }] }]),
  ];
}
