// Shopify (shopify.js): the client's own orders, read from their store, so the Visits page can say
// how many orders and how much money came from AI assistants, from Shopify's records rather than
// GA4's (which misses some).
//
// Access, per client. Anthony makes an app in his own Shopify Dev Dashboard (custom distribution,
// for the client's store, read_orders), and its Client ID and Client Secret go in Cloudflare as
// SHOPIFY_ID_<SLUG> and SHOPIFY_SECRET_<SLUG> (Settings shows the names). The app's install link
// goes to the client, or Anthony presses it himself as a collaborator: one click on Install, and
// the platform keeps the store's token (shopify_tokens; the authorization code grant, /shopify/
// below). Also read, in this order:
//   - SHOPIFY_TOKEN_<SLUG>: an Admin API token from an older custom app made in the store admin.
//   - The client credentials grant, for an app the store's own organisation made (a 24-hour token
//     each read).
// The store's address (name.myshopify.com) is on the brand, in Settings.
//
// What is kept: one row a day per client (shopify_days), the totals only: orders, money, and the
// orders and money that came from each AI assistant. No customer details are read or kept.
//
// An order counts as from an AI assistant when Shopify says so (its sales channel is ChatGPT,
// Copilot, Gemini, Google AI Mode or Perplexity), or when the visit that led to it came from an
// assistant's site (the referrer, or utm_source on the landing page). Some AI visits arrive with
// no trace at all, so this is the least it can be, never more.

import { db, now } from './db.js';

export const SHOPIFY_VERSION = '2026-10';
const secretName = (kind, slug) => `SHOPIFY_${kind}_${String(slug).toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`;
export const shopifySecrets = (slug) => ({ id: secretName('ID', slug), secret: secretName('SECRET', slug), token: secretName('TOKEN', slug) });

export class ShopifyError extends Error {}

export const shopDomain = (raw) => {
  const d = String(raw || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  return /^[a-z0-9][a-z0-9-]{0,60}\.myshopify\.com$/.test(d) ? d : '';
};

// Set up enough to try a read: the store, and either a token or the app's ID and secret. Whether
// the app has been installed (connected) is shopifyConnected's question.
export function shopifyReady(env, brand) {
  if (env.INSIGHTS_FAKE_SHOPIFY === '1') return !!brand.shopify_domain;
  const s = shopifySecrets(brand.slug);
  return !!shopDomain(brand.shopify_domain) && (!!env[s.token] || (!!env[s.id] && !!env[s.secret]));
}

export async function shopifyConnected(env, brand) {
  if (env.INSIGHTS_FAKE_SHOPIFY === '1' || env[shopifySecrets(brand.slug).token]) return true;
  return !!(await db(env).prepare(`SELECT 1 FROM shopify_tokens WHERE brand_id = ? AND shop = ?`).bind(brand.id, shopDomain(brand.shopify_domain)).first());
}

/* ---------- Connecting a store: the app's install link, then Install ---------- */

// The app's address (App URL in the Dev Dashboard) is /shopify/, and its redirect is
// /shopify/callback. Both are open (the person pressing Install may be the client, not logged in
// here): Shopify signs every call with the app's secret (hmac), and the state check ties the
// callback to the browser that started it.
const enc = new TextEncoder();
async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const same = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
export async function signedByShopify(params, secret) {
  const hmac = params.get('hmac');
  if (!hmac || !secret) return false;
  const text = [...params.entries()].filter(([k]) => k !== 'hmac' && k !== 'signature').sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${k}=${v}`).join('&');
  return same(await hmacHex(secret, text), hmac.toLowerCase());
}

async function brandForShop(env, shop) {
  return db(env).prepare(`SELECT * FROM brands WHERE shopify_domain = ? LIMIT 1`).bind(shop).first();
}

// Returns { redirect, cookie } to go on to Shopify's approval page, or { page: { title, text, status } }.
export async function shopifyConnect(env, url, parts, cookieHeader = '') {
  const shop = shopDomain(url.searchParams.get('shop'));
  const say = (title, text, status = 400) => ({ page: { title, text, status } });
  if (!shop) return say('Not a Shopify store', 'This link needs to be opened from Shopify.');
  const brand = await brandForShop(env, shop);
  if (!brand) return say('Store not set up', `${shop} isn't on the platform yet. Anthony adds it in Settings first.`, 404);
  const s = shopifySecrets(brand.slug);
  const id = String(env[s.id] || '').trim();
  const secret = String(env[s.secret] || '').trim();
  if (!id || !secret) return say('Not ready yet', `The app's Client ID and Client Secret aren't in Cloudflare yet (${s.id} and ${s.secret}).`);
  if (!(await signedByShopify(url.searchParams, secret))) return say('Link not recognised', "Shopify's signature on this link doesn't match. Open it again from Shopify.", 403);
  const ts = Number(url.searchParams.get('timestamp')) || 0;
  if (Math.abs(Date.now() / 1000 - ts) > 3600) return say('Link out of date', 'Open it again from Shopify.', 403);
  const redirectUri = `${url.origin}/shopify/callback`;
  if (parts[0] !== 'callback') {
    // Already connected and opened from the store's admin: say so, and go no further.
    if (await shopifyConnected(env, brand) && !url.searchParams.get('reconnect')) return say('Connected', `${brand.name}'s orders are read each morning for the insights reports. Nothing else to do.`, 200);
    const state = crypto.randomUUID();
    const go = `https://${shop}/admin/oauth/authorize?${new URLSearchParams({ client_id: id, scope: 'read_orders', redirect_uri: redirectUri, state })}`;
    return { redirect: go, cookie: `shopify_state=${state}; Path=/shopify/; Max-Age=900; HttpOnly; Secure; SameSite=Lax` };
  }
  const state = (cookieHeader.match(/(?:^|;\s*)shopify_state=([^;]+)/) || [])[1];
  if (!state || !same(state, url.searchParams.get('state') || '')) return say('Start again', 'This approval came back to a different browser, or took too long. Open the install link again.', 403);
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ client_id: id, client_secret: secret, code: url.searchParams.get('code') || '' }),
    signal: AbortSignal.timeout(30000),
  }).catch(() => null);
  const json = res ? await res.json().catch(() => ({})) : {};
  if (!res?.ok || !json.access_token) return say('Not connected', `Shopify didn't give access (${res?.status || 'no answer'}). Try the install link again.`, 502);
  if (!String(json.scope || '').split(',').includes('read_orders')) return say('Not connected', 'Shopify gave access without reading orders. The app needs the read_orders scope.', 400);
  await db(env).prepare(`INSERT INTO shopify_tokens (brand_id, shop, token, scope, saved_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(brand_id) DO UPDATE SET shop = excluded.shop, token = excluded.token, scope = excluded.scope, saved_at = excluded.saved_at`).bind(brand.id, shop, json.access_token, String(json.scope).slice(0, 200), now()).run();
  return { page: { title: 'Connected', text: `${brand.name}'s store is connected. Orders are read each morning for the insights reports, the totals only, no customer details. You can close this page.`, status: 200 }, brand, clearCookie: 'shopify_state=; Path=/shopify/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' };
}

