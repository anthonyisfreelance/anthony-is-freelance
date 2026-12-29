// A phone-sized screenshot of the brand's homepage (its first domain), shown in the summary.
//
// Taken with Cloudflare Browser Rendering (the BROWSER binding the PDFs use) when a run starts,
// and with the Take screenshot button. One per brand, kept in D1 and replaced each time. The free
// plan allows 10 minutes of browser time a day; a screenshot takes about 10 seconds.
//
// INSIGHTS_FAKE_AI=1 (local work) saves a drawn placeholder instead of opening a browser.

import puppeteer from '@cloudflare/puppeteer';
import { db, now } from './db.js';
import { esc } from '../docs/shared.js';

// An iPhone (390 by 844) in Safari: the status bar takes the top 47 points and Safari's bottom bar
// about 83, so the page itself shows in 390 by 714. The phone frame on the summary draws both bars.
const PHONE = { width: 390, height: 714, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1';

export function homepageOf(brand) {
  const d = (brand.match_domains || [])[0];
  return d ? `https://${d}/` : null;
}

// A phone screenshot of any page: { bytes, type, tint, tall? }. Cookie and pop-up banners are
// closed first (the privacy choice where there is one). With { tall: true } it also takes the
// whole page, top to bottom, for the Overview's scrolling phone: 1.5x, capped at 5,000 points and
// kept under the D1 row limit. Throws if the browser can't be used.
export class BlockedError extends Error {
  constructor(status) {
    super(`The site answered ${status} to the screenshot browser.`);
    this.status = status;
  }
}

// A whole page, top to bottom, on a phone or a desktop: { bytes, type }. For the before, launch and now
// pictures (pictures.js). Banners are closed and anything stuck to the screen is pinned or left out, as
// in capture(). Kept under the D1 row limit by stepping the height and quality down.
const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 1 };
const DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15';
export async function captureWhole(env, url, name, device = 'phone') {
  const desk = device === 'desktop';
  if (env.INSIGHTS_FAKE_AI === '1') {
    return { bytes: new TextEncoder().encode(placeholderTallSvg(`${name} ${desk ? 'desktop' : 'phone'}`)), type: 'image/svg+xml' };
  }
  if (!env.BROWSER) throw new Error('Browser Rendering is not set up (BROWSER binding).');
  const browser = await puppeteer.launch(env.BROWSER);
  try {
    const page = await browser.newPage();
    await page.setViewport(desk ? DESKTOP : PHONE);
    await page.setUserAgent(desk ? DESKTOP_UA : UA);
    const res = await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
    if (res && res.status() >= 400) throw new BlockedError(res.status());
    await new Promise((r) => setTimeout(r, 1500));
    await page.evaluate(closeBanners).catch(() => {});
    await page.keyboard.press('Escape').catch(() => {});
    const height = await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight && y < 9000; y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
      window.scrollTo(0, 0);
      return document.documentElement.scrollHeight;
    }).catch(() => 0);
    await new Promise((r) => setTimeout(r, 800));
    await page.evaluate(closeBanners).catch(() => {});
    await page.evaluate(unstick).catch(() => {});
    const width = desk ? DESKTOP.width : PHONE.width;
    const tries = desk ? [[7000, 60, 0.7], [5000, 55, 0.7], [3500, 50, 0.6]] : [[5000, 62, 0.75], [3500, 55, 0.75], [2400, 50, 0.75]];
    for (const [cap, quality, scale] of tries) {
      const h = Math.max(Math.min(height || cap, cap), desk ? DESKTOP.height : PHONE.height);
      const shot = new Uint8Array(await page.screenshot({ type: 'jpeg', quality, captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: h, scale } }));
      if (shot.length < 1800000) return { bytes: shot, type: 'image/jpeg' };
    }
    throw new Error('The page was too large to keep as a picture.');
  } finally {
    await browser.close();
  }
}

// Runs in the page: fixed or sticky things near the top become part of the page's top; the rest go.
function unstick() {
  for (const el of document.querySelectorAll('body *')) {
    const st = getComputedStyle(el);
    if (st.position !== 'fixed' && st.position !== 'sticky') continue;
    const r = el.getBoundingClientRect();
    if (st.position === 'sticky') el.style.setProperty('position', 'relative', 'important');
    else if (r.top <= 80 && r.height < window.innerHeight * 0.5) {
      el.style.setProperty('position', 'absolute', 'important');
      el.style.setProperty('top', `${Math.max(0, r.top + window.scrollY)}px`, 'important');
    } else el.style.setProperty('display', 'none', 'important');
  }
}

