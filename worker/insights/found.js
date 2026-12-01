// Found in AI: the overview of every AI assistant, before each one's own page. One number each, how
// often it names the client, counted the same way as everywhere else and never blended across
// assistants, because each one answers differently.
import { esc } from '../docs/shared.js';
import { competitorsOf } from './competitors.js';
import { engineName } from './engine.js';
import { tabHero } from './hero.js';
import { stat, ARROW } from './parts.js';
import { info } from './info.js';
import { groupLabel, likeChange, likeNote } from './dashboard.js';

const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const unitOf = (e) => (e === 'google_aio' ? 'AI Overviews' : 'answers');

// items: [{ engine, rows, prevRows }] for each assistant with a finished run, latest first.
export function aiAllTab({ brand, items = [], href = (e) => e, audit = null }) {
  const list = items.map((it) => ({ ...it, c: competitorsOf(it.rows, brand, it.prevRows) })).filter((x) => x.c.n);
  if (!list.length) return '<p class="empty">No finished runs yet. Each assistant shows here once its first run finishes.</p>';
  const rate = (c) => c.me.rate;
  const n = list.length;
  const leads = list.filter((x) => x.c.me.answers && x.c.place === 1);
  const title = n === 1
    ? (leads.length ? `Named most by ${engineName(list[0].engine)}` : `Not named most by ${engineName(list[0].engine)} yet`)
    : leads.length === n ? `Named most by all ${n} assistants` : leads.length ? `Named most by ${leads.length} of ${n} assistants` : 'Not named most by any assistant yet';
  const sorted = [...list].sort((a, b) => rate(b.c) - rate(a.c));
  const said = (x) => `in ${x.c.me.answers} of ${x.c.n} ${unitOf(x.engine)} (${rate(x.c)}%)`;
  const copy = n === 1
    ? `${engineName(list[0].engine)} named you ${said(list[0])}.`
    : `${engineName(sorted[0].engine)} names you most often, ${said(sorted[0])}. ${engineName(sorted[n - 1].engine)} least, ${said(sorted[n - 1])}.`;
  const stats = list.map(({ engine, c }) => {
    const was = c.me.before?.rate;
    const d = was == null ? null : rate(c) - was;
    // A changed question list is compared like for like (dashboard.js, likeForLike).
    const chg = c.same ? likeChange(c.same) : d == null ? null : { text: d ? `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} ${Math.abs(d) === 1 ? 'point' : 'points'} on the run before` : 'Same as the run before', dir: Math.sign(d), cls: d > 0 ? 'good' : d < 0 ? 'bad' : '' };
    // On its own line, short: the badge already says "like for like".
    const like = !c.same ? '' : c.same.now == null || c.same.before == null ? 'New question list, so nothing to compare yet.' : `Counted on the ${c.same.questions} ${engine === 'google_aio' ? 'searches with an AI Overview both times' : 'questions asked both times'}: ${c.same.now}% now, ${c.same.before}% then.`;
    const place = c.me.answers ? `${c.tied?.length ? 'Joint ' : ''}${ordinal(c.place)} of ${c.field}.` : 'Not named.';
    const lead = c.top && !c.top.isBrand ? ` ${c.top.name} is named most, in ${c.top.answers}.` : '';
    return stat({ value: `${rate(c)}%`, label: engineName(engine), about: 'assistant', chg, caption: `${c.me.answers} of ${c.n} ${unitOf(engine)}. ${place}${lead}`, note: like, href: href(engine), linkText: 'Open' });
  });
  return `${tabHero({ eyebrow: 'Every assistant, side by side', title, copy: esc(copy) })}
  <section class="ov-sec ai-all"><dl class="ov-stats">${stats.join('')}</dl>
    <p class="ov-body">Each assistant is asked the same questions, several times, and counted on its own: they answer differently, so the numbers are never added together. Google AI Overviews checks your top Google searches instead.</p></section>
  ${ownPagesSection(ownPagesOf({ brand, items, audit }))}`;
}

/* ---------- Facts for the questions box ---------- */

