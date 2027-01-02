// Store snapshot: what a new enquiry's website looks like and runs on, ready before Anthony replies.
//
// When a real enquiry arrives with a website (worker/enquiry.js), the address is queued here. The
// cron then works through it one small step a minute, because one cron run on Workers Free gets
// 10 ms of CPU, 50 subrequests and 50 database queries:
//
//   1. read    the homepage, robots.txt and llms.txt are fetched and read for the platform, the
//              Shopify theme, the apps that show in the page's code, schema and AI crawler rules;
//   2. picture a phone screenshot and the whole page, with the browser the PDFs use (every fifth
//              minute, and only when no other screenshot was taken that minute);
//   3. tell    the enquiry email to Anthony, with the snapshot in it (noticeTick, below).
//
// One email, not two (Anthony, 29 December 2026: the snapshot belongs in the enquiry email itself).
// So for an enquiry with a website the form holds its email to Anthony back: what was sent is kept
// here for a few minutes (`notice`), and the cron sends the one email as soon as the snapshot is
// done, usually two to three minutes after the enquiry. The enquiry is never left waiting on the
// snapshot: six minutes after it arrived the email goes regardless, with a line saying the
// snapshot wasn't ready, and `notice` is wiped the moment the email is sent. If the snapshot can't
// be queued at all, the form sends its email straight away, as it always did. The sender's own
// thank-you and the lead in the documents admin are immediate either way.
//
// The result also sits on the lead at docs.anthonyis.uk/admin/leads/, where Take again (or Take a
// snapshot, for a lead from before this was built) queues it once more. A lead added by hand gets
// one by itself. A snapshot from there sends no email and skips the daily cap.
//
// No model is asked anything, so a snapshot costs nothing (Anthony, 29 December 2026: the ChatGPT
// question is for paying clients, not enquiries).
//
// The address is typed by a stranger, so it is treated as hostile:
//   - only a public host name is accepted (no IP addresses, ports, logins, local or internal names,
//     and not this site), and only its homepage is opened;
//   - redirects are followed by hand, each hop checked the same way;
//   - the read stops at 10 seconds and 700 KB;
//   - the platform and apps are found by fixed patterns, never by a model, and everything read is
//     escaped wherever it is shown;
//   - enquiries marked as possible spam get no snapshot, and at most five a day run by themselves.
//
// Kept in D1 by the lead's token: the website address and what was found. The name, email and
// message are only there while an enquiry email is waiting to go (minutes). Deleted with the lead.

import { db, now, parse, ensureSchema } from './db.js';
import { capture, BlockedError } from './screen.js';
import { blockedBots, schemaTypes } from './competitors.js';
import { ukClock } from './runner.js';
import { layout, facts, button, ghostButton, note, enquiryNotice } from '../docs/emails.js';
import { rejectLink } from '../docs/reject.js';
import { resend } from '../docs/mail.js';
import { esc } from '../docs/shared.js';

export const DAILY_CAP = 5;
// How long the enquiry email waits for its snapshot before going without it.
export const NOTICE_WAIT_MS = 6 * 60 * 1000;
const MAX_HTML = 700_000;
const READ_MS = 10_000;
const HOPS = 3;
const UA = 'Mozilla/5.0 (compatible; InsightsCheck/1.0; +https://anthonyis.uk/)';

/* ---------- The address ---------- */

// Names that only mean something on a private network, or that are reserved for examples and tests.
const PRIVATE_ENDINGS = new Set(['local', 'localhost', 'localdomain', 'internal', 'intranet', 'lan', 'home', 'corp', 'test', 'invalid', 'example', 'onion', 'arpa']);
// Somewhere a business has a profile, not its own site: nothing there says what the store runs on.
const NOT_A_STORE = /(^|\.)(instagram|facebook|linkedin|tiktok|twitter|x|youtube|pinterest|etsy|ebay|amazon|google|linktr|notonthehighstreet)\.[a-z.]+$/;