async function tokenFor(env, brand) {
  const s = shopifySecrets(brand.slug);
  if (env[s.token]) return String(env[s.token]).trim();
  const kept = await db(env).prepare(`SELECT token FROM shopify_tokens WHERE brand_id = ? AND shop = ?`).bind(brand.id, shopDomain(brand.shopify_domain)).first();
  if (kept?.token) return kept.token;
  const res = await fetch(`https://${shopDomain(brand.shopify_domain)}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: String(env[s.id]).trim(), client_secret: String(env[s.secret]).trim() }),
    signal: AbortSignal.timeout(30000),
  }).catch(() => null);
  if (!res) throw new ShopifyError('Could not reach the store.');
  const text = await res.text().catch(() => '');
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {}
  if (!res.ok || !json.access_token) {
    const why = json.error_description || json.error || text.slice(0, 120);
    throw new ShopifyError(`Shopify did not give a token (${res.status}${why ? `: ${why}` : ''}). Check ${s.id} and ${s.secret}, and that the app is installed on the store.`);
  }
  return json.access_token;
}

async function gql(env, brand, token, query, variables) {
  const res = await fetch(`https://${shopDomain(brand.shopify_domain)}/admin/api/${env.SHOPIFY_API_VERSION || SHOPIFY_VERSION}/graphql.json`, {
    method: 'POST',
    headers: { 'x-shopify-access-token': token, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30000),
  }).catch(() => null);
  if (!res) throw new ShopifyError('Could not reach the store.');
  if (res.status === 401 || res.status === 403) throw new ShopifyError(`Shopify refused the read (${res.status}). The app needs the read_orders scope and to be installed on the store.`);
  if (!res.ok) throw new ShopifyError(`Shopify said ${res.status}.`);
  return res.json();
}