// One line a fact, every assistant counted on its own (chat.js answers only from these).
export function assistantFacts({ brand, items = [], audit = null }) {
  const list = items.map((it) => ({ ...it, c: competitorsOf(it.rows, brand, it.prevRows) })).filter((x) => x.c.n);
  if (!list.length) return [];
  const f = [`AI assistants checked: ${list.map((x) => engineName(x.engine)).join(', ')}. Each is asked the same questions and counted on its own; their numbers are never added together or averaged.`];
  for (const { engine, c } of list) {
    const was = c.me.before?.rate;
    const place = c.me.answers ? `${c.tied?.length ? 'joint ' : ''}${ordinal(c.place)} of ${c.field} businesses named` : 'not named';
    const lead = c.top && !c.top.isBrand ? ` The business it names most is ${c.top.name}, in ${c.top.answers}.` : '';
    f.push(`${engineName(engine)}: names ${brand.name} in ${c.me.answers} of ${c.n} ${unitOf(engine)} (${c.me.rate}%), ${place}${was == null ? '' : `, against ${was}% in the run before`}.${c.same ? ` ${likeNote(c.same, { what: engine === 'google_aio' ? 'searches that showed an AI Overview both times' : 'questions asked both times' })} The overall figure must not be compared with the run before.` : ''}${lead}`);
  }
  if (list.length > 1) {
    const s = [...list].sort((a, b) => b.c.me.rate - a.c.me.rate);
    f.push(`The assistant that names ${brand.name} most often is ${engineName(s[0].engine)} (${s[0].c.me.rate}%); least often, ${engineName(s[s.length - 1].engine)} (${s[s.length - 1].c.me.rate}%).`);
  }
  const op = ownPagesOf({ brand, items, audit });
  if (op.list.length) {
    f.push(`${brand.name}'s own pages linked in the assistants' latest answers: ${op.list.length}. Most linked: ${op.list.slice(0, 5).map((p) => `${p.path === '/' ? 'the homepage' : p.path} (${op.engines.filter((e) => p.by[e]).map((e) => `${ENGINE_SHORT[e] || e} ${p.by[e]}`).join(', ')})`).join('; ')}.`);
  }
  if (op.missed.length) f.push(`Most visited pages (visits by people from any source, in Google Analytics) that no assistant links to: ${op.missed.map((m) => `${m.path === '/' ? 'the homepage' : m.path} (${m.sessions} visits)`).join(', ')}.`);
  return f;
}

/* ---------- Your pages the assistants cite ---------- */

// The client's own pages cited in each assistant's latest answers, counted once an answer, side by
// side (never blended into one rate), with the pages people visit most that no assistant cites.
// items: [{ engine, rows }] as above; audit: the latest GA4 audit, for its landing pages.
const pathOf = (url) => {
  try {
    const u = new URL(url);
    return { host: u.hostname.replace(/^www\./, '').toLowerCase(), path: (u.pathname.replace(/\/+$/, '') || '/').toLowerCase() };
  } catch {
    return null;
  }
};

const citesOf = (r) => {
  try {
    const c = typeof r.citations === 'string' ? JSON.parse(r.citations || '[]') : r.citations || [];
    return Array.isArray(c) ? c : [];
  } catch {
    return [];
  }
};
const domainsOf = (brand) => (brand.match_domains || []).map((d) => String(d).replace(/^www\./, '').toLowerCase());
const isMine = (domains) => (h) => domains.some((d) => h === d || h.endsWith(`.${d}`));
// The page that lists every answer citing one of the client's pages (Found in AI, ?cited=).
export const citedHref = (slug, path) => `/admin/brands/${slug}/ai-all/?cited=${encodeURIComponent(path)}`;

