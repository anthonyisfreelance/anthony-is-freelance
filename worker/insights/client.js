// The client's pages, read-only, at their private link (/c/<token>/).
//
// Anthony's own pages are the client's pages: runs and everything he edits live in Admin (the Runs
// and Edit pages). Both are made by the same code, then passed through HTMLRewriter on the way out:
// every button, form, run bar and admin-only section is taken out of the HTML itself (not hidden
// with CSS, so it isn't in the page source either). At the link, links are pointed at the link and
// the tabs become the client's tabs.
import { esc } from '../docs/shared.js';
import { sections, navParts } from './nav.js';

// The client's pages, in order: [client path, admin path, label]. 'ai' is Found in AI, the overview
// of every assistant; 'assistant' is one assistant's page (?engine=), switched with 'ai'. A
// service's GA4 page is "Visits and enquiries"; a shop's is "Visits and orders".
export const CLIENT_TABS = [
  ['', 'overview', 'Overview'],
  ['ai', 'ai-all', 'Found in AI'],
  ['assistant', '', 'AI assistants'],
  ['google', 'google', 'Found on Google'],
  ['competitors', 'competitors', 'Competitors'],
  ['visits', 'ga4', 'Visits'],
  ['behaviour', 'behaviour', 'Behaviour'],
  ['checks', 'walkthrough', 'Site checks'],
];
// The switches in Settings, by client path ('' is the Overview, always on; the assistant pages go
// with Found in AI).
export const SWITCHABLE = CLIENT_TABS.filter(([k]) => k && k !== 'assistant').map(([k, , label]) => [k, label]);

export const hiddenOf = (brand) => {
  try {
    const h = JSON.parse(brand.client_hidden || '[]');
    return Array.isArray(h) ? h : [];
  } catch {
    return [];
  }
};

// The tabs this client sees: switched on in Settings, and with something behind them.
// has: { run, audit, search, clarity, checks } (booleans).
export function clientTabs(brand, has) {
  const hidden = hiddenOf(brand);
  const data = { '': true, ai: has.run, assistant: has.run, google: has.search, competitors: has.run, visits: has.audit, behaviour: has.clarity, checks: has.checks };
  return CLIENT_TABS.filter(([k]) => data[k] && !hidden.includes(k === 'assistant' ? 'ai' : k));
}

// Which admin page a client path opens: { admin: [...rest for brandPages] } or null.
export function adminRest(tabs, rest) {
  const [seg = '', ...more] = rest;
  if (seg === 'answers' && more.length === 1 && tabs.some(([k]) => k === 'assistant')) return ['answers', more[0]];
  if (more.length) return null;
  const tab = tabs.find(([k]) => k === seg);
  if (!tab) return null;
  return tab[1] ? [tab[1]] : [];
}

// Where the client's pages live: the private link (or, for the PDF made from Anthony's pages, an
// address under the admin that links never go to).
export const clientRoot = (brand, token = null) => (token ? `/c/${token}/` : `/admin/brands/${brand.slug}/client/`);

// The date the pages are showing (?as=YYYY-MM-DD), carried on a link to another page.
export function addAs(href, as) {
  if (!as || /[?&]as=/.test(href)) return href;
  const [path, hash = ''] = href.split('#');
  return `${path}${path.includes('?') ? '&' : '?'}as=${as}${hash ? `#${hash}` : ''}`;
}

