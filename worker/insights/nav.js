// The menu: six sections, each with its own pages, grouped by the client's questions rather than by
// tool. The top row is the sections; when a section has more than one page, a second row lists them.
// On a phone the top row folds into a button, named for the section you're in, that opens a panel with every section and page
// (the browser's own popover, no script), like the menu on anthonyis.uk.
//
// Pages are named by their admin key ('' is an AI assistant page, picked by engine). The admin and
// the client view build the same menu from the same list; the client view only keeps the pages it
// has, with its own links.
import { esc } from '../docs/shared.js';
import { engineName } from './engine.js';
import { goalOf } from './audit.js';

const sales = (brand) => ((brand.shop ?? goalOf(brand).shop) ? 'orders' : 'enquiries');

// The sections and their pages: [{ key, label, pages: [{ key, label, engine? }] }].
export function sections(brand, { engines = ['chatgpt'], admin = true } = {}) {
  return [
    { key: 'overview', label: 'Overview', pages: [{ key: 'overview', label: 'Overview' }] },
    { key: 'ai', label: 'Found in AI', pages: [{ key: 'ai-all', label: 'All assistants' }, ...engines.map((e) => ({ key: `ai:${e}`, label: engineName(e), engine: e }))] },
    { key: 'google', label: 'Found on Google', pages: [{ key: 'google', label: 'Found on Google' }] },
    { key: 'competitors', label: 'Competitors', pages: [{ key: 'competitors', label: 'Competitors' }] },
    { key: 'visits', label: `Visits and ${sales(brand)}`, pages: [{ key: 'ga4', label: `Visits and ${sales(brand)}` }] },
    { key: 'site', label: 'On your site', pages: [{ key: 'behaviour', label: 'Behaviour' }, { key: 'walkthrough', label: 'Site checks' }] },
    ...(admin ? [{ key: 'admin', label: 'Admin', pages: [{ key: 'runs', label: 'Runs' }, { key: 'prompts', label: 'Prompts' }, { key: 'edit', label: 'Edit' }, { key: 'reports', label: 'Reports' }, { key: 'schedule', label: 'Schedule' }, { key: 'settings', label: 'Settings' }] }] : []),
  ];
}

// The page key for an admin tab and engine.
export const pageKey = (tab, engine = 'chatgpt') => (tab === '' ? `ai:${engine || 'chatgpt'}` : tab);

// The three parts: the top row (with the Menu button), the phone panel, and the second row.
// href(page) gives a page's link; has(page) whether it exists here.
export function navParts(list, current, { href, has = () => true, label = 'Sections' }) {
  const secs = list.map((s) => ({ ...s, pages: s.pages.filter(has) })).filter((s) => s.pages.length);
  const here = secs.find((s) => s.pages.some((p) => p.key === current)) || secs[0];
  const cur = (on) => (on ? ' aria-current="page"' : '');
  // Admin lives in the dark bar at the top (pages.js), so the top row is the client's sections
  // only; the phone panel and the second row still list it.
  const top = `<nav class="doc-tabs" aria-label="${esc(label)}">${secs.filter((s) => s.key !== 'admin').map((s) => `<a href="${esc(href(s.pages[0]))}"${cur(s === here)}>${esc(s.label)}</a>`).join('')}<button type="button" class="menu-btn" popovertarget="site-menu" aria-label="Menu, now on ${esc(here?.label || '')}">${esc(here?.label || 'Menu')}</button></nav>`;
  const sheet = `<div class="menu-sheet" id="site-menu" popover aria-label="Menu">
    <div class="menu-top"><p>Menu</p><button type="button" popovertarget="site-menu" popovertargetaction="hide">Close</button></div>
    <ul>${secs.map((s) => `<li><a class="menu-sec" href="${esc(href(s.pages[0]))}"${cur(s === here && s.pages.length === 1)}>${esc(s.label)}</a>${s.pages.length > 1 ? `<ul>${s.pages.map((p) => `<li><a href="${esc(href(p))}"${cur(p.key === current)}>${esc(p.label)}</a></li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>
  </div>`;
  const sub = `<nav class="sub-tabs" aria-label="${esc(here?.label || '')}"${here && here.pages.length > 1 ? '' : ' hidden'}>${here && here.pages.length > 1 ? here.pages.map((p) => `<a href="${esc(href(p))}"${cur(p.key === current)}>${esc(p.label)}</a>`).join('') : ''}</nav>`;
  return { top, sheet, sub };
}

export const NAV_CSS = `
.doc-tabs .menu-btn { display: none; }
.sub-tabs { display: flex; gap: 24px; margin: 0; padding: 16px 24px 0; overflow-x: auto; scrollbar-width: none; }
.sub-tabs[hidden] { display: none; }
.sub-tabs a { flex: none; padding: 6px 0; border-bottom: 1px solid transparent; font: 500 15px/1.2 var(--display); color: var(--muted); text-decoration: none; }
.sub-tabs a[aria-current] { border-color: var(--ink); color: var(--ink); }
.sub-tabs a:hover { color: var(--ink); }
.menu-sheet { position: fixed; inset: 0 0 0 auto; width: min(420px, 100%); height: 100dvh; max-height: none; margin: 0 !important; padding: 0; border: 0; background: #111111; color: #ffffff; overflow-y: auto; transform: translateX(100%); transition: transform 0.3s ease, overlay 0.3s allow-discrete, display 0.3s allow-discrete; }
.menu-sheet:popover-open { display: block; transform: none; }
@starting-style { .menu-sheet:popover-open { transform: translateX(100%); } }
.menu-sheet::backdrop { background: rgba(0, 0, 0, 0.4); }
.menu-top { display: flex; align-items: center; justify-content: space-between; padding: 20px 24px; border-bottom: 1px solid #393939; }
.menu-top p { margin: 0; font: 500 14px/1.2 var(--display); text-transform: uppercase; }
.menu-top button { padding: 0; border: 0; background: none; color: inherit; font: 500 14px/1.2 var(--display); text-transform: uppercase; cursor: pointer; }
.menu-sheet ul { list-style: none; margin: 0; padding: 0; }
.menu-sheet > ul { padding: 8px 24px 40px; }
.menu-sheet > ul > li { padding: 16px 0; border-bottom: 1px solid #393939; }
.menu-sec { display: block; font: 500 26px/1.15 var(--display); text-transform: uppercase; color: #ffffff; text-decoration: none; }
.menu-sheet li ul { margin-top: 12px; }
.menu-sheet li ul a { display: block; padding: 6px 0; font: 500 16px/1.3 var(--display); color: #c9c9c9; text-decoration: none; }
.menu-sheet a[aria-current] { color: #ffffff; text-decoration: underline; text-underline-offset: 4px; }
@media (prefers-reduced-motion: reduce) { .menu-sheet { transition: none; } }
@media (max-width: 900px) {
  .doc-tabs > a { display: none; }
  .doc-tabs { overflow: visible; }
  .doc-tabs .menu-btn { display: flex; width: 100%; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 0; border: 0; background: none; color: var(--ink); font: 500 16px/1 var(--display); text-transform: uppercase; cursor: pointer; }
  .doc-tabs .menu-btn::after { content: ""; width: 16px; height: 10px; background: linear-gradient(currentColor, currentColor) top / 100% 1.5px no-repeat, linear-gradient(currentColor, currentColor) bottom / 100% 1.5px no-repeat; }
  .sub-tabs { padding: 12px 24px 0; gap: 20px; }
}
@media print { .menu-sheet, .sub-tabs, .menu-btn { display: none !important; } }
`;