export function ownPagesOf({ brand, items = [], audit = null }) {
  const domains = domainsOf(brand);
  const mine = isMine(domains);
  const engines = items.map((it) => it.engine);
  const answers = {};
  const pages = new Map();
  for (const it of items) {
    answers[it.engine] = 0;
    for (const r of it.rows || []) {
      if (r.status !== 'done') continue;
      answers[it.engine]++;
      const seen = new Set();
      for (const c of citesOf(r)) {
        const p = pathOf(c?.url || '');
        if (!p || !mine(p.host) || seen.has(p.path)) continue;
        seen.add(p.path);
        const row = pages.get(p.path) || { path: p.path, url: `https://${p.host}${p.path === '/' ? '/' : `${p.path}/`}`, title: '', by: {}, total: 0 };
        if (!row.title && c.title && !/^https?:/i.test(c.title)) row.title = String(c.title).slice(0, 120);
        row.by[it.engine] = (row.by[it.engine] || 0) + 1;
        row.total++;
        pages.set(p.path, row);
      }
    }
  }
  const list = [...pages.values()].sort((a, b) => b.total - a.total || a.path.localeCompare(b.path));
  // Pages people land on most (GA4) that no assistant cites.
  const cited = new Set(list.map((p) => p.path));
  const missed = (audit?.data?.landing || [])
    .map((l) => ({ path: (String(l.page || '').split(/[?#]/)[0].replace(/\/+$/, '') || '/').toLowerCase(), sessions: Number(l.sessions) || 0 }))
    .map((l) => ({ ...l, url: domains[0] ? `https://${domains[0]}${l.path === '/' ? '/' : `${l.path}/`}` : '' }))
    .filter((l) => l.path.startsWith('/') && !/not set/.test(l.path) && !cited.has(l.path))
    .slice(0, 6);
  return { slug: brand.slug, engines, answers, list, missed };
}

// On a phone the columns are narrow, so the heads shorten (the full name stays for screen readers).
const ENGINE_TINY = { chatgpt: 'GPT', gemini: 'Gemini', claude: 'Claude', perplexity: 'Perp.', google_ai_mode: 'Mode', google_aio: 'AIO' };
const head = (full, tiny) => `<span class="lg">${esc(full)}</span><span class="sm" aria-hidden="true">${esc(tiny)}</span>`;
const ENGINE_SHORT = { chatgpt: 'ChatGPT', gemini: 'Gemini', claude: 'Claude', perplexity: 'Perplexity', google_ai_mode: 'AI Mode', google_aio: 'AI Overviews' };

// Full table (Found in AI), or the top few with the pages missed (Overview, compact).
export function ownPagesSection(op, { compact = false, link = null } = {}) {
  if (!op?.engines?.length) return '';
  const label = (p) => (p.path === '/' ? 'Homepage' : p.path);
  const rows = (compact ? op.list.slice(0, 6) : op.list.slice(0, 30))
    .map((p) => `<tr><th scope="row"><a href="${esc(op.slug ? citedHref(op.slug, p.path) : p.url)}">${esc(label(p))}</a>${p.title ? `<span class="url">${esc(p.title)}</span>` : ''}</th>${op.engines.map((e) => `<td class="r">${p.by[e] || '<span class="muted">0</span>'}</td>`).join('')}<td class="r"><b>${p.total}</b></td></tr>`)
    .join('');
  const missed = op.missed.length
    ? `<p class="ov-body own-missed"><b>Visited but never cited.</b>${info('never-cited')} Your most visited pages that no assistant links to. These are visits by people from any source, in Google Analytics, not visits by the AI: ${op.missed.map((m) => `${m.url ? `<a href="${esc(m.url)}" rel="noopener" target="_blank">` : ''}${esc(m.path === '/' ? 'Homepage' : m.path)}${m.url ? '</a>' : ''} (${m.sessions.toLocaleString('en-GB')} visits)`).join(', ')}.</p>`
    : '';
  const intro = op.list.length
    ? `${op.list.length} of your pages are cited${compact && op.list.length > 6 ? ', the top six here' : ''}. Each number is how many of that assistant's latest answers link to the page, counted once an answer. Open a page to see the questions behind it. Gemini names sites, not pages, so its citations count against the homepage.`
    : 'No assistant cites any of your pages yet.';
  return `<style>${OWN_PAGES_CSS}</style><section class="${compact ? 'ov-sec' : 'sec full'} own-pages" id="own-pages"><h2${compact ? ' class="ov-h2"' : ''}>${compact ? '<span class="ov-eyebrow">Your pages<span class="sr">. </span></span>What the AI reads' : 'Your pages the assistants cite'}${info('own-pages')}</h2>
    <p class="${compact ? 'ov-body' : 'sec-note'}">${intro}</p>
    ${op.list.length ? `<div class="table-wrap"><table class="own-table" style="--cols: ${op.engines.length + 1}"><thead><tr><th>Page</th>${op.engines.map((e) => `<th class="r">${head(ENGINE_SHORT[e] || e, ENGINE_TINY[e] || ENGINE_SHORT[e] || e)}</th>`).join('')}<th class="r">${head('In all', 'All')}</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><th scope="row">Answers checked</th>${op.engines.map((e) => `<td class="r">${op.answers[e] || 0}</td>`).join('')}<td></td></tr></tfoot></table></div>` : ''}
    ${missed}${compact && link ? `<p><a class="ov-link" href="${esc(link)}">Every page, every assistant</a></p>` : ''}</section>`;
}

/* ---------- One of your pages, every answer that cites it ---------- */

// For one page: each assistant's latest answers that link to it (counted on its own, never
// blended), the questions behind them, what the assistants searched first, and the other sites
// linked in the same answers. items: [{ engine, rows }] as above.
export function citedPageOf({ brand, items = [], path }) {
  const want = String(path || '').split(/[?#]/)[0].replace(/\/+$/, '').toLowerCase() || '/';
  const mine = isMine(domainsOf(brand));
  const cp = { path: want, url: '', title: '', total: 0, engines: [], prompts: new Map(), searched: new Map(), alongside: new Map() };
  const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  for (const it of items) {
    const e = { engine: it.engine, answers: 0, cites: 0, named: 0 };
    for (const r of it.rows || []) {
      if (r.status !== 'done') continue;
      e.answers++;
      const key = r.prompt_id || r.prompt_text;
      const pr = cp.prompts.get(key) || { text: r.prompt_text, grp: r.grp, by: {}, cited: 0 };
      const cell = pr.by[it.engine] || { asked: 0, cited: 0, first: null };
      cell.asked++;
      let hit = false;
      const others = new Set();
      for (const c of citesOf(r)) {
        const p = pathOf(c?.url || '');
        if (!p) continue;
        if (!mine(p.host)) {
          others.add(p.host);
          continue;
        }
        if (p.path !== want) continue;
        hit = true;
        if (!cp.url) cp.url = `https://${p.host}${p.path === '/' ? '/' : `${p.path}/`}`;
        if (!cp.title && c.title && !/^https?:/i.test(c.title)) cp.title = String(c.title).slice(0, 120);
      }
      if (hit) {
        cell.cited++;
        cell.first ??= r.id;
        pr.cited++;
        e.cites++;
        cp.total++;
        if (Number(r.brand_named)) e.named++;
        for (const h of others) bump(cp.alongside, h);
        let qs = [];
        try {
          qs = typeof r.queries === 'string' ? JSON.parse(r.queries || '[]') : r.queries || [];
        } catch {
          qs = [];
        }
        for (const q of new Set((Array.isArray(qs) ? qs : []).filter((q) => typeof q === 'string').map((q) => q.trim().toLowerCase()).filter(Boolean))) bump(cp.searched, q);
      }
      pr.by[it.engine] = cell;
      cp.prompts.set(key, pr);
    }
    cp.engines.push(e);
  }
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
  return {
    ...cp,
    prompts: [...cp.prompts.values()].filter((p) => p.cited).sort((a, b) => b.cited - a.cited || String(a.grp).localeCompare(String(b.grp))),
    searched: top(cp.searched, 15),
    alongside: top(cp.alongside, 10),
  };
}

export function citedPageTab({ brand, cp, back }) {
  const label = cp.path === '/' ? 'Homepage' : cp.path;
  const links = `<p class="cited-links">${cp.url ? `<a class="ov-link out" href="${esc(cp.url)}" rel="noopener" target="_blank">Open the page${ARROW}</a>` : ''}<a class="ov-link" href="${esc(back)}">Every page</a></p>`;
  if (!cp.total) {
    return `<style>${OWN_PAGES_CSS}</style>${tabHero({ eyebrow: 'Your page in AI answers', title: label, copy: 'No assistant links to this page in its latest run.', under: links })}`;
  }
  const n = cp.engines.filter((e) => e.cites).length;
  const copy = `${cp.title ? `${esc(cp.title)}. ` : ''}Linked in ${cp.total} ${cp.total === 1 ? 'answer' : 'answers'} from ${n === 1 ? 'one assistant' : `${n} assistants`}, each from its latest run and counted on its own.`;
  const stats = cp.engines.map((e) => stat({ value: `${e.cites} of ${e.answers}`, label: engineName(e.engine), about: 'assistant', caption: e.cites ? `Answers that link to this page. ${e.named} of them name you.` : 'Not linked in its latest run.' })).join('');
  const shown = cp.engines.filter((e) => e.answers);
  const rows = cp.prompts.map((p) => `<tr><th scope="row">${esc(p.text)}<span class="url">${esc(groupLabel(brand, p.grp))}</span></th>${shown.map((e) => {
    const c = p.by[e.engine];
    if (!c) return '<td class="r"><span class="muted">–</span></td>';
    return `<td class="r">${c.cited ? `<a href="/admin/brands/${esc(brand.slug)}/answers/${c.first}/">${c.cited} of ${c.asked}</a>` : `<span class="muted">0 of ${c.asked}</span>`}</td>`;
  }).join('')}</tr>`).join('');
  const gemini = shown.some((e) => e.engine === 'gemini') ? ' Gemini names sites, not pages, so it only counts against the homepage.' : '';
  const searched = cp.searched.length
    ? `<section class="sec full own-pages"><h2>What the assistants searched first${info('searched-first')}</h2><p class="sec-note">The web searches the assistants ran before the answers that link here. Being found for these is how the page got read.</p><ol class="cited-list">${cp.searched.map(([q, c]) => `<li>${esc(q)}<span>${c} ${c === 1 ? 'answer' : 'answers'}</span></li>`).join('')}</ol></section>`
    : '';
  const alongside = cp.alongside.length
    ? `<section class="sec full own-pages"><h2>Linked alongside it</h2><p class="sec-note">The other sites linked in the same answers: what your page is read next to.</p><ol class="cited-list">${cp.alongside.map(([h, c]) => `<li>${esc(h)}<span>${c} ${c === 1 ? 'answer' : 'answers'}</span></li>`).join('')}</ol></section>`
    : '';
  return `<style>${OWN_PAGES_CSS}</style>${tabHero({ eyebrow: 'Your page in AI answers', title: label, copy, under: links })}
  <section class="ov-sec"><dl class="ov-stats">${stats}</dl></section>
  <section class="sec full own-pages"><h2>The questions that led here</h2><p class="sec-note">Each question is asked several times. The numbers are how many of those answers link to this page; open one to read the answer.${gemini}</p>
    <div class="table-wrap"><table class="own-table" style="--cols: ${shown.length}"><thead><tr><th>Question</th>${shown.map((e) => `<th class="r">${head(ENGINE_SHORT[e.engine] || e.engine, ENGINE_TINY[e.engine] || ENGINE_SHORT[e.engine] || e.engine)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></section>
  ${searched}${alongside}`;
}

export const OWN_PAGES_CSS = `
.own-pages .table-wrap { margin-top: 32px; }
.own-table th[scope=row] { font: 500 16px/1.3 var(--display); text-align: left; }
.own-table th[scope=row] a { color: inherit; }
.own-table th[scope=row] .url { display: block; margin-top: 4px; font: 400 13px/1.3 var(--display); color: var(--muted); }
.own-table td, .own-table th { padding: 14px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }
.own-table thead th { font: 500 12px/1.2 var(--display); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
.own-table tfoot th, .own-table tfoot td { font: 400 13px/1.3 var(--display); color: var(--muted); border-bottom: 0; }
.own-table .r { text-align: right; white-space: nowrap; }
.own-missed { margin-top: 24px; }
.own-missed a { color: inherit; }
.own-table td a { color: inherit; }
/* The column heads stay under the menu as the table scrolls, so the numbers can be followed down. */
body.site .own-pages .table-wrap { overflow: visible; }
.own-table thead th { position: sticky; top: var(--stick, 0px); z-index: 2; background: #ffffff; }
.own-table .sm { display: none; }
.own-missed .info { margin: 0 8px; vertical-align: middle; }
@media (max-width: 900px) {
  /* On a phone: each page's name across the width, its numbers in a row under it, and the heads
     held at the top, so nothing scrolls sideways. */
  body.site .own-table { display: block; width: 100%; min-width: 0; }
  .own-table thead, .own-table tbody, .own-table tfoot { display: block; }
  .own-table thead { position: sticky; top: var(--stick, 0px); z-index: 2; background: #ffffff; }
  .own-table thead th { position: static; }
  .own-table tr { display: grid; grid-template-columns: repeat(var(--cols, 7), minmax(0, 1fr)); }
  .own-table thead th:first-child { display: none; }
  .own-table th[scope=row] { grid-column: 1 / -1; padding: 20px 0 6px; border-bottom: 0; }
  .own-table td, .own-table thead th { padding: 10px 2px; text-align: center !important; }
  .own-table thead th { font-size: 11px; letter-spacing: 0; }
  .own-table tfoot th[scope=row] { padding-top: 16px; }
  .own-table .lg { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .own-table .sm { display: inline; }
}
.cited-links { display: flex; flex-wrap: wrap; gap: 24px; margin-top: 24px; }
.cited-list { margin: 24px 0 0; padding: 0; list-style: none; }
.cited-list li { display: flex; justify-content: space-between; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--line); font: 400 16px/1.4 var(--display); }
.cited-list li span { color: var(--muted); white-space: nowrap; }
`;