// An admin link, as the client view's link to the same thing, or null when the client has no such
// page (Settings, Reports, a hidden tab). root: clientRoot.
export function toClient(href, slug, tabs, root = `/admin/brands/${slug}/client/`) {
  const pre = `/admin/brands/${slug}/`;
  if (!href.startsWith(pre)) return href.startsWith('/admin/') ? null : href;
  const rest = href.slice(pre.length);
  const seg = (rest.match(/^([a-z0-9-]+)\//) || [])[1] || '';
  const after = seg ? rest.slice(seg.length + 1) : rest;
  if (seg === 'answers') return tabs.some(([k]) => k === 'assistant') ? `${root}answers/${after}` : null;
  const tab = tabs.find(([, admin]) => admin === seg);
  if (!tab) return null;
  return `${root}${tab[0] ? `${tab[0]}/` : ''}${after}`;
}

// The images a client page shows, at the private link: the phone screenshot, competitors' sites,
// the pages Clarity flags, the cover.
export const IMAGES = ['screen', 'rival', 'page-shot', 'cover'];
function toClientImage(src, slug, token) {
  const pre = `/admin/brands/${slug}/`;
  if (!token || !src.startsWith(pre)) return src;
  const rest = src.slice(pre.length);
  const seg = (rest.match(/^([a-z-]+)\//) || [])[1];
  return IMAGES.includes(seg) ? `/c/${token}/img/${rest}` : '';
}

// The client's menu (nav.js), with only the pages this client has and links into the client view.
// current: the admin page key (nav.js pageKey); engines: the assistants with a finished run.
export function clientNav(brand, tabs, current, root = clientRoot(brand), engines = ['chatgpt'], as = null) {
  const tabOf = (p) => tabs.find(([, admin]) => admin === (p.engine ? '' : p.key));
  return navParts(sections(brand, { engines, admin: false }), current, {
    label: brand.name,
    has: (p) => !!tabOf(p),
    href: (p) => {
      const k = tabOf(p)[0];
      return addAs(`${root}${k ? `${k}/` : ''}${p.engine && p.engine !== 'chatgpt' ? `?engine=${p.engine}` : ''}`, as);
    },
  });
}

// The line above the page. Anthony's preview: which view this is, and the way back. The private
// link: the name, and room for the PDF.
const clientBar = (brand, adminHref, token, extra = '') =>
  token
    ? `<div class="bar client-bar"><span class="client-name">${esc(brand.name)}</span><span class="grow"></span>${extra}</div>`
    : `<div class="bar client-bar"><a href="/admin/">Clients</a><span class="client-flag">Client view: what ${esc(brand.name)} sees</span>${extra}<a href="${esc(adminHref)}">Back to admin</a></div>`;

// Admin-only parts, taken out of the HTML for Anthony and the client alike (the one set of pages).
// [data-owner] is the exception: a short note or a reason only Anthony should read, kept on his
// pages and taken out of the client's link and the PDF (OWNER_ONLY below).
const OWNER_ONLY = ['[data-owner]'];
const STRIP = [
  'form', '[data-action]', '[data-toggle]', '[data-admin]', '.run-strip', '.run-cards', '.run-bar', '.tools', '.new-audit', 'details.ov-edit',
  'section.method', 'section.rmethod', '#check', 'dl.facts',
];

// Anthony's own pages: the client's pages, with his links kept. as: the date shown, carried on
// links to his other pages for this client.
export function cleanPage(response, { slug, as = null }) {
  let rewriter = new HTMLRewriter();
  for (const sel of STRIP) rewriter = rewriter.on(sel, { element: (el) => el.remove() });
  const pre = `/admin/brands/${slug}/`;
  return rewriter
    .on('a[href]', {
      element: (el) => {
        const h = el.getAttribute('href');
        if (as && h.startsWith(pre) && !/^(settings|reports|schedule|runs|edit)\//.test(h.slice(pre.length))) el.setAttribute('href', addAs(h, as));
      },
    })
    .transform(response);
}

// token: the page goes out at the private link, so the QA tool comes off and images and links
// point at the link. barExtra: more for the top bar (the PDF).
export function clientPage(response, { brand, tabs, current, engines = ['chatgpt'], adminHref, token = null, barExtra = '', ask = '', as = null }) {
  const root = clientRoot(brand, token);
  const nav = clientNav(brand, tabs, current, root, engines, as);
  let index = false;
  let rewriter = new HTMLRewriter();
  for (const sel of [...STRIP, ...OWNER_ONLY, ...(token ? ['[data-qa]'] : [])]) rewriter = rewriter.on(sel, { element: (el) => el.remove() });
  if (token) {
    rewriter = rewriter.on('img[src]', {
      element: (el) => {
        const to = toClientImage(el.getAttribute('src'), brand.slug, token);
        if (to) el.setAttribute('src', to);
        else el.remove();
      },
    });
  }
  return rewriter
    .on('body > div.bar', { element: (el) => el.replace(clientBar(brand, adminHref, token, barExtra), { html: true }) })
    .on('nav.doc-tabs', { element: (el) => el.replace(nav.top, { html: true }) })
    .on('#site-menu', { element: (el) => el.replace(nav.sheet, { html: true }) })
    .on('nav.sub-tabs', { element: (el) => el.replace(nav.sub, { html: true }) })
    .on('body', {
      element: (el) => {
        el.setAttribute('class', `${el.getAttribute('class') || ''} client-view`.trim());
        if (ask) el.append(ask, { html: true });
      },
    })
    .on('nav.ov-index', { element: (el) => { index = true; el.onEndTag(() => { index = false; }); } })
    .on('a[href]', {
      element: (el) => {
        const to = toClient(el.getAttribute('href'), brand.slug, tabs, root);
        // A row of the Go deeper index for a tab the client doesn't have goes altogether.
        if (to === null && index) return el.remove();
        if (to === null) {
          el.removeAttribute('href');
          el.setAttribute('class', `${el.getAttribute('class') || ''} dead`.trim());
        } else el.setAttribute('href', to.startsWith(root) ? addAs(to, as) : to);
      },
    })
    .on('title', { text: (t) => { if (t.lastInTextNode) t.after(' (client view)'); } })
    .transform(response);
}

// The sample, as a client would see it, at a link anyone can open (/demo/): the client view of the
// made-up brand, with the sample's links pointed at the demo and a line saying it is a sample.
// tabs: the client tabs on show; current: the page key (nav.js pageKey).
export const DEMO_ROOT = '/demo/';
export const DEMO_PAGES = { 'ai-overview': '', 'ai-ai-all': 'ai', 'ai-visibility': 'assistant', 'ai-google': 'google', 'ai-competitors': 'competitors', 'ai-ga4': 'visits', 'ai-behaviour': 'behaviour', 'ai-answer': 'answers' };
export function demoPage(response, { brand, tabs, current, engines }) {
  const nav = clientNav(brand, tabs, current, DEMO_ROOT, engines);
  const toDemo = (href) => {
    const m = href.match(/^\/admin\/samples\/([a-z0-9-]+)\/(.*)$/);
    if (m && m[1] in DEMO_PAGES) return `${DEMO_ROOT}${DEMO_PAGES[m[1]] ? `${DEMO_PAGES[m[1]]}/` : ''}${m[2]}`;
    return href.startsWith('/admin/') ? null : href;
  };
  const bar = `<div class="bar client-bar"><span class="client-name">A sample report</span><span class="client-flag">Saltwater Supply Co. is a made-up business. Every number here is made up.</span><a href="${DEMO_ROOT}report.pdf">Download PDF</a></div>`;
  let rewriter = new HTMLRewriter();
  for (const sel of [...STRIP, ...OWNER_ONLY, 'script[src="/feedback.js"]']) rewriter = rewriter.on(sel, { element: (el) => el.remove() });
  return rewriter
    .on('head', { element: (el) => el.append('<meta name="robots" content="noindex, nofollow">', { html: true }) })
    .on('body > div.bar', { element: (el) => el.replace(bar, { html: true }) })
    .on('nav.doc-tabs', { element: (el) => el.replace(nav.top, { html: true }) })
    .on('#site-menu', { element: (el) => el.replace(nav.sheet, { html: true }) })
    .on('nav.sub-tabs', { element: (el) => el.replace(nav.sub, { html: true }) })
    .on('body', { element: (el) => el.setAttribute('class', `${el.getAttribute('class') || ''} client-view`.trim()) })
    .on('a[href]', {
      element: (el) => {
        const to = toDemo(el.getAttribute('href'));
        if (to === null) {
          el.removeAttribute('href');
          el.setAttribute('class', `${el.getAttribute('class') || ''} dead`.trim());
        } else el.setAttribute('href', to);
      },
    })
    .on('title', { text: (t) => { if (t.lastInTextNode) t.after(' (sample)'); } })
    .transform(response);
}

export const CLIENT_CSS = `
.client-bar { display: flex; align-items: center; gap: 24px; }
.client-bar .grow { flex: 1; }
.client-bar .client-name { font: 500 13px/1.3 var(--display); letter-spacing: 0.04em; text-transform: uppercase; }
.client-bar .client-flag { flex: 1; text-align: center; font: 500 13px/1.3 var(--display); letter-spacing: 0.04em; text-transform: uppercase; color: #fce233; }
.client-view a.dead { color: inherit; text-decoration: none; cursor: text; }
.client-view a.ghost.dead, .client-view a.btn.dead { display: none; }
.client-tabs { display: flex; flex-wrap: wrap; gap: 8px 24px; margin: 0; padding: 0; border: 0; }
.client-tabs legend { margin-bottom: 8px; padding: 0; font: 500 13px/1.3 var(--display); letter-spacing: 0.04em; text-transform: uppercase; }
.client-tabs .sec-note { flex-basis: 100%; margin: 0 0 4px; }
`;

// The PDF of the Overview, in the site design: the client view's Overview with the scripts, the top
// bar and the tabs taken out, the images put inline (the PDF renderer has no login), links pointed
// at the private link (or left as plain text without one), and print styles: A4, the desktop
// layout scaled to the page, no animation, and no section split across a page.
export const PRINT_CSS = `
/* A4 in shape, sized so the page lays out at the design's 1440px (the renderer prints at 90%). */
@page { size: 1296px 1833px; margin: 48px 0; }
html, body { background: #ffffff !important; }
*, *::before, *::after { animation: none !important; transition: none !important; }
.ov-sec, .ov-band, .ov-floor, .ga-changed, .ov-table, .ov-stat, .ov-next li, .ov-index a, .fn-note { break-inside: avoid; }
.ov-sec:has(.ov-next) { break-inside: auto; }
.ov-foot { break-inside: avoid; }
`;
export async function printPage(response, { brand, origin, token = null, image }) {
  const pre = `/admin/brands/${brand.slug}/client/`;
  const html = await new HTMLRewriter()
    .on('script, aside.ask', { element: (el) => el.remove() })
    .on('body > div.bar', { element: (el) => el.remove() })
    .on('nav.doc-tabs, nav.sub-tabs, #site-menu, .tabs-row .aside', { element: (el) => el.remove() })
    .on('head', { element: (el) => el.append(`<style>${PRINT_CSS}</style>`, { html: true }) })
    .on('img[src]', {
      async element(el) {
        const src = el.getAttribute('src');
        const data = src.startsWith(`/admin/brands/${brand.slug}/`) ? await image(src) : null;
        if (data) el.setAttribute('src', data);
        else if (src.startsWith('/')) el.remove();
      },
    })
    .on('a[href]', {
      element: (el) => {
        const href = el.getAttribute('href');
        if (!href.startsWith('/')) return;
        if (token && href.startsWith(pre)) el.setAttribute('href', `${origin}/c/${token}/${href.slice(pre.length)}`);
        else el.removeAttribute('href');
      },
    })
    .transform(response)
    .text();
  // The renderer judges width rules against an A4 sheet, not the page size above, so the phone and
  // tablet layouts would win. Keep those rules to screens: the PDF is the 1440px design.
  return html.replace(/@media \(max-width:/g, '@media screen and (max-width:');
}