// A public host name, lower case, or ''. The last part must start with a letter, which rules out
// every IP address.
export function safeHost(host) {
  const h = String(host || '').toLowerCase().replace(/\.$/, '');
  if (h.length > 253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(h)) return '';
  if (PRIVATE_ENDINGS.has(h.slice(h.lastIndexOf('.') + 1))) return '';
  if (h === 'anthonyis.uk' || h.endsWith('.anthonyis.uk')) return '';
  return h;
}

// The homepage to open for whatever was typed in the form's website box, or null.
export function safeSite(input) {
  let s = String(input || '').trim();
  if (!s || s.length > 300 || /\s/.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  let u;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password || u.port) return null;
  const h = safeHost(u.hostname);
  if (!h || NOT_A_STORE.test(h)) return null;
  return `https://${h}/`;
}

const hostOf = (url) => String(url || '').replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '');

/* ---------- Reading the page ---------- */

async function readCapped(res, max) {
  if (!res.body) return (await res.text()).slice(0, max);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;
  while (bytes < max) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    text += decoder.decode(value, { stream: true });
  }
  reader.cancel().catch(() => {});
  return text.slice(0, max);
}

// One page as text, following redirects by hand so every hop is checked.
export async function readText(url, max) {
  let at = url;
  for (let hop = 0; hop <= HOPS; hop++) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), READ_MS);
    try {
      const res = await fetch(at, { headers: { 'user-agent': UA, accept: 'text/html,text/plain,*/*' }, redirect: 'manual', signal: stop.signal, cf: { cacheTtl: 0 } });
      if (res.status >= 300 && res.status < 400) {
        let next;
        try {
          next = new URL(res.headers.get('location') || '', at);
        } catch {
          return { ok: false, status: 0, url: at, text: '', headers: null };
        }
        if (next.protocol === 'http:') next.protocol = 'https:';
        if (next.protocol !== 'https:' || next.port || next.username || next.password || !safeHost(next.hostname)) return { ok: false, status: 0, url: at, text: '', headers: null };
        at = next.href;
        continue;
      }
      return { ok: res.ok, status: res.status, url: at, text: res.ok ? await readCapped(res, max) : '', headers: res.headers };
    } catch {
      return { ok: false, status: 0, url: at, text: '', headers: null };
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, status: 0, url: at, text: '', headers: null };
}

/* ---------- What the page runs on ---------- */

