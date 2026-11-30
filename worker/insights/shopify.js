// Shopify (shopify.js): the client's own orders, read from their store, so the Visits page can say
// how many orders and how much money came from AI assistants, from Shopify's records rather than
// GA4's (which misses some).
//
// Access, per client, as Cloudflare secrets named after the brand (Settings shows the names):
//   - SHOPIFY_ID_<SLUG> and SHOPIFY_SECRET_<SLUG>: the Client ID and Client Secret of an app made
//     in the store's Shopify Dev Dashboard with the read_orders scope and installed on the store.
//     The platform swaps them for a 24-hour token each time it reads (the client credentials grant).
//   - or SHOPIFY_TOKEN_<SLUG>: an Admin API token from an older custom app made in the store admin.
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

export function shopifyReady(env, brand) {
  if (env.INSIGHTS_FAKE_SHOPIFY === '1') return !!brand.shopify_domain;
  const s = shopifySecrets(brand.slug);
  return !!shopDomain(brand.shopify_domain) && (!!env[s.token] || (!!env[s.id] && !!env[s.secret]));
}

async function tokenFor(env, brand) {
  const s = shopifySecrets(brand.slug);
  if (env[s.token]) return String(env[s.token]).trim();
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
