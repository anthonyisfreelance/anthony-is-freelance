// Found in AI: the overview of every AI assistant, before each one's own page. One number each, how
// often it names the client, counted the same way as everywhere else and never blended across
// assistants, because each one answers differently.
import { esc } from '../docs/shared.js';
import { competitorsOf } from './competitors.js';
import { engineName } from './engine.js';
import { tabHero } from './hero.js';
import { stat } from './parts.js';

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
    const chg = d == null ? null : { text: d ? `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} ${Math.abs(d) === 1 ? 'point' : 'points'} on the run before` : 'Same as the run before', dir: Math.sign(d), cls: d > 0 ? 'good' : d < 0 ? 'bad' : '' };
    const place = c.me.answers ? `${c.tied?.length ? 'Joint ' : ''}${ordinal(c.place)} of ${c.field}.` : 'Not named.';
    const lead = c.top && !c.top.isBrand ? ` ${c.top.name} is named most, in ${c.top.answers}.` : '';
    return stat({ value: `${rate(c)}%`, label: engineName(engine), about: 'assistant', chg, caption: `${c.me.answers} of ${c.n} ${unitOf(engine)}. ${place}${lead}`, href: href(engine), linkText: 'Open' });
  });
  return `${tabHero({ eyebrow: 'Every assistant, side by side', title, copy: esc(copy) })}
  <section class="ov-sec ai-all"><dl class="ov-stats">${stats.join('')}</dl>
    <p class="ov-body">Each assistant is asked the same questions, several times, and counted on its own: they answer differently, so the numbers are never added together. Google AI Overviews checks your top Google searches instead.</p></section>
  ${ownPagesSection(ownPagesOf({ brand, items, audit }))}`;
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

export function ownPagesOf({ brand, items = [], audit = null }) {
  const domains = (brand.match_domains || []).map((d) => String(d).replace(/^www\./, '').toLowerCase());
  const mine = (h) => domains.some((d) => h === d || h.endsWith(`.${d}`));
  const engines = items.map((it) => it.engine);
  const answers = {};
  const pages = new Map();
  for (const it of items) {
    answers[it.engine] = 0;
    for (const r of it.rows || []) {
      if (r.status !== 'done') continue;
      answers[it.engine]++;
      const seen = new Set();
      let cites = [];
      try {
        cites = typeof r.citations === 'string' ? JSON.parse(r.citations || '[]') : r.citations || [];
      } catch {
        cites = [];
      }
      for (const c of cites) {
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
  return { engines, answers, list, missed };
}

const ENGINE_SHORT = { chatgpt: 'ChatGPT', gemini: 'Gemini', claude: 'Claude', perplexity: 'Perplexity', google_ai_mode: 'AI Mode', google_aio: 'AI Overviews' };

// Full table (Found in AI), or the top few with the pages missed (Overview, compact).
export function ownPagesSection(op, { compact = false, link = null } = {}) {
  if (!op?.engines?.length) return '';
  const label = (p) => (p.path === '/' ? 'Homepage' : p.path);
  const rows = (compact ? op.list.slice(0, 6) : op.list.slice(0, 30))
    .map((p) => `<tr><th scope="row"><a href="${esc(p.url)}" rel="noopener" target="_blank">${esc(label(p))}</a>${p.title ? `<span class="url">${esc(p.title)}</span>` : ''}</th>${op.engines.map((e) => `<td class="r">${p.by[e] || '<span class="muted">0</span>'}</td>`).join('')}<td class="r"><b>${p.total}</b></td></tr>`)
    .join('');
  const missed = op.missed.length
    ? `<p class="ov-body own-missed"><b>Visited but never cited.</b> Your most visited pages that no assistant cites: ${op.missed.map((m) => `${m.url ? `<a href="${esc(m.url)}" rel="noopener" target="_blank">` : ''}${esc(m.path === '/' ? 'Homepage' : m.path)}${m.url ? '</a>' : ''} (${m.sessions.toLocaleString('en-GB')} visits)`).join(', ')}.</p>`
    : '';
  const intro = op.list.length
    ? `${op.list.length} of your pages are cited${compact && op.list.length > 6 ? ', the top six here' : ''}. Each number is how many of that assistant's latest answers link to the page, counted once an answer. Gemini names sites, not pages, so its citations count against the homepage.`
    : 'No assistant cites any of your pages yet.';
  return `<style>${OWN_PAGES_CSS}</style><section class="${compact ? 'ov-sec' : 'sec full'} own-pages" id="own-pages"><h2${compact ? ' class="ov-h2"' : ''}>${compact ? '<span class="ov-eyebrow">Your pages<span class="sr">. </span></span>What the AI reads' : 'Your pages the assistants cite'}</h2>
    <p class="${compact ? 'ov-body' : 'sec-note'}">${intro}</p>
    ${op.list.length ? `<div class="table-wrap"><table class="own-table"><thead><tr><th>Page</th>${op.engines.map((e) => `<th class="r">${ENGINE_SHORT[e] || esc(e)}</th>`).join('')}<th class="r">In all</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><th scope="row">Answers checked</th>${op.engines.map((e) => `<td class="r">${op.answers[e] || 0}</td>`).join('')}<td></td></tr></tfoot></table></div>` : ''}
    ${missed}${compact && link ? `<p><a class="ov-link" href="${esc(link)}">Every page, every assistant</a></p>` : ''}</section>`;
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
`;