// Apps that matter to a design or conversion project, by what shows in a page's code: the host a
// script loads from, or the app's name in a Shopify app embed. [name, kind, ...needles].
const APPS = [
  ['Klaviyo', 'Email and SMS', 'klaviyo'],
  ['Mailchimp', 'Email and SMS', 'chimpstatic', 'mailchimp'],
  ['Omnisend', 'Email and SMS', 'omnisend', 'omnisnippet'],
  ['Attentive', 'Email and SMS', 'attn.tv', 'attentivemobile'],
  ['Postscript', 'Email and SMS', 'postscript.io'],
  ['Privy', 'Pop-ups', 'privy.com'],
  ['Justuno', 'Pop-ups', 'justuno'],
  ['Judge.me', 'Reviews', 'judge.me', 'judgeme'],
  ['Yotpo', 'Reviews', 'yotpo'],
  ['Okendo', 'Reviews', 'okendo'],
  ['Stamped', 'Reviews', 'stamped.io'],
  ['Loox', 'Reviews', 'loox.io'],
  ['Trustpilot', 'Reviews', 'trustpilot'],
  ['Reviews.io', 'Reviews', 'reviews.io', 'reviews.co.uk'],
  ['Feefo', 'Reviews', 'feefo'],
  ['Recharge', 'Subscriptions', 'rechargepayments', 'rechargecdn', 'rechargeapps'],
  ['Skio', 'Subscriptions', 'skio.com'],
  ['Loop Subscriptions', 'Subscriptions', 'loopwork.co'],
  ['Seal Subscriptions', 'Subscriptions', 'sealsubscriptions'],
  ['Appstle', 'Subscriptions', 'appstle'],
  ['Bold', 'Subscriptions', 'boldapps.net'],
  ['Searchanise', 'Search and filters', 'searchanise'],
  ['Boost', 'Search and filters', 'boostcommerce'],
  ['Klevu', 'Search and filters', 'klevu'],
  ['Algolia', 'Search and filters', 'algolia'],
  ['Searchspring', 'Search and filters', 'searchspring'],
  ['Nosto', 'Recommendations', 'nosto.com'],
  ['Rebuy', 'Recommendations', 'rebuyengine'],
  ['LimeSpot', 'Recommendations', 'limespot'],
  ['Smile', 'Loyalty', 'smile.io'],
  ['LoyaltyLion', 'Loyalty', 'loyaltylion'],
  ['Octane AI', 'Quiz', 'octaneai'],
  ['Swym', 'Wishlist', 'swym'],
  ['Gorgias', 'Support chat', 'gorgias'],
  ['Zendesk', 'Support chat', 'zdassets', 'zendesk'],
  ['Tidio', 'Support chat', 'tidio'],
  ['Intercom', 'Support chat', 'intercom'],
  ['Hotjar', 'Recordings and testing', 'hotjar'],
  ['Microsoft Clarity', 'Recordings and testing', 'clarity.ms'],
  ['Lucky Orange', 'Recordings and testing', 'luckyorange'],
  ['Intelligems', 'Recordings and testing', 'intelligems'],
  ['Shoplift', 'Recordings and testing', 'shoplift.ai'],
  ['VWO', 'Recordings and testing', 'visualwebsiteoptimizer'],
  ['Optimizely', 'Recordings and testing', 'optimizely'],
  ['Klarna', 'Pay later', 'klarna'],
  ['Clearpay', 'Pay later', 'clearpay', 'afterpay'],
  ['Shogun', 'Page builder', 'getshogun'],
  ['PageFly', 'Page builder', 'pagefly'],
  ['GemPages', 'Page builder', 'gempages'],
  ['Replo', 'Page builder', 'replo.app', 'replocdn'],
  ['Weglot', 'Translation', 'weglot'],
  ['Cookiebot', 'Cookie banner', 'cookiebot'],
  ['OneTrust', 'Cookie banner', 'onetrust', 'cookielaw.org'],
  ['CookieYes', 'Cookie banner', 'cookieyes'],
  ['Pandectes', 'Cookie banner', 'pandectes'],
];

const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// The Shopify theme, from the line every Online Store theme prints: its name, its version, and
// whether it came from Shopify's Theme Store.
function shopifyTheme(html) {
  const at = html.indexOf('Shopify.theme');
  if (at < 0) return null;
  const m = html.slice(at, at + 900).match(/Shopify\.theme\s*=\s*(\{[^;]*?\})\s*;/);
  if (!m) return null;
  try {
    const t = JSON.parse(m[1]);
    const name = clip(t.schema_name || t.name, 60);
    if (!name) return null;
    return { name, version: clip(t.schema_version, 20), store: t.theme_store_id != null, label: clip(t.name, 60) };
  } catch {
    return null;
  }
}