export async function capture(env, url, name, { tall = false } = {}) {
  if (env.INSIGHTS_FAKE_AI === '1') {
    const svg = (s) => new TextEncoder().encode(s);
    return { bytes: svg(placeholderSvg(name)), type: 'image/svg+xml', tint: '#ffffff', ...(tall ? { tall: svg(placeholderTallSvg(name)), tallType: 'image/svg+xml' } : {}) };
  }
  if (!env.BROWSER) throw new Error('Browser Rendering is not set up (BROWSER binding).');
  const browser = await puppeteer.launch(env.BROWSER);
  try {
    const page = await browser.newPage();
    await page.setViewport(PHONE);
    await page.setUserAgent(UA);
    const res = await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
    // A site that turns the browser away (403 Forbidden, a bot wall) would only give a picture of
    // its error page, so there is no picture at all.
    if (res && res.status() >= 400) throw new BlockedError(res.status());
    await new Promise((r) => setTimeout(r, 1500));
    await page.evaluate(closeBanners).catch(() => {});
    await page.keyboard.press('Escape').catch(() => {});
    await new Promise((r) => setTimeout(r, 600));
    // Some banners slide in late, so a second pass catches them.
    await page.evaluate(closeBanners).catch(() => {});
    const tint = await page.evaluate(topColour).catch(() => '#ffffff');
    const bytes = new Uint8Array(await page.screenshot({ type: 'jpeg', quality: 70 }));
    const out = { bytes, type: 'image/jpeg', tint };
    if (tall) {
      // Scroll through once so lazy images load, then back to the top.
      const height = await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight && y < 6000; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
        window.scrollTo(0, 0);
        return document.documentElement.scrollHeight;
      }).catch(() => 0);
      await new Promise((r) => setTimeout(r, 800));
      await page.evaluate(closeBanners).catch(() => {});
      // A header that sticks to the screen would sit halfway down a whole-page picture, so it's
      // pinned to the top of the page instead; anything else stuck to the screen (chat buttons,
      // back to top) is left out.
      await page.evaluate(unstick).catch(() => {});
      for (const [h, q] of [[Math.min(height, 5000), 62], [Math.min(height, 3500), 55], [Math.min(height, 2400), 50]]) {
        if (h < 900) break;
        const shot = new Uint8Array(await page.screenshot({ type: 'jpeg', quality: q, captureBeyondViewport: true, clip: { x: 0, y: 0, width: PHONE.width, height: h, scale: 0.75 } }));
        if (shot.length < 1800000) { out.tall = shot; out.tallType = 'image/jpeg'; break; }
      }
    }
    return out;
  } finally {
    await browser.close();
  }
}

// Runs in the page: presses the reject (or else accept) button on a cookie banner, and hides
// anything still fixed to the screen that talks about cookies, so the screenshot shows the page.
function closeBanners() {
  const words = /^(reject( all)?|decline( all)?|only necessary|necessary only|deny|refuse|accept( all)?( cookies)?|allow( all)?( cookies)?|agree|i agree|got it|ok|okay|close)$/i;
  const prefer = /^(reject|decline|only necessary|necessary only|deny|refuse)/i;
  const buttons = [...document.querySelectorAll('button, [role="button"], a')].filter((b) => words.test((b.innerText || b.textContent || '').trim()) && b.offsetParent);
  const near = buttons.filter((b) => /cookie|consent|gdpr|privacy|banner/i.test((b.closest('[id], [class]') || b).outerHTML.slice(0, 400) + (b.closest('section, div, dialog')?.innerText || '').slice(0, 400)));
  const pick = near.find((b) => prefer.test((b.innerText || '').trim())) || near[0];
  if (pick) pick.click();
  // The common consent tools by name (OneTrust, Cookiebot, Shopify, CookieYes, Complianz, Usercentrics,
  // Didomi, Quantcast, Osano, iubenda, Termly and the WordPress plugins), gone whether or not a button
  // was found, with the scroll lock some of them put on the page lifted.
  const known = ['#onetrust-consent-sdk', '#onetrust-banner-sdk', '#CybotCookiebotDialog', '#CybotCookiebotDialogBodyUnderlay', '#shopify-pc__banner', '.shopify-pc__banner__dialog', '#shopify-pc__prefs', '.cky-consent-container', '.cky-overlay', '.cmplz-cookiebanner', '#usercentrics-root', '#usercentrics-cmp-ui', '#didomi-host', '.qc-cmp2-container', '.osano-cm-window', '#iubenda-cs-banner', '#termly-code-snippet-support', '#cookie-notice', '#cookie-law-info-bar', '#moove_gdpr_cookie_info_bar', '#cookiescript_injected', '.cc-window', '.cc-banner', '#hs-eu-cookie-confirmation', '.klaro', '[aria-label*="cookie" i][role="dialog"]', '[aria-label*="consent" i][role="dialog"]'];
  for (const el of document.querySelectorAll(known.join(','))) el.style.setProperty('display', 'none', 'important');
  for (const el of [document.documentElement, document.body]) {
    if (getComputedStyle(el).overflow === 'hidden') el.style.setProperty('overflow', 'visible', 'important');
  }
  for (const el of document.querySelectorAll('body *')) {
    const st = getComputedStyle(el);
    if ((st.position === 'fixed' || st.position === 'sticky') && /cookie|consent|newsletter|sign up|subscribe/i.test(el.innerText || '') && el.getBoundingClientRect().height < window.innerHeight * 0.9) el.style.setProperty('display', 'none', 'important');
  }
}

