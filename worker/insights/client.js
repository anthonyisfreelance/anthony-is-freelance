// The client view: the tabs exactly as a client would see them, read-only.
//
// Anthony opens it from the start screen ("View as client") to check a client's pages before
// anything goes out. The pages are the admin pages, made by the same code, then passed through
// HTMLRewriter on the way out: every button, form and admin-only section is taken out of the HTML
// itself (not hidden with CSS, so it isn't in the page source either), links are pointed at the
// client view, and the tabs become the client's tabs. When clients get their own private link, it
// serves this same view.
import { esc } from '../docs/shared.js';
import { goalOf } from './audit.js';

// The client's tabs, in order: [client path, admin path, label]. A service's GA4 tab is "Visits and
// enquiries"; a shop's is "Visits and orders".
export const CLIENT_TABS = [
  ['', 'overview', 'Overview'],
  ['ai', '', 'AI visibility'],
  ['competitors', 'competitors', 'Competitors'],
  ['visits', 'ga4', 'Visits'],
  ['behaviour', 'behaviour', 'Behaviour'],
  ['checks', 'walkthrough', 'Site checks'],
];
// The switches in Settings, by client path ('' is the Overview, always on).
export const SWITCHABLE = CLIENT_TABS.filter(([k]) => k).map(([k, , label]) => [k, label]);

// Shop or service: from the latest audit (brand.shop, set by index.js), else Settings.
const label = (brand, k, l) => (k === 'visits' ? `Visits and ${(brand.shop ?? goalOf(brand).shop) ? 'orders' : 'enquiries'}` : l);

export const hiddenOf = (brand) => {
  try {
    const h = JSON.parse(brand.client_hidden || '[]');
    return Array.isArray(h) ? h : [];
  } catch {
    return [];
  }
};

// The tabs this client sees: switched on in Settings, and with something behind them.
// has: { run, audit, clarity } (booleans).
export function clientTabs(brand, has) {
  const hidden = hiddenOf(brand);
  const data = { '': true, ai: has.run, competitors: has.run, visits: has.audit, behaviour: has.clarity, checks: has.checks };
  return CLIENT_TABS.filter(([k]) => data[k] && !hidden.includes(k));
}

// Which admin page a client path opens: { admin: [...rest for brandPages] } or null.
export function adminRest(tabs, rest) {
  const [seg = '', ...more] = rest;
  if (seg === 'answers' && more.length === 1 && tabs.some(([k]) => k === 'ai')) return ['answers', more[0]];
  if (more.length) return null;
  const tab = tabs.find(([k]) => k === seg);
  if (!tab) return null;
  return tab[1] ? [tab[1]] : [];
}

// An admin link, as the client view's link to the same thing, or null when the client has no such
// page (Settings, Reports, a hidden tab).
export function toClient(href, slug, tabs) {
  const pre = `/admin/brands/${slug}/`;
  if (!href.startsWith(pre)) return href.startsWith('/admin/') ? null : href;
  const rest = href.slice(pre.length);
  const seg = (rest.match(/^([a-z0-9-]+)\//) || [])[1] || '';
  const after = seg ? rest.slice(seg.length + 1) : rest;
  if (seg === 'answers') return tabs.some(([k]) => k === 'ai') ? `${pre}client/answers/${after}` : null;
  const tab = tabs.find(([, admin]) => admin === seg);
  if (!tab) return null;
  return `${pre}client/${tab[0] ? `${tab[0]}/` : ''}${after}`;
}

export function clientNav(brand, tabs, current) {
  return `<nav class="doc-tabs" aria-label="${esc(brand.name)}">${tabs
    .map(([k, , l]) => `<a href="/admin/brands/${esc(brand.slug)}/client/${k ? `${k}/` : ''}"${k === current ? ' aria-current="page"' : ''}>${esc(label(brand, k, l))}</a>`)
    .join('')}</nav>`;
}

// The line above the page, for Anthony only: which view this is, and the way back.
const clientBar = (brand, adminHref) => `<div class="bar client-bar"><a href="/admin/">Clients</a><span class="client-flag">Client view: what ${esc(brand.name)} sees</span><a href="${esc(adminHref)}">Back to admin</a></div>`;

// Admin-only parts, taken out of the HTML.
const STRIP = [
  'form', '[data-action]', '[data-toggle]', '[data-admin]', '.run-strip', '.tools', '.new-audit', 'details.ov-edit',
  'section.method', 'section.rmethod', '#check', 'dl.facts',
];

export function clientPage(response, { brand, tabs, current, adminHref }) {
  let index = false;
  let rewriter = new HTMLRewriter();
  for (const sel of STRIP) rewriter = rewriter.on(sel, { element: (el) => el.remove() });
  return rewriter
    .on('body > div.bar', { element: (el) => el.replace(clientBar(brand, adminHref), { html: true }) })
    .on('nav.doc-tabs', { element: (el) => el.replace(clientNav(brand, tabs, current), { html: true }) })
    .on('body', { element: (el) => el.setAttribute('class', `${el.getAttribute('class') || ''} client-view`.trim()) })
    .on('nav.ov-index', { element: (el) => { index = true; el.onEndTag(() => { index = false; }); } })
    .on('a[href]', {
      element: (el) => {
        const to = toClient(el.getAttribute('href'), brand.slug, tabs);
        // A row of the Go deeper index for a tab the client doesn't have goes altogether.
        if (to === null && index) return el.remove();
        if (to === null) {
          el.removeAttribute('href');
          el.setAttribute('class', `${el.getAttribute('class') || ''} dead`.trim());
        } else el.setAttribute('href', to);
      },
    })
    .on('title', { text: (t) => { if (t.lastInTextNode) t.after(' (client view)'); } })
    .transform(response);
}

export const CLIENT_CSS = `
.client-bar { display: flex; align-items: center; gap: 24px; }
.client-bar .client-flag { flex: 1; text-align: center; font: 500 13px/1.3 var(--display); letter-spacing: 0.04em; text-transform: uppercase; color: #fce233; }
.client-view a.dead { color: inherit; text-decoration: none; cursor: text; }
.client-view a.ghost.dead, .client-view a.btn.dead { display: none; }
.client-tabs { display: flex; flex-wrap: wrap; gap: 8px 24px; margin: 0; padding: 0; border: 0; }
.client-tabs legend { margin-bottom: 8px; padding: 0; font: 500 13px/1.3 var(--display); letter-spacing: 0.04em; text-transform: uppercase; }
.client-tabs .sec-note { flex-basis: 100%; margin: 0 0 4px; }
`;