const VISIT = 'source referrerUrl landingPage utmParameters { source medium }';
const fields = (journey) => `createdAt cancelledAt test sourceName app { name } currentTotalPriceSet { shopMoney { amount currencyCode } }${journey ? ` customerJourneySummary { firstVisit { ${VISIT} } lastVisit { ${VISIT} } }` : ''}`;
const ORDERS = (journey) => `query Orders($q: String!, $after: String) {
  orders(first: 250, after: $after, query: $q, sortKey: CREATED_AT) { pageInfo { hasNextPage endCursor } nodes { ${fields(journey)} } }
}`;

// Which assistant an order came from, or null. The channel first, then the visit.
const BY_NAME = [
  [/chatgpt|openai/i, 'ChatGPT'],
  [/copilot/i, 'Copilot'],
  [/gemini/i, 'Gemini'],
  [/ai mode|google ai/i, 'Google AI Mode'],
  [/perplexity/i, 'Perplexity'],
  [/claude|anthropic/i, 'Claude'],
];
const BY_HOST = [
  [/(^|\.)(chatgpt\.com|chat\.openai\.com|openai\.com)$/, 'ChatGPT'],
  [/(^|\.)perplexity\.ai$/, 'Perplexity'],
  [/(^|\.)(gemini\.google\.com|bard\.google\.com)$/, 'Gemini'],
  [/(^|\.)copilot\.microsoft\.com$/, 'Copilot'],
  [/(^|\.)claude\.ai$/, 'Claude'],
];
const host = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
};
const utmOf = (u) => {
  try {
    return new URL(u, 'https://x.invalid').searchParams.get('utm_source') || '';
  } catch {
    return '';
  }
};
export function assistantOf(o) {
  const channel = `${o.app?.name || ''} ${o.sourceName || ''}`;
  for (const [re, name] of BY_NAME) if (re.test(channel)) return name;
  for (const v of [o.customerJourneySummary?.lastVisit, o.customerJourneySummary?.firstVisit]) {
    if (!v) continue;
    const h = host(v.referrerUrl);
    for (const [re, name] of BY_HOST) if (re.test(h)) return name;
    const utm = String(v.utmParameters?.source || utmOf(v.landingPage) || '').toLowerCase();
    if (utm) {
      for (const [re, name] of BY_HOST) if (re.test(utm.replace(/^https?:\/\//, '').replace(/\/.*$/, ''))) return name;
      for (const [re, name] of BY_NAME) if (re.test(utm)) return name;
    }
  }
  return null;
}

// The UK day an order was placed.
const ukDay = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));

// Orders into days: { day: { orders, revenue, currency, ai: { name: { orders, revenue } } } }.
// Test and cancelled orders are left out; money is the order's current total (after refunds).
export function daysOf(orders) {
  const out = {};
  for (const o of orders) {
    if (o.test || o.cancelledAt) continue;
    const day = ukDay(o.createdAt);
    const money = Number(o.currentTotalPriceSet?.shopMoney?.amount) || 0;
    const d = (out[day] ||= { orders: 0, revenue: 0, currency: o.currentTotalPriceSet?.shopMoney?.currencyCode || '', ai: {} });
    d.orders++;
    d.revenue += money;
    const who = assistantOf(o);
    if (who) {
      const a = (d.ai[who] ||= { orders: 0, revenue: 0 });
      a.orders++;
      a.revenue += money;
    }
  }
  for (const d of Object.values(out)) {
    d.revenue = Math.round(d.revenue * 100) / 100;
    for (const a of Object.values(d.ai)) a.revenue = Math.round(a.revenue * 100) / 100;
  }
  return out;
}

// Reads the last `days` days of orders and saves each day's totals (a day already saved is
// replaced, as refunds and cancellations change it). One client at a time.
export async function syncShopify(env, brand, { days = 90, today = new Date().toISOString().slice(0, 10) } = {}) {
  if (!shopifyReady(env, brand)) throw new ShopifyError('Shopify is not set up for this client.');
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - (days - 1) * 864e5).toISOString().slice(0, 10);
  let orders;
  if (env.INSIGHTS_FAKE_SHOPIFY === '1') orders = fakeOrders(from, today);
  else {
    const token = await tokenFor(env, brand);
    const read = async (journey) => {
      const all = [];
      let after = null;
      for (let page = 0; page < 60; page++) {
        const json = await gql(env, brand, token, ORDERS(journey), { q: `created_at:>=${from}`, after });
        if (json.errors?.length) {
          const msg = json.errors.map((e) => e.message).join(' ');
          if (journey && /customerJourneySummary|access|denied/i.test(msg)) return null;
          throw new ShopifyError(`Shopify said: ${msg.slice(0, 200)}`);
        }
        const c = json.data?.orders;
        all.push(...(c?.nodes || []));
        if (!c?.pageInfo?.hasNextPage) break;
        after = c.pageInfo.endCursor;
      }
      return all;
    };
    // Where each order's visit came from needs more access on some stores; without it, only the
    // sales channel can say an order came from an assistant.
    orders = (await read(true)) ?? (await read(false));
  }
  const byDay = daysOf(orders);
  const d = db(env);
  const at = now();
  const stmts = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${today}T00:00:00Z`); t += 864e5) {
    const day = new Date(t).toISOString().slice(0, 10);
    stmts.push(d.prepare(`INSERT INTO shopify_days (brand_id, day, data, saved_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(brand_id, day) DO UPDATE SET data = excluded.data, saved_at = excluded.saved_at`).bind(brand.id, day, JSON.stringify(byDay[day] || { orders: 0, revenue: 0, currency: '', ai: {} }), at));
  }
  for (let i = 0; i < stmts.length; i += 50) await d.batch(stmts.slice(i, i + 50));
  return { orders: orders.length, days: stmts.length };
}

export async function shopifyDays(env, brandId, start, end) {
  const { results } = await db(env).prepare(`SELECT day, data FROM shopify_days WHERE brand_id = ? AND day >= ? AND day <= ? ORDER BY day`).bind(brandId, start, end).all();
  return results.map((r) => ({ day: r.day, ...JSON.parse(r.data) }));
}

export async function shopifyLast(env, brandId) {
  return db(env).prepare(`SELECT max(saved_at) AS saved, count(*) AS days FROM shopify_days WHERE brand_id = ?`).bind(brandId).first();
}

// The totals for a period: { days, orders, revenue, currency, ai: [{ name, orders, revenue }], aiOrders, aiRevenue }.
export function shopTotals(days) {
  const t = { days: days.length, orders: 0, revenue: 0, currency: '', ai: {}, aiOrders: 0, aiRevenue: 0 };
  for (const d of days) {
    t.orders += d.orders || 0;
    t.revenue += d.revenue || 0;
    t.currency ||= d.currency || '';
    for (const [name, a] of Object.entries(d.ai || {})) {
      const x = (t.ai[name] ||= { name, orders: 0, revenue: 0 });
      x.orders += a.orders;
      x.revenue += a.revenue;
      t.aiOrders += a.orders;
      t.aiRevenue += a.revenue;
    }
  }
  t.ai = Object.values(t.ai).sort((a, b) => b.revenue - a.revenue || b.orders - a.orders);
  return t;
}

// Made-up orders for local tests: a few a day, one in eight from an assistant.
function fakeOrders(from, to) {
  const out = [];
  const sources = [{ app: { name: 'ChatGPT' } }, { app: { name: 'Online Store' }, customerJourneySummary: { lastVisit: { referrerUrl: 'https://www.perplexity.ai/', landingPage: '/' } } }, { app: { name: 'Online Store' }, customerJourneySummary: { lastVisit: { referrerUrl: '', landingPage: '/products/a?utm_source=chatgpt.com' } } }];
  let i = 0;
  for (let t = Date.parse(`${from}T12:00:00Z`); t <= Date.parse(`${to}T12:00:00Z`); t += 864e5) {
    for (let k = 0; k < 3; k++, i++) {
      const ai = i % 8 === 0 ? sources[(i / 8) % 3] : { app: { name: 'Online Store' } };
      out.push({ createdAt: new Date(t + k * 3600e3).toISOString(), cancelledAt: null, test: false, currentTotalPriceSet: { shopMoney: { amount: String(40 + (i % 5) * 10), currencyCode: 'GBP' } }, ...ai });
    }
  }
  return out;
}

// Kept fresh without pressing anything: one client a cron tick whose orders haven't been read
// today (UK) are read, from 6am. A failed read waits an hour.
const tried = new Map();
export async function shopifySweep(env, { day, hour }) {
  if (hour < 6) return null;
  const { results } = await db(env).prepare(`SELECT b.*, (SELECT max(saved_at) FROM shopify_days s WHERE s.brand_id = b.id) AS last FROM brands b WHERE b.active = 1 AND b.shopify_domain != '' ORDER BY b.id`).all();
  for (const brand of results) {
    if (!shopifyReady(env, brand)) continue;
    if (brand.last && ukDay(brand.last) === day) continue;
    if (Date.now() - (tried.get(brand.id) || 0) < 3600e3) continue;
    tried.set(brand.id, Date.now());
    const r = await syncShopify(env, brand, { today: day });
    return { brand: brand.id, ...r };
  }
  return null;
}