export async function takeScreen(env, brand) {
  const url = homepageOf(brand);
  if (!url) return { ok: false, error: 'Add a domain in Settings first.' };
  if (env.INSIGHTS_FAKE_AI !== '1' && !env.BROWSER) return { ok: false, error: 'Browser Rendering is not set up (BROWSER binding).' };
  const { bytes, type, tint, tall = null, tallType = null } = await capture(env, url, brand.name, { tall: true });
  await db(env)
    .prepare(`INSERT INTO shots (brand_id, url, type, image, tint, taken_at, tall, tall_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(brand_id) DO UPDATE SET url = excluded.url, type = excluded.type, image = excluded.image, tint = excluded.tint, taken_at = excluded.taken_at, tall = excluded.tall, tall_type = excluded.tall_type`)
    .bind(brand.id, url, type, bytes, cleanColour(tint), now(), tall, tallType)
    .run();
  return { ok: true };
}

export async function screenInfo(env, brandId) {
  return db(env).prepare(`SELECT url, tint, taken_at, tall IS NOT NULL AS has_tall FROM shots WHERE brand_id = ?`).bind(brandId).first();
}

// Runs in the page: the page's theme colour if it sets one, otherwise the first solid background
// behind the top centre of the screen. Safari tints its status bar the same way.
function topColour() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && meta.content) return meta.content;
  let el = document.elementFromPoint(195, 2);
  while (el) {
    const c = getComputedStyle(el).backgroundColor;
    if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) return c;
    el = el.parentElement;
  }
  return getComputedStyle(document.body).backgroundColor || '#ffffff';
}

// Only a plain colour is kept: #rgb, #rrggbb or rgb()/rgba().
export function cleanColour(c) {
  const v = String(c || '').trim();
  if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v)) return v;
  const m = v.match(/^rgba?\((\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})/i);
  if (m) return `#${m.slice(1, 4).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('')}`;
  return '#ffffff';
}

// Dark text on light colours, light text on dark ones.
export function isDark(hex) {
  let h = cleanColour(hex).slice(1);
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

export async function screenImage(env, brandId, { tall = false } = {}) {
  const row = await db(env).prepare(`SELECT type, image, tall, tall_type FROM shots WHERE brand_id = ?`).bind(brandId).first();
  if (tall) return row?.tall ? { type: row.tall_type || 'image/jpeg', bytes: new Uint8Array(row.tall) } : null;
  if (!row?.image) return null;
  return { type: row.type, bytes: new Uint8Array(row.image) };
}

// A drawn stand-in for local work and the samples: a made-up store homepage.
export function placeholderSvg(name) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 714" width="390" height="714">
<rect width="390" height="714" fill="#f4efe6"/>
<rect width="390" height="56" fill="#ffffff"/><rect x="16" y="22" width="20" height="2" fill="#1d2b36"/><rect x="16" y="28" width="20" height="2" fill="#1d2b36"/><rect x="16" y="34" width="20" height="2" fill="#1d2b36"/>
<text x="195" y="35" font-family="Georgia, serif" font-size="15" text-anchor="middle" fill="#1d2b36">${esc(String(name).toUpperCase())}</text>
<rect y="56" width="390" height="430" fill="#3d6a7d"/><path d="M0 400 Q 100 360 200 395 T 390 380 V486 H0Z" fill="#2c5161"/>
<text x="24" y="372" font-family="Georgia, serif" font-size="30" fill="#ffffff">Made for the</text><text x="24" y="408" font-family="Georgia, serif" font-size="30" fill="#ffffff">coast</text>
<rect x="24" y="430" width="150" height="40" fill="#ffffff"/><text x="99" y="455" font-family="Arial, sans-serif" font-size="12" text-anchor="middle" fill="#1d2b36">SHOP NEW IN</text>
<rect x="16" y="510" width="173" height="200" fill="#d9cfbf"/><rect x="201" y="510" width="173" height="200" fill="#c4b59d"/>
<rect x="16" y="722" width="120" height="10" fill="#1d2b36"/><rect x="201" y="722" width="100" height="10" fill="#1d2b36"/>
<rect x="16" y="740" width="50" height="8" fill="#8a7f70"/><rect x="201" y="740" width="50" height="8" fill="#8a7f70"/>
</svg>`;
}

// A taller stand-in, so the scrolling phone can be seen working locally and on the samples.
export function placeholderTallSvg(name) {
  const blocks = [0, 1, 2, 3].map((i) => `<rect x="16" y="${790 + i * 300}" width="358" height="240" fill="${['#d9cfbf', '#c4b59d', '#3d6a7d', '#e6ddd0'][i]}"/><rect x="16" y="${1040 + i * 300}" width="200" height="12" fill="#1d2b36"/>`).join('');
  return placeholderSvg(name).replace('viewBox="0 0 390 714" width="390" height="714"', 'viewBox="0 0 390 2000" width="390" height="2000"').replace('<rect width="390" height="714" fill="#f4efe6"/>', '<rect width="390" height="2000" fill="#f4efe6"/>').replace('</svg>', `${blocks}<rect y="1920" width="390" height="80" fill="#1d2b36"/></svg>`);
}