// What a homepage's code says about the store. `headers` is the response's Headers (or null).
export function detect(html, headers = null) {
  html = String(html || '');
  const head = (k) => String(headers?.get?.(k) || '').toLowerCase();
  // Every host the page mentions, plus the app names in Shopify's app embeds
  // (cdn.shopify.com/extensions/<id>/<app-name>-<version>/). Slashes may be escaped in scripts.
  const seen = new Set();
  for (const m of html.matchAll(/\\?\/\\?\/([a-z0-9][a-z0-9.-]{1,80}\.[a-z]{2,24})/gi)) seen.add(m[1].toLowerCase());
  for (const m of html.matchAll(/extensions\\?\/[0-9a-f-]{8,}\\?\/([a-z0-9-]{2,60}?)-\d+\\?\//gi)) seen.add(m[1].toLowerCase());
  const signals = [...seen].join(' ');
  const has = (s) => signals.includes(s);
  const says = (s) => html.includes(s);

  let platform = '';
  if (head('x-shopid') || head('x-shopify-stage') || head('powered-by').includes('shopify') || has('cdn.shopify.com') || says('Shopify.theme')) platform = 'Shopify';
  else if (says('woocommerce')) platform = 'WooCommerce';
  else if (has('bigcommerce.com')) platform = 'BigCommerce';
  else if (says('Magento_') || says('text/x-magento-init') || says('mage/cookies')) platform = 'Magento';
  else if (has('wixstatic.com') || has('parastorage.com')) platform = 'Wix';
  else if (has('squarespace.com') || has('squarespace-cdn.com')) platform = 'Squarespace';
  else if (has('website-files.com') || says('data-wf-site')) platform = 'Webflow';
  else if (says('prestashop') || says('PrestaShop')) platform = 'PrestaShop';
  else if (has('ecwid.com')) platform = 'Ecwid';
  else if (says('demandware')) platform = 'Salesforce Commerce Cloud';
  else if (says('/wp-content/')) platform = 'WordPress';
  else {
    const g = html.match(/<meta[^>]+name=["']generator["'][^>]*content=["']([^"']{1,80})["']/i) || html.match(/<meta[^>]+content=["']([^"']{1,80})["'][^>]*name=["']generator["']/i);
    if (g) platform = clip(g[1], 40);
  }

  const apps = APPS.filter(([, , ...needles]) => needles.some(has)).map(([name, kind]) => [name, kind]);
  const title = clip((html.match(/<title[^>]*>([^<]{1,300})<\/title>/i) || [])[1], 120);
  return { platform, theme: platform === 'Shopify' ? shopifyTheme(html) : null, apps, title };
}

/* ---------- The rows shown on the lead and in the email ---------- */

const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] || '');

// [label, value] pairs, plain text, in reading order.
export function snapshotRows(data = {}) {
  const rows = [];
  if (!data.status || data.status >= 400) {
    rows.push(['Site', data.status ? `Answered ${data.status} to the check, so its code could not be read` : 'Could not be read']);
  } else {
    if (data.title) rows.push(['Homepage title', data.title]);
    rows.push(['Platform', data.platform || 'Not recognised']);
    if (data.theme) rows.push(['Theme', `${data.theme.name}${data.theme.version ? ` ${data.theme.version}` : ''}${data.theme.store ? ', from the Shopify Theme Store' : ', not from the Shopify Theme Store'}`]);
    else if (data.platform === 'Shopify') rows.push(['Theme', 'Not shown, which often means a headless or custom storefront']);
    const kinds = new Map();
    for (const [name, kind] of data.apps || []) kinds.set(kind, [...(kinds.get(kind) || []), name]);
    if (kinds.size) for (const [kind, names] of kinds) rows.push([kind, list(names)]);
    else rows.push(['Apps', 'None spotted on the homepage']);
    rows.push(['Schema', (data.schema || []).length ? data.schema.slice(0, 6).join(', ') : 'None on the homepage']);
    rows.push(['llms.txt', data.llms ? 'Yes' : 'No']);
    rows.push(['AI crawlers', (data.blocked || []).length ? `Shut out: ${list(data.blocked)}` : 'None shut out']);
  }
  if (data.shot?.blocked) rows.push(['Screenshot', `The site answered ${data.shot.blocked} to the screenshot browser`]);
  else if (data.shot?.error) rows.push(['Screenshot', 'Could not be taken']);
  return rows;
}

/* ---------- The queue ---------- */

// Queues a snapshot of a lead's website. src: 'form' (an enquiry) or 'hand' (the button on the
// Leads page, which skips the email and the daily cap). Never throws.
// notice: what the enquiry form sent, when its email to Anthony is being held for the snapshot.
export async function queueSnapshot(env, lead, { src = 'form', notice = null } = {}) {
  try {
    if (!env.INSIGHTS_DB) return { ok: false, error: 'Snapshots are not set up here.' };
    const url = safeSite(lead?.website);
    if (!lead?.token || !url) return { ok: false, error: 'That website address can’t be opened. It needs to be the store’s own site, for example example.co.uk.' };
    await ensureSchema(env);
    const t = now();
    await db(env)
      .prepare(`INSERT INTO snapshots (lead_token, url, src, status, tries, error, data, day, told_at, created_at, updated_at, notice, notify_by, notice_tries) VALUES (?, ?, ?, 'queued', 0, NULL, '{}', NULL, NULL, ?, ?, ?, ?, 0)
        ON CONFLICT(lead_token) DO UPDATE SET url = excluded.url, src = excluded.src, status = 'queued', tries = 0, error = NULL, told_at = NULL, updated_at = excluded.updated_at,
        notice = coalesce(excluded.notice, snapshots.notice), notify_by = coalesce(excluded.notify_by, snapshots.notify_by), notice_tries = 0`)
      .bind(String(lead.token), url, src === 'hand' ? 'hand' : 'form', t, t, notice ? JSON.stringify(notice) : null, notice ? new Date(Date.now() + NOTICE_WAIT_MS).toISOString() : null)
      .run();
    // Taking it again never drops an enquiry email that is still waiting (the coalesce above).
    return { ok: true, host: hostOf(url) };
  } catch (e) {
    console.error('[snapshot] not queued:', e.message);
    return { ok: false, error: 'The snapshot could not be queued. Please try again.' };
  }
}

export async function dropSnapshot(env, token) {
  if (!env.INSIGHTS_DB || !token) return;
  await ensureSchema(env);
  await db(env).batch([
    db(env).prepare(`DELETE FROM snapshot_shots WHERE lead_token = ?`).bind(String(token)),
    db(env).prepare(`DELETE FROM snapshots WHERE lead_token = ?`).bind(String(token)),
  ]);
}

// An enquiry rejected from its email before the snapshot email has gone: that email is not sent.
// The snapshot itself still finishes and stays on the lead.
export async function muteSnapshot(env, token) {
  if (!env.INSIGHTS_DB || !token) return;
  await ensureSchema(env);
  await db(env).prepare(`UPDATE snapshots SET told_at = ?, notice = NULL WHERE lead_token = ? AND told_at IS NULL`).bind(now(), String(token)).run();
}

// What the Leads page shows for a snapshot row.
export function snapshotView(row) {
  const data = parse(row.data, {});
  return {
    status: row.status,
    host: hostOf(row.url),
    rows: row.status === 'done' ? snapshotRows(data) : [],
    title: data.title || '',
    picture: row.status === 'done' && data.shot?.ok ? (data.shot.tall ? 'tall' : 'phone') : '',
    error: row.error || '',
    at: row.updated_at,
  };
}

// Every snapshot, by lead token, for the Leads page. One query; an empty map if anything is wrong.
export async function snapshotsByLead(env) {
  const out = new Map();
  try {
    if (!env.INSIGHTS_DB) return out;
    await ensureSchema(env);
    const { results } = await db(env).prepare(`SELECT lead_token, url, status, error, data, updated_at FROM snapshots LIMIT 500`).all();
    for (const row of results || []) out.set(row.lead_token, snapshotView(row));
  } catch (e) {
    console.error('[snapshot] list:', e.message);
  }
  return out;
}

export async function snapshotImage(env, token, kind) {
  if (!env.INSIGHTS_DB) return null;
  await ensureSchema(env);
  const row = await db(env).prepare(`SELECT type, image FROM snapshot_shots WHERE lead_token = ? AND kind = ?`).bind(String(token), kind === 'tall' ? 'tall' : 'phone').first();
  return row?.image ? { type: row.type, bytes: new Uint8Array(row.image) } : null;
}

/* ---------- The steps ---------- */

async function readStep(env, row, day) {
  const d = db(env);
  // Counted before the work, so a step that keeps being cut short is given up on, not retried forever.
  await d.prepare(`UPDATE snapshots SET tries = tries + 1, day = ?, updated_at = ? WHERE lead_token = ?`).bind(day, now(), row.lead_token).run();
  let data = { status: 0 };
  if (row.tries < 2) {
    if (env.INSIGHTS_FAKE_AI === '1') {
      data = { status: 200, final: row.url, platform: 'Shopify', theme: { name: 'Dawn', version: '15.2.0', store: true, label: 'Dawn' }, apps: [['Klaviyo', 'Email and SMS'], ['Judge.me', 'Reviews']], title: 'A made-up store', schema: ['Organization', 'WebSite'], llms: false, blocked: [] };
    } else {
      const base = row.url.replace(/\/$/, '');
      const [home, robots, llms] = await Promise.all([readText(`${base}/`, MAX_HTML), readText(`${base}/robots.txt`, 60_000), readText(`${base}/llms.txt`, 2_000)]);
      data = {
        status: home.status,
        final: home.url,
        ...(home.ok ? detect(home.text, home.headers) : {}),
        schema: home.ok ? schemaTypes(home.text) : [],
        llms: llms.ok && llms.text.trim().length > 0 && !/<html/i.test(llms.text),
        blocked: robots.ok ? blockedBots(robots.text) : [],
      };
    }
  }
  await d.prepare(`UPDATE snapshots SET status = 'read', tries = 0, data = ?, updated_at = ? WHERE lead_token = ?`).bind(JSON.stringify(data), now(), row.lead_token).run();
  return { step: 'read', status: data.status };
}

// The address the site settled on, when the read found one on a host that passes the same checks.
function settledUrl(data, row) {
  try {
    const u = new URL(data.final);
    if (u.protocol === 'https:' && !u.port && safeHost(u.hostname)) return `https://${u.hostname}${u.pathname}`;
  } catch {}
  return row.url;
}

async function pictureStep(env, row) {
  const d = db(env);
  await d.prepare(`UPDATE snapshots SET tries = tries + 1, updated_at = ? WHERE lead_token = ?`).bind(now(), row.lead_token).run();
  const data = parse(row.data, {});
  let shot = null;
  if (row.tries >= 2) data.shot = { error: 'The screenshot did not finish.' };
  else {
    try {
      shot = await capture(env, settledUrl(data, row), hostOf(row.url), { tall: true });
      data.shot = { ok: true, tall: Boolean(shot.tall) };
    } catch (e) {
      if (e instanceof BlockedError) data.shot = { blocked: e.status };
      else if (row.tries + 1 >= 2) data.shot = { error: String(e.message || e).slice(0, 160) };
      else return { step: 'picture', retry: true };
    }
  }
  const read = data.status && data.status < 400;
  const nothing = !read && !data.shot?.ok;
  const batch = [d.prepare(`DELETE FROM snapshot_shots WHERE lead_token = ?`).bind(row.lead_token)];
  if (shot) {
    batch.push(d.prepare(`INSERT INTO snapshot_shots (lead_token, kind, type, image) VALUES (?, 'phone', ?, ?)`).bind(row.lead_token, shot.type, shot.bytes));
    if (shot.tall) batch.push(d.prepare(`INSERT INTO snapshot_shots (lead_token, kind, type, image) VALUES (?, 'tall', ?, ?)`).bind(row.lead_token, shot.tallType, shot.tall));
  }
  batch.push(
    d.prepare(`UPDATE snapshots SET status = ?, tries = 0, error = ?, data = ?, updated_at = ? WHERE lead_token = ?`)
      .bind(nothing ? 'failed' : 'done', nothing ? 'The site could not be read and turned the screenshot away.' : null, JSON.stringify(data), now(), row.lead_token),
  );
  await d.batch(batch);
  return { step: 'picture', ok: !nothing, shot: Boolean(shot) };
}

function base64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// To Anthony: what the enquiry's store runs on, with the phone screenshot in the email itself.
// reject: the signed address of the lead's reject page (docs/reject.js), for the second button.
export function snapshotNotice({ token, host, data, image = '', missing = '', reject = '' }) {
  const rows = snapshotRows(data);
  const lead = `https://docs.anthonyis.uk/admin/leads/${token ? `?reply=${encodeURIComponent(token)}` : ''}`;
  const picture = image
    ? `<p style="margin:0 0 24px"><img src="${esc(image)}" width="260" alt="${esc(host)} on a phone" style="display:block;width:260px;max-width:100%;height:auto;border:1px solid #D9D9D9"></p>`
    : '';
  return {
    subject: `Store snapshot: ${host}`,
    text: `${host} today, from its public pages.\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}${missing ? `\n${missing}` : ''}\n\nOpen the lead: ${lead}\n${reject ? `Reject this enquiry without logging in: ${reject}\n` : ''}`,
    html: layout({
      title: `Store snapshot: ${host}`,
      footer: false,
      preheader: rows.slice(0, 2).map(([k, v]) => `${k}: ${v}`).join('. '),
      head: ['Snapshot', host],
      body: `${facts(rows)}
${picture}${missing ? note(esc(missing)) : ''}
${button(lead, 'Open this lead', { tight: Boolean(reject) })}
${reject ? ghostButton(reject, 'Reject this enquiry') : ''}
${note('Read from the homepage’s code, so an app that loads later or only sits on other pages can be missed.')}`,
    }),
  };
}

// The one email for an enquiry: everything they sent, with the snapshot under it. Sent like the form's own
// enquiry email (same sender, their address as Reply-To), so nothing changes in his inbox but the snapshot.
// Runs every minute by itself, apart from the snapshot steps, so an enquiry email never depends on them:
// it goes when the snapshot is done, or at notify_by without it.
export async function noticeTick(env, when = new Date()) {
  if (!env.INSIGHTS_DB) return null;
  await ensureSchema(env);
  const d = db(env);
  const row = await d
    .prepare(`SELECT lead_token, url, status, error, data, notice, notice_tries FROM snapshots
      WHERE told_at IS NULL AND ((notice IS NOT NULL AND (status IN ('done', 'failed') OR notify_by <= ?))
        OR (notice IS NULL AND src = 'form' AND status = 'done'))
      ORDER BY created_at LIMIT 1`)
    .bind(when.toISOString())
    .first();
  if (!row) return null;
  // Resend down for three hours: stop trying. The lead is in the documents admin either way.
  if (row.notice_tries >= 180) {
    console.error('[snapshot] enquiry email given up on after 180 tries');
    await d.prepare(`UPDATE snapshots SET told_at = ?, notice = NULL WHERE lead_token = ?`).bind(now(), row.lead_token).run();
    return { step: 'tell', gaveUp: true };
  }
  await d.prepare(`UPDATE snapshots SET notice_tries = notice_tries + 1 WHERE lead_token = ?`).bind(row.lead_token).run();

  const data = parse(row.data, {});
  const host = hostOf(row.url);
  const ready = row.status === 'done';
  const notice = row.notice ? parse(row.notice, null) : null;
  const to = env.ENQUIRY_TO || 'hello@anthonyis.uk';
  // The email matters more than the picture in it. Two tries that did not end in a sent email, whatever
  // stopped them (Resend turning the picture away, or this run being cut off part-way, which leaves no
  // error to catch), and the picture is left out from then on: it is not even loaded. The count above is
  // saved before any of the work, so a run that is cut off still counts.
  const wanted = ready && Boolean(data.shot?.ok);
  const reject = await rejectLink(env, row.lead_token);
  const send = async (withPicture) => {
    const shot = withPicture ? await snapshotImage(env, row.lead_token, 'phone') : null;
    const inline = Boolean(shot && shot.type === 'image/jpeg');
    const attachments = inline ? { attachments: [{ filename: 'snapshot.jpg', content: base64(shot.bytes), content_id: 'snapshot' }] } : {};
    const missing = wanted && !inline && !withPicture ? 'The phone screenshot could not be put in this email. It is on the lead.' : '';
    if (notice) {
      const snap = ready
        ? { host, rows: snapshotRows(data), image: inline ? 'cid:snapshot' : '', late: missing }
        : { host, rows: [], late: row.status === 'failed' ? 'The store snapshot did not work for this site.' : 'The store snapshot wasn’t ready in time. It will be on the lead when it is.' };
      await resend(env, { to, from: env.ENQUIRY_FROM, reply_to: notice.email, ...enquiryNotice({ ...notice, reject }, snap), ...attachments });
    } else {
      // A snapshot with no enquiry email waiting on it: its own short email.
      await resend(env, { to, ...snapshotNotice({ token: row.lead_token, host, data, image: inline ? 'cid:snapshot' : '', missing, reject }), ...attachments });
    }
    return inline;
  };
  let pictured = false;
  if (wanted && row.notice_tries < 2) {
    try {
      pictured = await send(true);
    } catch (e) {
      console.error('[snapshot] email with the picture did not send:', e.message);
      await send(false);
    }
  } else {
    if (wanted) console.error(`[snapshot] picture left out of the email after ${row.notice_tries} tries`);
    await send(false);
  }
  // Sent: what the form held for the email is wiped.
  await d.prepare(`UPDATE snapshots SET told_at = ?, notice = NULL WHERE lead_token = ?`).bind(now(), row.lead_token).run();
  return { step: 'tell', sent: true, snapshot: ready, picture: pictured };
}

// One step for one snapshot, each minute. `browserFree` is false when this cron run has already
// taken a screenshot for something else. Telling Anthony is noticeTick's job, not this one's.
export async function snapshotTick(env, when = new Date(), { browserFree = true } = {}) {
  const { results } = await db(env)
    .prepare(`SELECT lead_token, url, src, status, tries, data, notice IS NOT NULL AND told_at IS NULL AS waiting FROM snapshots
      WHERE status IN ('queued', 'read')
      ORDER BY waiting DESC, (src = 'hand') DESC, created_at LIMIT 6`)
    .all();
  const rows = results || [];
  if (!rows.length) return null;

  // A picture is taken every fifth minute, or on any minute when an enquiry email is waiting for it.
  const picture = rows.find((r) => r.status === 'read');
  const slot = when.getUTCMinutes() % 5 === 4 || env.INSIGHTS_FAKE_AI === '1' || Boolean(picture?.waiting);
  if (picture && slot && browserFree && (env.BROWSER || env.INSIGHTS_FAKE_AI === '1')) return pictureStep(env, picture);
  // No browser at all: the snapshot is finished with the facts alone.
  if (picture && !env.BROWSER && env.INSIGHTS_FAKE_AI !== '1') return pictureStep(env, { ...picture, tries: 2 });

  const queued = rows.filter((r) => r.status === 'queued');
  if (!queued.length) return null;
  const day = ukClock(when).day;
  let next = queued.find((r) => r.src === 'hand');
  if (!next) {
    const used = await db(env).prepare(`SELECT count(*) AS n FROM snapshots WHERE src = 'form' AND day = ? AND status != 'queued'`).bind(day).first();
    if ((used?.n || 0) >= DAILY_CAP) return { step: 'wait', why: 'cap' };
    next = queued[0];
  }
  return readStep(env, next, day);
}
