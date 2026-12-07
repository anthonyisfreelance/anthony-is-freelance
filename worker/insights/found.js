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
  ${ownPagesSection(ownPagesOf({ brand, items, audit }))}
  <style>${OWN_PAGES_CSS}</style>${siteFinder()}`;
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
  const gemini = shown.some((e) => e.engine === 'gemini') ? ' Gemini names sites, not pages, so it only counts against the homepage.' : '';
  const searched = cp.searched.length
    ? `<section class="sec full own-pages"><h2>What the assistants searched first${info('searched-first')}</h2><p class="sec-note">The web searches the assistants ran before the answers that link here. Being found for these is how the page got read.</p><ol class="cited-list">${cp.searched.map(([q, c]) => `<li>${esc(q)}<span>${c} ${c === 1 ? 'answer' : 'answers'}</span></li>`).join('')}</ol></section>`
    : '';
  const alongside = cp.alongside.length
    ? `<section class="sec full own-pages"><h2>Linked alongside it</h2><p class="sec-note">The other sites linked in the same answers: what your page is read next to.</p><ol class="cited-list">${cp.alongside.map(([h, c]) => `<li><a href="${esc(siteHref(brand.slug, h))}">${esc(h)}</a><span>${c} ${c === 1 ? 'answer' : 'answers'}</span></li>`).join('')}</ol></section>`
    : '';
  return `<style>${OWN_PAGES_CSS}</style>${tabHero({ eyebrow: 'Your page in AI answers', title: label, copy, under: links })}
  <section class="ov-sec"><dl class="ov-stats">${stats}</dl></section>
  <section class="sec full own-pages"><h2>The questions that led here</h2><p class="sec-note">Each question is asked several times. The numbers are how many of those answers link to this page; open one to read the answer.${gemini}</p>
    ${questionsTable(brand, shown, cp.prompts)}</section>
  ${searched}${alongside}`;
}

/* ---------- Any site: is it in the report, and which of its pages ---------- */

// "http://www.Reverbico.com/page" → "reverbico.com"; '' when it isn't a site.
export function siteKey(s) {
  let t = String(s || '').trim().toLowerCase();
  if (!t) return '';
  try {
    t = new URL(/^[a-z]+:\/\//.test(t) ? t : `https://${t}`).hostname;
  } catch {
    return '';
  }
  t = t.replace(/^www\./, '').replace(/\.$/, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(t) ? t.slice(0, 120) : '';
}
// The page for one site (Found in AI, ?site=).
export const siteHref = (slug, site) => `/admin/brands/${slug}/ai-all/?site=${encodeURIComponent(site)}`;

// For one site (its subdomains too): each assistant's latest answers that link to it, counted once
// an answer and never blended, every page of it they link, and the questions behind them.
export function siteOf({ brand, items = [], site }) {
  const want = siteKey(site);
  const on = (h) => !!want && (h === want || h.endsWith(`.${want}`));
  const sp = { site: want, total: 0, named: 0, engines: [], pages: new Map(), prompts: new Map() };
  for (const it of items) {
    const e = { engine: it.engine, answers: 0, cites: 0, named: 0 };
    for (const r of it.rows || []) {
      if (r.status !== 'done') continue;
      e.answers++;
      const key = r.prompt_id || r.prompt_text;
      const pr = sp.prompts.get(key) || { text: r.prompt_text, grp: r.grp, by: {}, cited: 0 };
      const cell = pr.by[it.engine] || { asked: 0, cited: 0, first: null };
      cell.asked++;
      const seen = new Set();
      // Whether it is the first source the answer lists: a plain count, no averages.
      const firstSrc = citesOf(r).map((c) => pathOf(c?.url || '')).find(Boolean);
      if (firstSrc && on(firstSrc.host)) e.first = (e.first || 0) + 1;
      for (const c of citesOf(r)) {
        const p = pathOf(c?.url || '');
        if (!p || !on(p.host) || seen.has(p.host + p.path)) continue;
        seen.add(p.host + p.path);
        const row = sp.pages.get(p.host + p.path) || { host: p.host, path: p.path, href: /^https?:\/\//i.test(c.url) ? String(c.url).split(/[?#]/)[0] : '', title: '', by: {}, total: 0 };
        if (!row.title && c.title && !/^https?:/i.test(c.title)) row.title = String(c.title).slice(0, 120);
        row.by[it.engine] = (row.by[it.engine] || 0) + 1;
        row.total++;
        sp.pages.set(p.host + p.path, row);
      }
      if (seen.size) {
        cell.cited++;
        cell.first ??= r.id;
        pr.cited++;
        e.cites++;
        sp.total++;
        if (Number(r.brand_named)) {
          e.named++;
          sp.named++;
        }
      }
      pr.by[it.engine] = cell;
      sp.prompts.set(key, pr);
    }
    sp.engines.push(e);
  }
  return {
    ...sp,
    pages: [...sp.pages.values()].sort((a, b) => b.total - a.total || (a.host + a.path).localeCompare(b.host + b.path)),
    prompts: [...sp.prompts.values()].filter((p) => p.cited).sort((a, b) => b.cited - a.cited || String(a.grp).localeCompare(String(b.grp))),
  };
}

// The same, as facts for the questions box (chat.js), when a question names a site.
export function siteFacts({ brand, items = [], site }) {
  const sp = siteOf({ brand, items, site });
  if (!sp.site) return [];
  if (!sp.total) return [`${sp.site}: no assistant links to this site, or any page of it, in its latest answers.`];
  const pageName = (p) => `${p.host}${p.path === '/' ? '' : p.path}`;
  // Each assistant on its own, never a total across them: how many of its answers link to the
  // site, and of those, how many name the client.
  const f = [`${sp.site} is in the report. Each assistant counted on its own: ${sp.engines.filter((e) => e.answers).map((e) => (e.cites ? `${engineName(e.engine)} links to it in ${e.cites} of its ${e.answers} answers, and ${e.named} of those ${e.cites} name ${brand.name}` : `${engineName(e.engine)} links to it in 0 of its ${e.answers} answers`)).join('; ')}.`];
  f.push(`Pages of ${sp.site} the assistants link to (${sp.pages.length} in all): ${sp.pages.slice(0, 12).map((p) => `${pageName(p)}${p.title ? ` ("${p.title}")` : ''} (${sp.engines.filter((e) => p.by[e.engine]).map((e) => `${ENGINE_SHORT[e.engine] || e.engine} ${p.by[e.engine]}`).join(', ')})`).join('; ')}${sp.pages.length > 12 ? `; and ${sp.pages.length - 12} more` : ''}.`);
  const first = sp.engines.filter((e) => e.cites);
  if (first.length) f.push(`How often ${sp.site} is the first source an answer lists: ${first.map((e) => `${engineName(e.engine)} lists it first in ${e.first || 0} of the ${e.cites} answers that link to it`).join('; ')}.`);
  f.push(`Question by question, how many answers link to ${sp.site}: ${sp.prompts.slice(0, 20).map((p) => `"${p.text}": ${Object.entries(p.by).map(([en, c]) => `${engineName(en)} in ${c.cited} of ${c.asked}`).join(', ')}`).join('; ')}${sp.prompts.length > 20 ? `; and ${sp.prompts.length - 20} more questions` : ''}.`);
  return f;
}

// Sites and businesses a question names without an address ("is shop experts cited more than me?").
// Every word of the question, and two or three words run together, is checked against the names of
// the sites the assistants link to (the part before .com or .co.uk) and the businesses they
// recommend, allowing a slip of spelling (one letter in a name of five to eight, two in a longer
// one). Common words that are also names are left out. Only what is in the latest answers counts.
const SECOND = new Set(['co', 'org', 'ac', 'gov', 'me', 'ltd', 'plc', 'net', 'com']);
const NOT_NAMES = new Set(['best', 'other', 'others', 'some', 'more', 'most', 'your', 'good', 'well', 'list', 'lists', 'blog', 'news', 'review', 'reviews', 'what', 'which', 'when', 'where', 'many', 'much', 'does', 'their', 'there', 'about', 'times', 'often', 'cited', 'cite', 'site', 'sites', 'page', 'pages', 'shop', 'shops', 'store', 'stores', 'online', 'google', 'report', 'links', 'link', 'show', 'shows', 'with', 'from', 'this', 'that', 'them', 'they', 'have', 'answers', 'answer', 'question', 'questions', 'than', 'then', 'higher', 'lower', 'preferred', 'prefer', 'compare', 'compared', 'against', 'versus', 'design', 'designer', 'designers', 'shopify', 'agency', 'agencies', 'freelance', 'freelancer', 'experts', 'expert', 'named', 'mentioned', 'recommended', 'chatgpt', 'gemini', 'claude', 'perplexity', 'mode', 'overviews']);
const squash = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
export function baseHost(h) {
  const p = String(h || '').toLowerCase().replace(/^www\./, '').split('.');
  if (p.length < 2) return '';
  const n = p.length > 2 && SECOND.has(p[p.length - 2]) && p[p.length - 1].length === 2 ? 3 : 2;
  return p.slice(-n).join('.');
}
// How far a word the question uses is from a name: 0 for the same, up to the slip allowed, else -1.
export function nameSlip(word, name) {
  if (word === name) return 0;
  const lim = name.length >= 9 ? 2 : name.length >= 5 ? 1 : 0;
  if (!lim || Math.abs(word.length - name.length) > lim) return -1;
  let prev = Array.from({ length: name.length + 1 }, (_, j) => j);
  for (let i = 1; i <= word.length; i++) {
    const cur = [i];
    for (let j = 1; j <= name.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (word[i - 1] === name[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[name.length] <= lim ? prev[name.length] : -1;
}
function wordsSaid(question) {
  const words = String(question).toLowerCase().match(/[a-z0-9]+/g) || [];
  const said = new Set(words.filter((w) => w.length >= 4 && !NOT_NAMES.has(w)));
  for (let i = 0; i + 1 < words.length; i++) {
    said.add(words[i] + words[i + 1]);
    if (i + 2 < words.length) said.add(words[i] + words[i + 1] + words[i + 2]);
  }
  return [...said];
}
// The closest of the names to anything the question says, best first: [{ key, slip, n }].
function bestNamed(said, names) {
  const out = [];
  for (const [key, { name, n }] of names) {
    if (name.length < 4 || NOT_NAMES.has(name)) continue;
    let slip = -1;
    for (const w of said) {
      const d = nameSlip(w, name);
      if (d >= 0 && (slip < 0 || d < slip)) slip = d;
    }
    if (slip >= 0) out.push({ key, slip, n });
  }
  return out.sort((a, b) => a.slip - b.slip || b.n - a.n);
}
export function sitesNamed({ items = [], question = '' }) {
  const names = new Map();
  for (const it of items) for (const r of it.rows || []) {
    if (r.status !== 'done') continue;
    for (const c of citesOf(r)) {
      const p = pathOf(c?.url || '');
      const base = p && baseHost(p.host);
      if (!base) continue;
      const e = names.get(base) || { name: squash(base.split('.')[0]), n: 0 };
      e.n++;
      names.set(base, e);
    }
  }
  return bestNamed(wordsSaid(question), names).map((x) => x.key).slice(0, 2);
}

// Businesses the assistants recommend, named in a question: [display name].
const recOf = (r) => {
  try {
    const x = typeof r.recommended === 'string' ? JSON.parse(r.recommended || '[]') : r.recommended || [];
    return Array.isArray(x) ? x : [];
  } catch {
    return [];
  }
};
export function businessesNamed({ items = [], question = '' }) {
  const names = new Map();
  for (const it of items) for (const r of it.rows || []) {
    if (r.status !== 'done') continue;
    for (const x of recOf(r)) {
      if (x?.is_brand || !x?.name) continue;
      const key = squash(x.name);
      const e = names.get(key) || { name: key, n: 0, shown: String(x.name).slice(0, 80) };
      e.n++;
      names.set(key, e);
    }
  }
  return bestNamed(wordsSaid(question), names).slice(0, 2).map((x) => names.get(x.key).shown);
}

// How often each assistant recommends one business against the client, how high in its list, and
// question by question, so a question about a topic ("for design") can be answered from the rows.
export function businessFacts({ brand, items = [], name }) {
  const key = squash(name);
  const engines = [];
  const qs = new Map();
  for (const it of items) {
    // Plain counts only: answers naming each, and, where an answer names both, which it lists first.
    const e = { engine: it.engine, n: 0, them: 0, me: 0, both: 0, meFirst: 0 };
    for (const r of it.rows || []) {
      if (r.status !== 'done' || !r.s_status) continue;
      e.n++;
      const rec = recOf(r);
      const i = rec.findIndex((x) => !x?.is_brand && squash(x?.name) === key);
      const j = rec.findIndex((x) => x?.is_brand);
      const mine = Number(r.brand_named) > 0;
      if (i >= 0) e.them++;
      if (mine) e.me++;
      if (i >= 0 && j >= 0) { e.both++; if (j < i) e.meFirst++; }
      const q = qs.get(r.prompt_text) || { text: r.prompt_text, by: {} };
      const c = q.by[it.engine] || { asked: 0, them: 0, me: 0 };
      c.asked++;
      if (i >= 0) c.them++;
      if (mine) c.me++;
      q.by[it.engine] = c;
      qs.set(r.prompt_text, q);
    }
    if (e.n) engines.push(e);
  }
  if (!engines.some((e) => e.them)) return [`${name}: no assistant recommends a business by this name in its latest answers.`];
  const line = (e) => `${engineName(e.engine)} names ${name} in ${e.them} of its ${e.n} answers and ${brand.name} in ${e.me}. ${e.both ? `In the ${e.both === 1 ? `one ${engineName(e.engine)} answer that names` : `${e.both} ${engineName(e.engine)} answers that name`} both, it lists ${brand.name} above ${name} in ${e.meFirst} and below in ${e.both - e.meFirst}.` : 'It never names both in the same answer.'}`;
  const f = [`${name} is a business the assistants recommend. Each assistant on its own: ${engines.map(line).join(' ')}`];
  const rows = [...qs.values()].filter((q) => Object.values(q.by).some((c) => c.them || c.me));
  if (rows.length) f.push(`Question by question: ${rows.slice(0, 24).map((q) => `"${q.text}": ${Object.entries(q.by).map(([en, c]) => `${engineName(en)} names ${name} in ${c.them} of ${c.asked} and ${brand.name} in ${c.me} of ${c.asked}`).join('; ')}`).join('. ')}.`);
  return f;
}

// Everything a question names, as facts: sites by address or by name, businesses by name, and the
// client's own site beside them whenever anything is named, so "more than me" can be answered.
export function namedOf({ brand, items = [], question = '', sites = [] }) {
  const found = [...new Set([...sites.map(siteKey).filter(Boolean), ...sitesNamed({ items, question })])].slice(0, 3);
  const firms = businessesNamed({ items, question });
  if (!found.length && !firms.length) return { sites: [], firms: [], facts: [] };
  const own = (brand.match_domains || []).map(siteKey).filter(Boolean)[0];
  const named = [...found];
  if (own && !found.includes(own)) found.push(own);
  const facts = [...found.flatMap((site) => siteFacts({ brand, items, site })), ...firms.flatMap((name) => businessFacts({ brand, items, name }))];
  // The pages to open for more: each site named (not the client's own), when it is in the report.
  const links = named.filter((s) => s !== own && siteOf({ brand, items, site: s }).total).slice(0, 2).map((s) => ({ label: `${s} in the report`, href: siteHref(brand.slug, s) }));
  return { sites: found, firms, facts, links };
}
export const namedFacts = (o) => namedOf(o).facts;

// A box to look any site up (a div, not a form: forms are taken out of the pages, client.js).
export const siteFinder = (value = '') => `<section class="sec full site-find" id="site-find"><h2>Look up a site</h2>
    <p class="sec-note">Type any website to see whether the assistants link to it, and which of its pages.</p>
    <div class="site-find-row"><label class="sr" for="site-q">Website</label><input id="site-q" type="text" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="200" placeholder="example.co.uk" value="${esc(value)}"><button type="button" class="btn" id="site-go">Look it up</button></div>
    <script>(function () { var q = document.getElementById('site-q'), b = document.getElementById('site-go'); if (!q || !b) return; function go() { var v = q.value.trim(); if (v) location.href = location.pathname + '?site=' + encodeURIComponent(v); } b.addEventListener('click', go); q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } }); })();</script>
  </section>`;

const questionsTable = (brand, shown, prompts) => `<div class="table-wrap"><table class="own-table q-table" style="--cols: ${shown.length}"><thead><tr><th>Question</th>${shown.map((e) => `<th class="r">${head(ENGINE_SHORT[e.engine] || e.engine, ENGINE_TINY[e.engine] || ENGINE_SHORT[e.engine] || e.engine)}</th>`).join('')}</tr></thead><tbody>${prompts.map((p) => `<tr><th scope="row">${esc(p.text)}<span class="url">${esc(groupLabel(brand, p.grp))}</span></th>${shown.map((e) => {
    const c = p.by[e.engine];
    const label = esc(ENGINE_SHORT[e.engine] || e.engine);
    if (!c) return `<td class="r" data-label="${label}"><span class="muted">–</span></td>`;
    return `<td class="r" data-label="${label}">${c.cited ? `<a href="/admin/brands/${esc(brand.slug)}/answers/${c.first}/">${c.cited} of ${c.asked}</a>` : `<span class="muted">0 of ${c.asked}</span>`}</td>`;
  }).join('')}</tr>`).join('')}</tbody></table></div>`;

export function siteTab({ brand, sp, asked = '', back }) {
  const links = `<p class="cited-links">${sp.site ? `<a class="ov-link out" href="https://${esc(sp.site)}/" rel="noopener noreferrer nofollow" target="_blank">Open the site${ARROW}</a>` : ''}<a class="ov-link" href="${esc(back)}">Found in AI</a></p>`;
  if (!sp.site) {
    return `<style>${OWN_PAGES_CSS}</style>${tabHero({ eyebrow: 'A site in AI answers', title: 'That isn’t a website', copy: `“${esc(String(asked).slice(0, 80))}” doesn’t look like a web address. Try one like example.co.uk.`, under: links })}${siteFinder()}`;
  }
  if (!sp.total) {
    return `<style>${OWN_PAGES_CSS}</style>${tabHero({ eyebrow: 'A site in AI answers', title: esc(sp.site), copy: `Not in the report: no assistant links to ${esc(sp.site)}, or any page of it, in its latest run.`, under: links })}${siteFinder(sp.site)}`;
  }
  const n = sp.engines.filter((e) => e.cites).length;
  const copy = `In the report. Linked by ${n === 1 ? 'one assistant' : `${n} assistants`}, across ${sp.pages.length} of its ${sp.pages.length === 1 ? 'page' : 'pages'}. Each assistant is counted on its own below, with how many of its answers that link here name ${esc(brand.name)}.`;
  const stats = sp.engines.map((e) => stat({ value: `${e.cites} of ${e.answers}`, label: engineName(e.engine), about: 'assistant', caption: e.cites ? `Answers that link to this site. ${e.named} of them name you.` : 'Not linked in its latest run.' })).join('');
  const shown = sp.engines.filter((e) => e.answers);
  const pageRows = sp.pages.map((p) => {
    const name = `${p.host === sp.site ? '' : p.host}${p.path === '/' ? (p.host === sp.site ? 'Homepage' : '') : p.path}`;
    return `<tr><th scope="row">${p.href ? `<a href="${esc(p.href)}" rel="noopener noreferrer nofollow" target="_blank">${esc(name)}</a>` : esc(name)}${p.title ? `<span class="url">${esc(p.title)}</span>` : ''}</th>${shown.map((e) => `<td class="r">${p.by[e.engine] ? p.by[e.engine] : '<span class="muted">0</span>'}</td>`).join('')}<td class="r"><b>${p.total}</b></td></tr>`;
  }).join('');
  const gemini = shown.some((e) => e.engine === 'gemini') ? ' Gemini names sites, not pages, so its links count against the homepage.' : '';
  return `<style>${OWN_PAGES_CSS}</style>${tabHero({ eyebrow: 'A site in AI answers', title: esc(sp.site), copy, under: links })}
  <section class="ov-sec"><dl class="ov-stats">${stats}</dl></section>
  <section class="sec full own-pages"><h2>Its pages the assistants link to</h2><p class="sec-note">Every page of ${esc(sp.site)} linked in the assistants' latest answers, subdomains included. Each number is how many of that assistant's answers link to the page, counted once an answer.${gemini}</p>
    <div class="table-wrap"><table class="own-table" style="--cols: ${shown.length + 1}"><thead><tr><th>Page</th>${shown.map((e) => `<th class="r">${head(ENGINE_SHORT[e.engine] || e.engine, ENGINE_TINY[e.engine] || ENGINE_SHORT[e.engine] || e.engine)}</th>`).join('')}<th class="r">${head('In all', 'All')}</th></tr></thead><tbody>${pageRows}</tbody></table></div></section>
  <section class="sec full own-pages"><h2>The questions that led there</h2><p class="sec-note">Each question is asked several times. The numbers are how many of those answers link to ${esc(sp.site)}; open one to read the answer.</p>
    ${questionsTable(brand, shown, sp.prompts)}</section>
  ${siteFinder()}`;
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
  /* Question by question ("3 of 3" is too wide for six columns): three to a row, each with its
     assistant's name above, and no column heads to line up with. */
  .q-table thead { display: none; }
  .q-table tr { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 4px; }
  .q-table td { padding: 8px 8px 8px 0; text-align: left !important; border-top: 0 !important; border-bottom: 0 !important; }
  .q-table td::before { content: attr(data-label); display: block; margin-bottom: 2px; font: 500 11px/1.2 var(--display); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
  .q-table tbody tr { padding-bottom: 12px; border-bottom: 1px solid var(--line); }
}
.cited-links { display: flex; flex-wrap: wrap; gap: 24px; margin-top: 24px; }
.cited-list { margin: 24px 0 0; padding: 0; list-style: none; }
.cited-list li { display: flex; justify-content: space-between; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--line); font: 400 16px/1.4 var(--display); }
.cited-list li span { color: var(--muted); white-space: nowrap; }
.cited-list li a { color: inherit; }
.site-find-row { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 24px; max-width: 676px; }
.site-find-row input { flex: 1 1 240px; min-width: 0; height: 48px; padding: 0 16px; border: 1px solid var(--ink); border-radius: 0; background: #ffffff; font: 400 16px/1 var(--display); color: var(--ink); }
.site-find-row input:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
.site-find-row .btn { width: auto; min-width: 0; }
`;
