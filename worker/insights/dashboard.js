// The AI visibility tab: the numbers from a run, the trend across runs, and every answer.
//
// summarise() turns a run's answer rows into the numbers; the render functions only draw them, so
// the samples page can feed in a canned run and get exactly the same page. Charts are plain inline
// SVG drawn here: no chart library and no scripts.
//
// Everything that came from an AI answer (text, names, quotes, titles, links) is escaped, and only
// http and https links are ever made clickable.

import { esc, fmtDate, fmtDateTime } from '../docs/shared.js';
import { tabHero } from './hero.js';
import { stat, heading, phoneTile, topPhone, topCaption } from './parts.js';
import { info } from './info.js';
import { describedBlock } from './described.js';
import { parse } from './db.js';
import { nameKey, namePattern, domainOf, isOwnDomain, commonName } from './text.js';
import { sorter, sitesIn, TAGS, LISTABLE } from './sources.js';
import { isDark, cleanColour } from './screen.js';
import { engineName, GEMINI_PRICE } from './engine.js';
import { bigArrow, words } from './tone.js';

// How often the scheduled run comes round, in words: "Every other Monday", or off.
export const EVERY = [[1, 'Every week'], [2, 'Every two weeks'], [4, 'Every four weeks'], [0, 'Only when I press Run']];
export function scheduleLine(b) {
  if (!Number(b.active)) return 'Runs only when you press Run';
  const day = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][b.run_weekday] || '';
  const n = Number(b.run_every) || 1;
  return n === 1 ? `Every ${day}` : n === 2 ? `Every other ${day}` : `Every fourth ${day}`;
}

const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const pctText = (n, d) => (d ? `${pct(n, d)}%` : '–');
const pos = (p) => (p == null || Number.isNaN(p) ? '–' : (Math.round(p * 10) / 10).toFixed(1));
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const num = (n) => Number(n || 0).toLocaleString('en-GB');

export const LIMITS = [
  'The answers are collected through the API. They can differ a good deal from what one person sees in the ChatGPT app, so read them as a sample of what it says, not a copy of anyone’s screen.',
  'Answers vary from run to run. Read the trend, not a single answer.',
];

// Only http(s) links, never passed on as a referrer or followed by search engines.
export function safeLink(url, label, cls = '') {
  let ok = false;
  try {
    const u = new URL(url);
    ok = u.protocol === 'https:' || u.protocol === 'http:';
  } catch {}
  if (!ok) return esc(label || url);
  return `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(label || url)}</a>`;
}

/* ---------- Numbers ---------- */

// What a group of questions is called on the client's pages. Group names in the prompt list are
// Anthony's working labels ("Recommendation, no modifier"), so the two main groups get plain words;
// any others keep the name he gave them.
export function groupLabel(brand, g) {
  if (g === 'A') return 'Just asking for the best';
  if (g === 'B') return 'With the words that describe you';
  return brand.groups?.[g] || `Group ${g}`;
}

export function groupKeys(brand, rows = []) {
  return [...new Set([...Object.keys(brand.groups || {}), ...rows.map((r) => r.grp)])].sort();
}

// rows: one per answer in the run, with its score fields (or nulls).
export function summarise(rows, brand, marks = new Map()) {
  const all = rows.map((r) => ({
    ...r,
    citations: typeof r.citations === 'string' ? parse(r.citations, []) : r.citations || [],
    recommended: typeof r.recommended === 'string' ? parse(r.recommended, []) : r.recommended || [],
    above: typeof r.above === 'string' ? parse(r.above, []) : r.above || [],
    flags: typeof r.flags === 'string' ? parse(r.flags, []) : r.flags || [],
    queries: typeof r.queries === 'string' ? parse(r.queries, []) : r.queries || [],
  }));
  const count = (st) => all.filter((r) => r.status === st).length;
  const scored = all.filter((r) => r.status === 'done' && r.s_status);
  const named = scored.filter((r) => r.brand_named);
  const positioned = named.filter((r) => r.brand_position != null);
  const avg = (list) => (list.length ? list.reduce((t, r) => t + r.brand_position, 0) / list.length : null);

  const groups = groupKeys(brand, all).map((g) => {
    const s = scored.filter((r) => r.grp === g);
    const n = s.filter((r) => r.brand_named);
    return {
      key: g,
      label: groupLabel(brand, g),
      answers: s.length,
      named: n.length,
      position: avg(n.filter((r) => r.brand_position != null)),
      ownCited: s.filter((r) => r.domain_cited).length,
    };
  });
  const A = groups.find((g) => g.key === 'A');
  const B = groups.find((g) => g.key === 'B');
  const gap = A && B && A.answers && B.answers ? pct(B.named, B.answers) - pct(A.named, A.answers) : null;

  // Who is recommended instead, counted once per answer, with how often they sit above the brand.
  const rivals = new Map();
  for (const r of scored) {
    const seen = new Set();
    r.recommended.forEach((x, i) => {
      if (x.is_brand) return;
      const k = nameKey(x.name);
      if (!k || seen.has(k)) return;
      seen.add(k);
      const e = rivals.get(k) || { name: x.name, answers: 0, above: 0, positions: [], spellings: new Map() };
      e.spellings.set(x.name, (e.spellings.get(x.name) || 0) + 1);
      e.answers++;
      e.positions.push(i + 1);
      if (r.above.some((a) => nameKey(a) === k)) e.above++;
      rivals.set(k, e);
    });
  }
  for (const e of rivals.values()) e.name = commonName(e.spellings);
  const instead = [...rivals.values()].sort((a, b) => b.answers - a.answers || a.name.localeCompare(b.name)).slice(0, 15);

  // Every cited site is sorted by what can be done about it (sources.js).
  const sources = sorter(scored, brand, marks);
  const pages = new Map();
  const domains = new Map();
  for (const r of scored) {
    const seenD = new Set();
    for (const c of r.citations) {
      const p = pages.get(c.url) || { url: c.url, title: c.title, answers: 0, missed: 0, own: isOwnDomain(domainOf(c.url), brand.match_domains), kind: sources.kind(domainOf(c.url)) };
      p.answers++;
      if (!r.brand_named) p.missed++;
      pages.set(c.url, p);
      const dn = domainOf(c.url);
      if (dn && !seenD.has(dn)) {
        seenD.add(dn);
        domains.set(dn, (domains.get(dn) || 0) + 1);
      }
    }
  }
  // Third-party pages behind answers that left the brand out: the lists worth getting onto.
  const missedPages = [...pages.values()].filter((p) => !p.own && p.missed).sort((a, b) => b.missed - a.missed || a.url.localeCompare(b.url)).slice(0, 3);
  const topPages = [...pages.values()].sort((a, b) => b.answers - a.answers || a.url.localeCompare(b.url)).slice(0, 15);
  const topDomains = [...domains.entries()].map(([domain, answers]) => ({ domain, answers, own: isOwnDomain(domain, brand.match_domains), kind: sources.kind(domain), owner: sources.owner(domain) }))
    .sort((a, b) => b.answers - a.answers || a.domain.localeCompare(b.domain)).slice(0, 10);

  // What the assistant searched for before answering, counted once per answer.
  const ran = new Map();
  for (const r of scored) {
    const seenQ = new Set();
    for (const q of r.queries) {
      const k = String(q).toLowerCase().trim();
      if (!k || seenQ.has(k)) continue;
      seenQ.add(k);
      const e = ran.get(k) || { query: String(q).trim(), answers: 0, named: 0 };
      e.answers++;
      if (r.brand_named) e.named++;
      ran.set(k, e);
    }
  }
  const searched = [...ran.values()].sort((a, b) => b.answers - a.answers || a.query.localeCompare(b.query));

  const flags = (brand.flags || []).map((f) => {
    const hits = scored.filter((r) => r.flags.some((x) => x.key === f.key));
    return { ...f, answers: hits.length, example: hits[0]?.flags.find((x) => x.key === f.key)?.evidence || '', exampleId: hits[0]?.id };
  });

  const prompts = [];
  for (const r of all) {
    let p = prompts.find((x) => x.prompt_id === r.prompt_id);
    if (!p) prompts.push((p = { prompt_id: r.prompt_id, text: r.prompt_text, grp: r.grp, intent: r.intent || null, answers: [] }));
    p.answers.push(r);
  }
  for (const p of prompts) p.answers.sort((a, b) => a.attempt - b.attempt);

  return {
    total: all.length,
    done: count('done'),
    none: count('none'),
    failed: count('failed'),
    cancelled: count('cancelled'),
    waiting: count('pending') + count('working'),
    scored: scored.length,
    partial: scored.filter((r) => r.s_status === 'partial').length,
    named: named.length,
    position: avg(positioned),
    ownCited: scored.filter((r) => r.domain_cited).length,
    groups,
    A,
    B,
    gap,
    median: median(positioned.map((r) => r.brand_position)),
    instead,
    topPages,
    missedPages,
    topDomains,
    sources,
    searched,
    flags,
    prompts,
    tokens: {
      input: all.reduce((t, r) => t + (r.input_tokens || 0), 0),
      output: all.reduce((t, r) => t + (r.output_tokens || 0), 0),
      searches: all.reduce((t, r) => t + (r.searches || 0), 0),
    },
  };
}

function median(list) {
  if (!list.length) return null;
  const s = [...list].sort((a, b) => a - b);
  return s[Math.floor((s.length - 1) / 2)];
}

/* ---------- Drawing ---------- */

// The short version, at the top: four big numbers, then where the brand wins and where to focus,
// worked out by rule from this run (no AI writing). `prev` is the run before, for the changes.
// The screenshot inside an iPhone in Safari: the status bar (tinted to the page, as Safari does),
// the page, then Safari's bottom bar with the address. Drawn in HTML and CSS, sized to the phone.
const SIGNAL = '<svg viewBox="0 0 18 12" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>';
const WIFI = '<svg viewBox="0 0 16 12" aria-hidden="true"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0Z"/><path d="M3.3 6.7a6.6 6.6 0 0 1 9.4 0l-1.2 1.2a4.9 4.9 0 0 0-7 0Z"/><path d="M1 4.4a9.9 9.9 0 0 1 14 0l-1.2 1.2a8.2 8.2 0 0 0-11.6 0Z"/></svg>';
const BATTERY = '<svg viewBox="0 0 27 13" aria-hidden="true"><rect x="0.5" y="0.5" width="22" height="12" rx="3.5" fill="none" stroke="currentColor" opacity="0.4"/><rect x="2" y="2" width="19" height="9" rx="2"/><path d="M24.5 4.5v4a2 2 0 0 0 0-4Z" opacity="0.4"/></svg>';
const LOCK = '<svg viewBox="0 0 10 13" aria-hidden="true"><rect x="0.5" y="5.5" width="9" height="7" rx="1.5"/><path d="M2.5 5.5V3.8a2.5 2.5 0 0 1 5 0v1.7" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';
const RELOAD = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M10 6a4 4 0 1 1-1.2-2.9" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M9.6 1.2v2.6H7"  fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';
const BACK = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M7.5 2 3.5 6l4 4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
const DOTS = '<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="2" cy="6" r="1.2"/><circle cx="6" cy="6" r="1.2"/><circle cx="10" cy="6" r="1.2"/></svg>';

export function phoneFrame(screen) {
  const tint = cleanColour(screen.tint || '#ffffff');
  const host = screen.url ? domainOf(screen.url) : '';
  return `<div class="iphone"><i class="hw act" aria-hidden="true"></i><i class="hw vup" aria-hidden="true"></i><i class="hw vdn" aria-hidden="true"></i><i class="hw pwr" aria-hidden="true"></i><i class="hw cam" aria-hidden="true"></i><div class="phone-screen">
    <div class="ios-status ${isDark(tint) ? 'on-dark' : 'on-light'}" style="background:${tint}"><span class="time">9:41</span><span class="island" aria-hidden="true"></span><span class="icons">${SIGNAL}${WIFI}${BATTERY}</span></div>
    <div class="ios-page">${screen.src ? `<img src="${esc(screen.src)}" alt="${esc(screen.alt || `The homepage of ${host} on a phone in Safari`)}" width="390" height="714">` : ''}</div>
    <div class="ios-safari"><span class="round">${BACK}</span><span class="addr">${LOCK}<b>${esc(host)}</b>${RELOAD}</span><span class="round">${DOTS}</span><i class="home" aria-hidden="true"></i></div>
  </div></div>`;
}

// Who is named across a set of answers, the brand included, counted once per answer, most first.
// Points for where a business sits in one answer: first 100, second 85, third 70, fourth 55,
// lower 40, named but outside the list of recommendations 30, not named 0. Every business is
// scored by the same rule from the same answers, so the scores compare like for like.
export const POINTS = [100, 85, 70, 55];
const pointsFor = (pos) => (pos == null ? 30 : POINTS[pos - 1] ?? 40);

// Who is named across a set of answers, the brand included, counted once per answer. The order is
// by how many answers name each business, which is the number that holds up from run to run. The
// points only break a tie in the list (the one placed higher in the lists goes first); the place
// itself counts a tie as a tie: `rank` is one more than the businesses named in more answers, and
// `tied` is the others level with the brand.
export function leaderboard(rows, brand) {
  const tally = new Map();
  let mentions = 0;
  for (const r of rows) {
    const seen = new Map();
    if (r.brand_named) seen.set('\u0000brand', { name: brand.name, pos: r.brand_position ?? null });
    (r.recommended || []).forEach((x, i) => {
      const k = nameKey(x.name);
      if (!x.is_brand && k && !seen.has(k)) seen.set(k, { name: x.name, pos: i + 1 });
    });
    for (const [k, v] of seen) {
      const e = tally.get(k) || { key: k, name: v.name, answers: 0, points: 0, isBrand: k === '\u0000brand', spellings: new Map() };
      e.spellings.set(v.name, (e.spellings.get(v.name) || 0) + 1);
      e.answers++;
      e.points += pointsFor(v.pos);
      mentions++;
      tally.set(k, e);
    }
  }
  for (const e of tally.values()) {
    e.score = rows.length ? Math.round(e.points / rows.length) : 0;
    if (!e.isBrand) e.name = commonName(e.spellings);
  }
  const byScore = (a, b) => b.score - a.score || b.answers - a.answers || (b.isBrand ? 1 : 0) - (a.isBrand ? 1 : 0) || a.name.localeCompare(b.name);
  const list = [...tally.values()].sort((a, b) => b.answers - a.answers || b.score - a.score || a.name.localeCompare(b.name));
  const ranked = [...tally.values()].sort(byScore);
  const me = list.find((e) => e.isBrand);
  return {
    n: rows.length, list, ranked, mentions, me,
    rank: me ? 1 + list.filter((e) => e.answers > me.answers).length : null,
    tied: me ? list.filter((e) => !e.isBrand && e.answers === me.answers) : [],
    scoreRank: me ? ranked.indexOf(me) + 1 : null,
    leader: list.find((e) => !e.isBrand),
  };
}

// Like for like. Two runs can only be compared on the questions both asked: change the question
// list and the overall figure moves even when no answer did (1 December 2026: a new list took the
// figure from 44% to 27% while the questions kept were level). A question is the same when its
// words are, whatever its capitals. Rows are answers with prompt_text.
//
// null when both runs asked the same questions (compare them whole). Otherwise the brand's numbers
// on the questions asked both times: { questions, n, named, now, nBefore, namedBefore, before,
// place, prevPlace }, where now and before are percentages (null with no shared questions).
const questionKey = (r) => String(r.prompt_text || '').trim().toLowerCase().replace(/\s+/g, ' ');
export function likeForLike(rows, prevRows, brand) {
  if (!prevRows) return null;
  // Rows straight from the database hold their lists as JSON text.
  const read = (r) => (typeof r.recommended === 'string' ? { ...r, recommended: parse(r.recommended, []) } : r);
  rows = rows.map(read);
  prevRows = prevRows.map(read);
  const a = new Set(rows.map(questionKey));
  const b = new Set(prevRows.map(questionKey));
  if (a.size === b.size && [...a].every((k) => b.has(k))) return null;
  const both = new Set([...a].filter((k) => b.has(k)));
  const now = leaderboard(rows.filter((r) => both.has(questionKey(r))), brand);
  const was = leaderboard(prevRows.filter((r) => both.has(questionKey(r))), brand);
  return {
    questions: both.size,
    n: now.n,
    named: now.me?.answers || 0,
    now: now.n ? pct(now.me?.answers || 0, now.n) : null,
    nBefore: was.n,
    namedBefore: was.me?.answers || 0,
    before: was.n ? pct(was.me?.answers || 0, was.n) : null,
    place: now.me ? now.rank : null,
    prevPlace: was.me ? was.rank : null,
  };
}

// A number's change when the question list changed: counted like for like, and said so.
// { text, dir, cls } for tone.js.
export function likeChange(s, what = 'run') {
  if (s.now == null || s.before == null) return { text: 'New question list', dir: 0, cls: '' };
  const d = s.now - s.before;
  if (!d) return { text: `Same as the ${what} before, like for like`, dir: 0, cls: '' };
  return { text: `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} ${Math.abs(d) === 1 ? 'point' : 'points'}, like for like`, dir: Math.sign(d), cls: d > 0 ? 'good' : 'bad' };
}
// The sentence that goes with it, for a caption.
export function likeNote(s, { what = 'questions asked both times', before = 'the run before' } = {}) {
  if (s.now == null || s.before == null) return `The question list changed since ${before}, so there is nothing to compare yet.`;
  return `The question list changed since ${before}, so the change is counted on the ${s.questions} ${what}: ${s.now}% now, ${s.before}% then.`;
}

// Names in a sentence: "A", "A and B", "A, B and 2 more".
export const namesText = (list) => {
  const n = list.map((e) => e.name);
  return n.length <= 2 ? n.join(' and ') : `${n[0]}, ${n[1]} and ${n.length - 2} more`;
};
export const nameList = (list) => esc(namesText(list));
// Places as figures (2nd, 3rd, 21st): the pages are full of numbers, so they read better that way.
export const ordWord = (n) => {
  const v = Math.abs(n) % 100;
  return `${n}${(v >= 11 && v <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[v % 10] || 'th')}`;
};

// The finding, in one sentence a client can repeat: how many answers name them, and how that
// compares with the business named most. Counts first, because the bases are small.
export function leadSentence(board, who = 'ChatGPT', unit = 'answers') {
  const { me, n, leader, rank, tied, list } = board;
  if (!n) return '';
  const of = (e) => `${e.answers} of ${n}`;
  if (!me) return `${who} didn't name you in any of the ${n} ${unit}.${leader ? ` ${esc(leader.name)} was named most, in ${of(leader)}.` : ''}`;
  const mine = `${who} named you in ${of(me)} ${unit} (${pct(me.answers, n)}%)`;
  if (rank === 1 && tied.length) return `${mine}, level with ${nameList(tied)} as the most named.`;
  if (rank === 1) return `${mine}, more than any other business.${leader ? ` ${esc(leader.name)} is next, in ${of(leader)}.` : ''}`;
  return `${mine}. ${esc(leader.name)} was named most, in ${of(leader)}. That puts you ${tied.length ? 'joint ' : ''}${ordWord(rank)} of ${list.length} businesses.`;
}

// The top of the tab: the sentence, then the businesses named most, by answers. Bars run to all
// the answers, so a full bar means named every time.
export function leadTitle(board) {
  const { me, n, rank, tied, list } = board;
  if (!n) return '';
  if (!me) return 'Not named yet';
  if (rank === 1) return tied.length ? 'Joint most named' : 'Named more than anyone';
  const w = ordWord(rank);
  return `${tied.length ? 'Joint ' : ''}${w} of ${list.length} businesses`;
}

export function summaryBlock(m, prev, screen = null, brand = {}, engine = 'chatgpt', sites = new Map(), under = '', { shop = false, link = null, prevRows = null } = {}) {
  const who = engineName(engine);
  if (!m.scored) return '';
  const done = (p) => p.answers.filter((x) => x.status === 'done' && x.s_status);
  const names = [brand.name, ...(brand.match_names || [])];
  // Questions that name the brand (who is ..., how much does ... charge) always name it back, so
  // the standings only count the questions that don't.
  const branded = (p) => (names.some(Boolean) ? namePattern(names)?.test(p.text) : false);
  const open = m.prompts.filter((p) => !branded(p));
  const rowsOf = (list) => list.flatMap(done);
  const all = leaderboard(rowsOf(open), brand);
  const gA = leaderboard(rowsOf(open.filter((p) => p.grp === 'A')), brand);
  const gB = leaderboard(rowsOf(open.filter((p) => p.grp === 'B')), brand);
  const share = all.mentions ? Math.round(((all.me?.answers || 0) / all.mentions) * 100) : 0;

  // A tile's change on the run before: { text, dir, cls } for tone.js, or null.
  const change = (now, before, was) => {
    if (before == null || now == null) return null;
    const d = now - before;
    return { text: d ? `${d > 0 ? 'Up' : 'Down'} from ${was} on the last run` : 'Same as the last run', dir: Math.sign(d), cls: d > 0 ? 'good' : d < 0 ? 'bad' : '' };
  };
  const prevA = prev?.na ? pct(prev.nameda, prev.na) : null;
  const prevB = prev?.nb ? pct(prev.namedb, prev.nb) : null;
  const rateOf = (b) => (b.n ? pct(b.me?.answers || 0, b.n) : null);
  // With the last run's answers to hand (prevRows), a group whose questions changed is compared
  // like for like: both runs counted only on the questions asked in both (likeForLike above).
  const prevOpen = prevRows ? prevRows.filter((r) => r.status === 'done' && r.s_status && !branded({ text: r.prompt_text || '' })) : null;
  const sameOf = (g) => (prevOpen
    ? likeForLike(open.filter((p) => p.grp === g).flatMap((p) => done(p).map((x) => ({ ...x, prompt_text: p.text }))), prevOpen.filter((r) => r.grp === g), brand)
    : null);
  const [sameA, sameB] = [sameOf('A'), sameOf('B')];
  const groupChange = (s, now, before, was) => {
    if (!s) return change(now, before, was);
    if (now == null) return null; // the group has no questions now
    if (s.now == null || s.before == null) return { text: 'New questions', dir: 0, cls: '' };
    const d = s.now - s.before;
    return { text: d ? `${d > 0 ? 'Up' : 'Down'} from ${s.namedBefore} of ${s.nBefore}, like for like` : 'Same as the last run, like for like', dir: Math.sign(d), cls: d > 0 ? 'good' : d < 0 ? 'bad' : '' };
  };
  const sameCap = (s, b) => (!s || !b.n ? '' : s.now == null || s.before == null ? ' These questions are new, so there is no last run to compare.' : ` The questions changed since the last run, so the change is counted on the ${s.questions} asked both times (${s.named} of ${s.n} now).`);

  // What to do next: each one from a number in this run, with what to watch next time. The advice
  // only points at sites the client can get onto. A competitor's own site is never a place to get
  // listed: it is the page to beat with one of the client's own.
  const S = m.sources;
  const site = (x) => `${safeLink(x.url, x.domain)} (${x.answers})`;
  const sitesText = (list) => list.map(site).join(', ');
  const theirs = (list) => namesText([...new Map(list.map((x) => [nameKey(x.owner || x.domain), { name: x.owner || x.domain }])).values()]);
  const behind = (rows, used = new Set()) => {
    const all = sitesIn(rows, S, { missedOnly: true }).filter((x) => x.kind !== 'own' && !used.has(x.domain));
    return { listable: all.filter((x) => LISTABLE.has(x.kind)).slice(0, 3), rivals: all.filter((x) => x.kind === 'rival').slice(0, 3), unsorted: all.filter((x) => !x.kind).length };
  };
  const HOW = {
    directory: `Directories and review sites: fill in your profile and ask recent ${shop ? 'customers' : 'clients'} for reviews there.`,
    list: 'List articles: ask the author to add you, with one line on why you belong.',
    press: `Press: offer a story${shop ? ' or a product to review' : ''}.`,
    shop: 'Retailers and marketplaces: get stocked or listed there.',
    forum: 'Forums: answer the question there yourself, openly as the business.',
  };
  const WHAT = { directory: 'a directory', list: 'a list article', press: 'press', shop: 'a retailer', forum: 'a forum' };
  const ownPage = shop
    ? 'make your homepage and main collection pages say plainly what you sell, who it is for and why buyers choose it'
    : 'make your homepage answer the plain question in its first lines: what you do, who for, and the proof';
  const actions = [];
  const used = new Set();
  if (gA.n && gA.rank !== 1) {
    const b = behind(rowsOf(open.filter((p) => p.grp === 'A')));
    b.listable.forEach((x) => used.add(x.domain));
    actions.push({
      title: `Win the general questions`,
      why: `When buyers just ask for the best, ${who} names you in ${gA.me?.answers || 0} of ${plural(gA.n, 'answer')}. ${gA.leader ? `${esc(gA.leader.name)} leads, in ${gA.leader.answers} of ${gA.n}.` : ''}`,
      todo: [
        b.listable.length ? `Those answers read ${sitesText(b.listable)}. Get listed there first.` : '',
        b.rivals.length ? `${b.listable.length ? 'They also read' : 'Those answers read'} competitors' own sites (${esc(theirs(b.rivals))}), which you can't get onto, so the answer has to come from yours.` : '',
        b.listable.length ? `Then ${ownPage}.` : b.rivals.length ? `So ${ownPage}.` : `${ownPage.charAt(0).toUpperCase()}${ownPage.slice(1)}.`,
      ].filter(Boolean).join(' '),
      watch: `“When buyers just ask for the best” goes up from ${rateOf(gA)}%.`,
    });
  }
  const b2 = behind(rowsOf(open), used);
  if (b2.listable.length) {
    const kinds = [...new Set(b2.listable.map((x) => x.kind))];
    actions.push({
      title: `Get listed where ${who} reads`,
      why: `These are cited most in answers that leave you out, and each one takes new names: ${b2.listable.map((x) => `${site(x)}, ${WHAT[x.kind]}`).join('; ')}.`,
      todo: kinds.map((k) => HOW[k]).join(' '),
      watch: `“Of answers name you” goes up from ${rateOf(all)}%.`,
    });
  }
  // Questions the brand is never named on, with the competitor's page the answers cite instead.
  const never = open.filter((p) => p.grp !== 'A' && done(p).length && !done(p).some((x) => x.brand_named));
  if (never.length) {
    const bars = never
      .map((p) => ({ p, top: sitesIn(done(p), S).find((x) => x.kind === 'rival'), own: done(p).some((x) => x.domain_cited) }))
      .filter((x) => x.top)
      .sort((x, y) => y.top.answers - x.top.answers)
      .slice(0, 3);
    actions.push({
      title: `Build a page for the ${plural(never.length, 'question')} you're never named on`,
      why: `Never named on ${never.slice(0, 3).map((p) => `“${esc(p.text)}”`).join(', ')}${never.length > 3 ? ` and ${never.length - 3} more` : ''}.`,
      todo: `${bars.length ? `${who} answers these from competitors' own pages: ${bars.map((x) => `for “${esc(x.p.text)}” it cites ${esc(x.top.owner || x.top.domain)} (${safeLink(x.top.url, shortUrl(x.top.url))}) in ${x.top.answers} of ${done(x.p).length}${x.own ? '' : ', and no page of yours'}`).join('; ')}. Those pages are the bar. ` : ''}${shop
        ? 'Give each question one page of your own, a collection or a guide, that answers it in the first paragraph, with prices, delivery and reviews on the page, linked from your homepage.'
        : 'Give each question one page of your own that answers it in the first paragraph, shows the proof (a case study, the numbers, a named client) and is linked from your homepage.'}`,
      watch: never.length === 1 ? 'You are named on it at least once.' : `Fewer than ${never.length} questions with no mention of you.`,
    });
  }
  const unsorted = sitesIn(rowsOf(open), S, { missedOnly: true }).filter((x) => !x.kind).length;
  const loud = m.flags.filter((f) => f.answers && f.answers / m.scored >= 0.1).sort((x, y) => y.answers - x.answers)[0];
  if (loud) {
    actions.push({
      title: `Tackle “${esc(loud.label)}”`,
      why: `It shows in ${pctText(loud.answers, m.scored)} of answers${loud.example ? `, for example “${esc(loud.example)}”` : ''}.`,
      todo: `Read the answers marked ⚑ in Every answer below, then answer the point on your own pages, in your words, where ${who} will read it.`,
      watch: `“${esc(loud.label)}” shows in fewer than ${pctText(loud.answers, m.scored)} of answers (Framing flags, below).`,
    });
  }

  const always = open.filter((p) => done(p).length && done(p).every((x) => x.brand_named));
  const wins = [];
  if (always.length) wins.push(`Named every time on ${plural(always.length, 'question')}, including ${always.slice(0, 2).map((p) => `“${esc(p.text)}”`).join(' and ')}.`);
  if (m.median === 1) wins.push('First in the list whenever you are named.');
  else if (m.median) wins.push(`Usually #${m.median} in the list when named.`);
  if (m.ownCited) wins.push(`Your own site is cited in ${pctText(m.ownCited, m.scored)} of answers.`);

  // Question by question. Each one is asked more than once, so "named in some answers" is the
  // closest to won and goes first; then never named; then the ones already won.
  const asked = Math.max(0, ...open.map((p) => done(p).length));
  // Prompts worded several ways for one intent (from the prompt finder) count as one question: all
  // their answers together, under the intent's name.
  const units = [];
  for (const p of open.filter((x) => done(x).length)) {
    const u = p.intent && units.find((x) => x.intent === p.intent);
    if (u) u.list.push(p);
    else units.push({ intent: p.intent, list: [p] });
  }
  const qs = units.map((u) => {
    const ans = u.list.flatMap(done);
    return { p: u.list[0], label: u.list.length > 1 ? `${u.intent} (${u.list.length} wordings)` : u.list[0].text, n: ans.length, k: ans.filter((x) => x.brand_named).length, lead: leaderboard(ans, brand).leader };
  });
  const qRow = (q, rival = true) => `<li>${link ? `<a href="${esc(link({ prompt: q.p.prompt_id, group: null, named: null }))}">${esc(q.label)}</a>` : `<span>${esc(q.label)}</span>`}<span class="qs-c">${q.k} of ${q.n}</span>${rival && q.lead ? `<span class="qs-w">${esc(q.lead.name)} is named most, in ${q.lead.answers} of ${q.n}</span>` : ''}</li>`;
  const band = (title, sub, list, max, rival = true) => (list.length
    ? `<div class="qs-band"><div class="qs-head"><h3>${title}</h3><p>${plural(list.length, 'question')}. ${sub}</p></div><ul>${list.slice(0, max).map((q) => qRow(q, rival)).join('')}${list.length > max ? `<li class="qs-more">And ${list.length - max} more, in Every answer below.</li>` : ''}</ul></div>`
    : '');
  const some = qs.filter((q) => q.k > 0 && q.k < q.n).sort((x, y) => y.k / y.n - x.k / x.n);
  const none = qs.filter((q) => q.k === 0).sort((x, y) => (y.lead?.answers || 0) - (x.lead?.answers || 0));
  const every = qs.filter((q) => q.k === q.n);
  const questions = asked > 1 && engine !== 'google_aio'
    ? `<section class="ov-sec ai-qs">${heading('Question by question', 'Where you’re named, and where you’re not', 2, `Each question is asked ${asked === 2 ? 'twice' : `${asked} times`}, because answers vary. The ones you’re named on sometimes are the closest to won, so start there.`).replace('</h2>', `${info('questions')}</h2>`)}
      ${band('Close', 'Named in some answers, not all.', some, 8)}${band('Never named', 'These need a page of your own, or a listing.', none, 8)}${band('Won', 'Named every time.', every, 5, false)}</section>`
    : '';

  const unit = engine === 'google_aio' ? 'AI Overviews' : 'answers';
  // At a glance: the Overview's number style. Every caption gives the count behind the percentage.
  const capOf = (b) => {
    if (!b.n) return 'No answers yet.';
    const mine = b.me?.answers || 0;
    const lead = b.leader;
    const s = `${mine} of ${plural(b.n, 'answer')}.`;
    if (mine && b.rank === 1) return `${s} ${b.tied.length ? `Level with ${namesText(b.tied)} as the most named.` : 'Named more than anyone.'}`;
    return lead ? `${s} ${lead.name} is named most, in ${lead.answers}.` : s;
  };
  // Group names are Anthony's own labels from the prompt list, so the client sees plain words.
  const bLabel = 'When they add the words that describe you';
  const pc = (v) => (v == null ? '–' : `${v}%`);
  const glance = [
    ...(engine === 'google_aio' ? [] : [
      stat({ value: pc(rateOf(gA)), label: 'When buyers just ask for the best', about: 'groupA', chg: groupChange(sameA, rateOf(gA), prevA, prev?.na ? `${prev.nameda} of ${prev.na}` : ''), caption: capOf(gA) + sameCap(sameA, gA) }),
      stat({ value: pc(rateOf(gB)), label: bLabel, about: 'groupB', chg: groupChange(sameB, rateOf(gB), prevB, prev?.nb ? `${prev.namedb} of ${prev.nb}` : ''), caption: capOf(gB) + sameCap(sameB, gB) }),
    ]),
    stat({ value: `${share}%`, label: 'Share of all business mentions', about: 'share', caption: `${all.me?.answers || 0} of ${plural(all.mentions, 'mention')} in these ${unit}.` }),
    stat({ value: pctText(m.ownCited, m.scored), label: `${unit === 'answers' ? 'Answers' : 'AI Overviews'} that cite your site`, about: 'cited', caption: `${m.ownCited} of ${plural(m.scored, unit === 'answers' ? 'answer' : 'AI Overview')} used one of your pages as a source.` }),
  ];
  return `${tabHero({ eyebrow: `How often ${who} names you`, title: leadTitle(all), copy: leadSentence(all, who, unit), under })}
  ${fieldBlock(all, who, unit, screen, brand, sites)}
  <section class="ov-sec ai-glance">${heading('The numbers', 'At a glance', 2, engine === 'google_aio' ? '' : gapWords(m))}<dl class="ov-stats">${glance.join('')}</dl></section>
  ${questions}
  <section class="summary" aria-label="What to do next">
    <div class="sum-next">
      ${heading('Next steps', 'What to do next')}
      ${unsorted && brand.slug ? `<p class="owner-note" data-owner>${plural(unsorted, 'site')} behind these answers ${unsorted === 1 ? "isn't" : "aren't"} sorted yet, so the steps below leave ${unsorted === 1 ? 'it' : 'them'} out. AI sorts new sites a few minutes after each run. <a href="/admin/brands/${esc(brand.slug)}/edit/#sources">Check or sort ${unsorted === 1 ? 'it' : 'them'} now on the Edit page</a>.</p>` : ''}
      ${actions.length ? `<ol class="steps">${actions.slice(0, 4).map((x, i) => `<li><span class="n">${String(i + 1).padStart(2, '0')}</span><div class="step"><h3>${x.title}</h3><dl class="step-rows"><div><dt>Why</dt><dd>${x.why}</dd></div><div><dt>Do</dt><dd>${x.todo}</dd></div><div class="measure"><dt>Measure</dt><dd>${x.watch}</dd></div></dl></div></li>`).join('')}</ol>` : '<p class="muted">Nothing stands out in this run.</p>'}
    </div>
    ${wins.length ? `<div class="sum-wins"><h3 class="wins-h">Where you win</h3><ol class="steps wins">${wins.map((w, i) => `<li><span class="n">${String(i + 1).padStart(2, '0')}</span><p class="win">${w}</p></li>`).join('')}</ol></div>` : ''}
    <p class="sum-note">How to read it: there is no industry standard for these numbers, so none is shown. The fair yardstick is the other businesses ${who} names in the same answers. ${esc(LIMITS[1])}</p>
  </section>`;
}

// Who is named most, as a 50/50 like the Overview's shop floor: the client's homepage on a phone
// (scrolling, when the whole page was saved) on one side, the businesses named most on the other.
function fieldBlock(board, who, unit, screen, brand, sites = new Map()) {
  if (!board.n) return '';
  const shown = board.list.slice(0, 6);
  if (board.me && !shown.includes(board.me)) shown.push(board.me);
  const rows = shown
    .map((e) => `<li${e.isBrand ? ' class="me"' : ''}><span class="who">${esc(e.isBrand ? brand.name : e.name)}${e.isBrand ? ' <small>you</small>' : ''}</span><span class="sbar"><span style="width:${pct(e.answers, board.n)}%"></span></span><span class="pts">${e.answers} of ${board.n}</span></li>`)
    .join('');
  // The homepage of whoever is named most: the client's when they lead, otherwise the leader's.
  const lead = board.list[0];
  const phone = topPhone(lead, { brand, screen, sites });
  const shot = phone ? phoneTile(phone.name, phone) : '';
  // The picture speaks for itself; only a missing one is explained, and only to Anthony.
  const note = lead && (!phone || phone.placeholder) ? `<p class="field-shot" data-owner>${topCaption(phone, lead)}</p>` : '';
  return `<section class="ov-floor ai-field">
    ${shot}
    <div class="ov-copy">
      <h2 class="ov-h2"><span class="ov-eyebrow">Named most, of ${plural(board.n, unit === 'answers' ? 'answer' : 'AI Overview')}<span class="sr">. </span></span>Who ${esc(who)} names${info('place')}</h2>
      <ol class="score-list">${rows}</ol>
      <p class="ov-body">Counted from questions that don't already name you, so every business starts level. Each business counts once per answer. Answers vary from run to run, so read the direction over several runs, not one.</p>
      ${note}
    </div>
  </section>`;
}

// The gap between the plain question (group A) and the same question with the brand's own words
// (group B), in one plain sentence: found when people just ask, or only when they know what to ask?
export function gapWords(m) {
  if (!m.A || !m.B || m.gap == null) return '';
  const a = pct(m.A.named, m.A.answers);
  const b = pct(m.B.named, m.B.answers);
  if (Math.abs(b - a) < 5) return 'You’re found about as often whether or not they add the extra words.';
  return b > a ? 'You’re found mostly when people add the words that describe you. The aim is to close the gap, so you’re named when they just ask for the best.' : 'You do better when they just ask for the best than when they add the words that describe you.';
}

const bar = (n, d, cls = '') => `<span class="meter${cls ? ` ${cls}` : ''}" aria-hidden="true"><span style="width:${pct(n, d)}%"></span></span>`;

const eyebrow2 = (t) => `<span class="eyebrow">${esc(t)}<span class="sr">. </span></span>`;

export function headline(m) {
  const p = m.median || (m.position == null ? null : Math.round(m.position));
  const left = [m.failed ? `${m.failed} failed` : '', m.cancelled ? `${m.cancelled} stopped` : '', m.waiting ? `${m.waiting} still to ask` : '', m.partial ? `${m.partial} scored by rule only` : ''].filter(Boolean).join(', ');
  return `<dl class="ov-stats ai-detail">
    ${stat({ value: pctText(m.named, m.scored), label: 'Named in answers, all questions', caption: `${m.named} of ${plural(m.scored, 'answer')}, including questions that already name you, which always name you back.` })}
    ${stat({ value: p ? `#${p}` : '–', label: 'Your usual place in the list', caption: p ? `When you’re named, you’re usually ${ordWord(p)}. The order changes a lot from answer to answer, so being named matters more than where.` : 'Shows once you’re named.' })}
    ${stat({ value: `${m.done} of ${m.total}`, label: 'Answers', caption: left ? `${left}.` : 'All asked and scored.' })}
  </dl>`;
}


export function groupTable(m, link) {
  const rows = m.groups
    .map((g) => `<tr><td><a href="${esc(link({ group: g.key }))}">${esc(g.key)}. ${esc(g.label)}</a></td><td class="r">${g.answers}</td><td class="r">${pctText(g.named, g.answers)}</td><td class="w-meter">${bar(g.named, g.answers)}</td><td class="r">${pos(g.position)}</td><td class="r">${pctText(g.ownCited, g.answers)}</td></tr>`)
    .join('');
  return `<section class="sec full"><h2>By group</h2><div class="table-wrap"><table>
    <thead><tr><th>Group</th><th class="r">Answers</th><th class="r">Named</th><th class="w-meter"><span class="sr">Bar</span></th><th class="r">Avg position</th><th class="r">Own site cited</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="6" class="muted">No answers yet.</td></tr>'}</tbody></table></div></section>`;
}

export function insteadTable(m, link = null) {
  const rows = m.instead
    .map((r, i) => `<tr><td><span class="n">${i + 1}</span>${link ? `<a href="${esc(link({ named: r.name, group: null, prompt: null }))}">${esc(r.name)}</a>` : esc(r.name)}</td><td class="r">${r.answers}</td><td class="r">${pctText(r.answers, m.scored)}</td><td class="r">${pos(r.positions.reduce((t, p) => t + p, 0) / r.positions.length)}</td><td class="r">${r.above}</td></tr>`)
    .join('');
  return `<section class="sec full"><h2>Who is named instead</h2>
    <p class="sec-note">Businesses and people recommended in these answers, other than the brand. Counted once per answer. Open a name to see the answers that recommend it.</p>
    <div class="table-wrap"><table>
    <thead><tr><th>Name</th><th class="r">Answers</th><th class="r">Share</th><th class="r">Avg position</th><th class="r">Above the brand</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5" class="muted">Nobody yet.</td></tr>'}</tbody></table></div></section>`;
}

// How a cited site is sorted (sources.js): the client's own, a competitor's, or somewhere to get listed.
const kindPill = (x) => (x.own ? '<span class="pill own">Own site</span>' : TAGS[x.kind] ? `<span class="pill">${TAGS[x.kind]}</span>` : '');

export function citedTables(m) {
  const pages = m.topPages
    .map((p, i) => `<tr><td><div class="pg"><span class="n">${i + 1}</span><div>${safeLink(p.url, p.title || p.url)}<span class="url">${esc(shortUrl(p.url))}</span></div></div></td><td>${kindPill(p)}</td><td class="r">${p.answers}</td></tr>`)
    .join('');
  const domains = m.topDomains
    .map((d) => `<tr><td>${esc(d.domain)}</td><td>${kindPill(d)}</td><td class="r">${d.answers}</td><td class="r">${pctText(d.answers, m.scored)}</td></tr>`)
    .join('');
  return `<section class="sec full"><h2>Most cited pages</h2>
    <p class="sec-note">The pages answers link to as sources, by how many answers cite them. Directories, list articles and press are the ones to get onto. A competitor's own page can't be got onto, but it shows what a winning page looks like.</p>
    <div class="table-wrap"><table class="cited">
    <thead><tr><th>Page</th><th></th><th class="r">Answers</th></tr></thead>
    <tbody>${pages || '<tr><td colspan="3" class="muted">No links cited yet.</td></tr>'}</tbody></table></div>
    <h3 class="sub-h">Most cited sites</h3>
    <div class="table-wrap"><table>
    <thead><tr><th>Site</th><th></th><th class="r">Answers</th><th class="r">Share</th></tr></thead>
    <tbody>${domains || '<tr><td colspan="4" class="muted">None yet.</td></tr>'}</tbody></table></div></section>`;
}

// The web searches the assistant ran before answering: the nearest thing to seeing how it looks
// for an answer. Shown when the engine says what it searched for.
export function searchedTable(m, who = 'ChatGPT') {
  if (!m.searched?.length) return '';
  const rows = m.searched.slice(0, 15)
    .map((s, i) => `<tr><td><span class="n">${i + 1}</span>${esc(s.query)}</td><td class="r">${s.answers}</td><td class="r">${s.named} of ${s.answers}</td></tr>`)
    .join('');
  return `<section class="sec full" id="searched"><h2>What ${esc(who)} searched for</h2>
    <p class="sec-note">Before it answers, ${esc(who)} runs its own web searches, in its own words. These are the ones it ran most in this run${m.searched.length > 15 ? `, the top 15 of ${m.searched.length}` : ''}. Being found for these searches is how a page gets read, so they are worth a page of your own.</p>
    <div class="table-wrap"><table>
    <thead><tr><th>Search it ran</th><th class="r">Answers</th><th class="r">Named you in</th></tr></thead>
    <tbody>${rows}</tbody></table></div></section>`;
}

export function flagTable(m, answerHref) {
  if (!m.flags.length) return `<section class="sec full"><h2>Framing flags</h2><p class="muted">No flags set for this brand. Add them in Settings.</p></section>`;
  const rows = m.flags
    .map((f) => `<tr><td>${esc(f.label)}${f.description ? `<span class="url">${esc(f.description)}</span>` : ''}</td><td class="r">${f.answers}</td><td class="r">${pctText(f.answers, m.scored)}</td><td class="quote">${f.example ? `“${esc(f.example)}” <a href="${esc(answerHref(f.exampleId))}">Read</a>` : ''}</td></tr>`)
    .join('');
  return `<section class="sec full"><h2>Framing flags</h2><div class="table-wrap"><table>
    <thead><tr><th>Flag</th><th class="r">Answers</th><th class="r">Share</th><th>Example</th></tr></thead>
    <tbody>${rows}</tbody></table></div></section>`;
}

function shortUrl(url) {
  try {
    const u = new URL(url);
    return `${u.hostname.replace(/^www\./, '')}${u.pathname === '/' ? '' : u.pathname}`.slice(0, 90);
  } catch {
    return String(url).slice(0, 90);
  }
}

// The trend: mention rate per run, overall and for groups A and B, with the launch date marked.
export function trendChart(trend, brand) {
  // Only finished runs that count are on the line: one still being asked, stopped short or failed
  // is in the table below but isn't a result.
  const points = [...trend].filter((t) => t.n && t.status === 'complete').sort((a, b) => a.started_at.localeCompare(b.started_at));
  if (points.length < 2) {
    return `<p class="muted">The trend line starts after the second run.</p>`;
  }
  const W = 1052, H = 260, L = 44, R = 16, T = 16, Bm = 36;
  const t0 = Date.parse(points[0].started_at);
  const t1 = Date.parse(points[points.length - 1].started_at);
  const launch = brand.launch_date ? Date.parse(`${brand.launch_date}T12:00:00Z`) : null;
  const lo = Math.min(t0, launch && launch < t0 ? launch : t0);
  const hi = Math.max(t1, launch && launch > t1 ? launch : t1);
  const x = (t) => L + ((t - lo) / Math.max(1, hi - lo)) * (W - L - R);
  const y = (v) => T + (1 - v / 100) * (H - T - Bm);
  const series = [
    { key: 'all', label: 'All answers', cls: 's-all', v: (p) => pct(p.named, p.n) },
    { key: 'A', label: groupLabel(brand, 'A'), cls: 's-a', v: (p) => (p.na ? pct(p.nameda, p.na) : null) },
    { key: 'B', label: groupLabel(brand, 'B'), cls: 's-b', v: (p) => (p.nb ? pct(p.namedb, p.nb) : null) },
  ];
  const grid = [0, 25, 50, 75, 100].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="g"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}%</text>`).join('');
  const lines = series
    .map((s) => {
      const pts = points.map((p) => [x(Date.parse(p.started_at)), s.v(p)]).filter(([, v]) => v != null);
      if (!pts.length) return '';
      const d = pts.map(([px, v], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${y(v).toFixed(1)}`).join(' ');
      return `<path d="${d}" class="${s.cls}"/>${pts.map(([px, v]) => `<circle cx="${px.toFixed(1)}" cy="${y(v).toFixed(1)}" r="3.5" class="${s.cls}"/>`).join('')}`;
    })
    .join('');
  const step = Math.ceil(points.length / 8);
  const labels = points
    .map((p, i) => [p, i])
    .filter(([, i]) => i % step === 0 || i === points.length - 1)
    .map(([p, i]) => `<text x="${x(Date.parse(p.started_at)).toFixed(1)}" y="${H - 12}" text-anchor="${i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}">${esc(fmtDate(p.started_at))}</text>`)
    .join('');
  const mark = launch ? `<line x1="${x(launch)}" x2="${x(launch)}" y1="${T}" y2="${H - Bm}" class="launch"/><text x="${x(launch) + 6}" y="${T + 12}" class="launch-t">Launch ${esc(fmtDate(brand.launch_date))}</text>` : '';
  const summary = points.map((p) => `${fmtDate(p.started_at)}: ${pct(p.named, p.n)}%`).join(', ');
  return `<figure class="chart">
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mention rate by run. ${esc(summary)}">${grid}${mark}${lines}${labels}</svg>
    <figcaption class="legend">${series.map((s) => `<span class="${s.cls}">${esc(s.label)}</span>`).join('')}</figcaption>
  </figure>`;
}

export function runList(trend, current, link) {
  const rows = trend
    .map((r) => `<tr${r.id === current ? ' class="here"' : ''}><td><a href="${esc(link({ run: r.id }))}">${esc(fmtDateTime(r.started_at))}</a></td><td>${esc(r.kind === 'weekly' ? 'Weekly' : r.kind === 'manual' ? 'Run now' : r.kind)}</td><td>${r.status === 'running' ? '<span class="pill sent">Running</span>' : ''}</td><td class="r">${r.n}</td><td class="r">${pctText(r.named, r.n)}</td><td class="r">${r.na ? pctText(r.nameda, r.na) : '–'}</td><td class="r">${r.nb ? pctText(r.namedb, r.nb) : '–'}</td><td class="r">${pos(r.pos)}</td></tr>`)
    .join('');
  return `<div class="table-wrap"><table class="runs">
    <thead><tr><th>Run</th><th>Kind</th><th></th><th class="r">Scored</th><th class="r">Named</th><th class="r">A</th><th class="r">B</th><th class="r">Avg position</th></tr></thead>
    <tbody>${rows}</tbody></table></div>`;
}

// Every answer in the run, one row per prompt with its attempts, filtered by group or prompt.
export function answersList(m, { group, prompt, link, answerHref, named = null }) {
  // ?named= shows only the prompts where that business was recommended, and marks those attempts.
  const nk = named ? nameKey(named) : '';
  const names = (a) => nk && (a.recommended || []).some((x) => nameKey(x.name) === nk);
  const list = m.prompts.filter((p) => (!group || p.grp === group) && (!prompt || p.prompt_id === prompt) && (!nk || p.answers.some(names)));
  const filters = `<nav class="views filters" aria-label="Filter answers">
    <a href="${esc(link({ group: null, prompt: null, named: null }))}"${!group && !prompt && !nk ? ' aria-current="page"' : ''}>All</a>
    ${m.groups.map((g) => `<a href="${esc(link({ group: g.key, prompt: null, named: null }))}"${group === g.key ? ' aria-current="page"' : ''}>${esc(g.key)}</a>`).join('')}
    ${nk ? `<a href="${esc(link({ group: null, prompt: null, named: null }))}" aria-current="page">Naming ${esc(named)} ×</a>` : ''}
  </nav>`;
  const cell = (a) => {
    if (a.status !== 'done') return `<span class="pill${a.status === 'failed' ? ' overdue' : ''}">${esc({ working: 'asking', none: 'No AI Overview' }[a.status] || a.status)}</span>`;
    const label = a.brand_named ? (a.brand_position ? `#${a.brand_position}` : 'Named') : 'Not named';
    const flags = (a.flags || []).length;
    const them = names(a);
    return `<a class="ans${a.brand_named ? ' yes' : ''}${them ? ' them' : ''}" href="${esc(answerHref(a.id))}"${them ? ` title="Recommends ${esc(named)}"` : ''}>${esc(label)}${them ? ' ●' : ''}${flags ? ` <b title="${flags} framing flag${flags === 1 ? '' : 's'}">${flags}⚑</b>` : ''}</a>`;
  };
  const rows = list
    .map((p) => {
      const named = p.answers.filter((a) => a.status === 'done' && a.brand_named).length;
      const done = p.answers.filter((a) => a.status === 'done').length;
      return `<tr><td class="g-key">${esc(p.grp)}</td><td><a href="${esc(link({ prompt: p.prompt_id, group: null }))}">${esc(p.text)}</a></td><td class="r">${done ? `${named} of ${done}` : '–'}</td><td class="atts">${p.answers.map(cell).join('')}</td></tr>`;
    })
    .join('');
  const excerpts = prompt
    ? list.flatMap((p) => p.answers).filter((a) => a.status === 'done' && a.text)
      .map((a) => `<li><a href="${esc(answerHref(a.id))}">Attempt ${a.attempt}</a><p>${esc(String(a.text).replace(/\s+/g, ' ').slice(0, 320))}…</p></li>`).join('')
    : '';
  return `<section class="sec full" id="answers"><h2>Every answer</h2>
    <p class="sec-note">Each prompt with its attempts. #2 means the brand was the second business recommended. Open any one to read it in full.${nk ? ` ● marks the answers that recommend ${esc(named)}.` : ''}</p>
    ${filters}
    <div class="table-wrap"><table class="answers">
    <thead><tr><th></th><th>Prompt</th><th class="r">Named</th><th>Attempts</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="4" class="muted">No answers match.</td></tr>'}</tbody></table></div>
    ${excerpts ? `<ul class="excerpts">${excerpts}</ul>` : ''}
  </section>`;
}

// Gemini's cost: the tokens at Google's list price for the model, when the price is known, and the
// searches, which are free up to 5,000 grounded answers a month across the account.
function geminiCost(m, model) {
  const p = GEMINI_PRICE[model] || GEMINI_PRICE[Object.keys(GEMINI_PRICE).find((k) => String(model || '').startsWith(k))];
  const tokens = p ? (m.tokens.input * p.input + m.tokens.output * p.output) / 1e6 : null;
  return `Usage this run: ${num(m.tokens.searches)} Google searches, ${num(m.tokens.input)} input and ${num(m.tokens.output)} output tokens (output includes thinking).${tokens != null ? ` Tokens cost about $${tokens.toFixed(2)} at Google's list price.` : ''} Searches are free for the first 5,000 answers a month across all clients, then $14 per 1,000 searches. Scoring is extra, on a cheaper model.`;
}

export function methodNote(run, m, model) {
  return `<section class="fine method"><h2>Method</h2><div class="cols">
    <p>Run started ${esc(fmtDateTime(run.started_at))}${run.completed_at ? `, finished ${esc(fmtDateTime(run.completed_at))}` : ''}. ${run.engine === 'google_aio'
      ? `Engine: Google search through DataForSEO, location United Kingdom, desktop, in English, with the AI Overview loaded. The searches are the brand's ${m.total} most seen UK searches in Search Console over the 28 days before the run, leaving out its own name, each checked once. An AI Overview showed on ${m.done}${m.none ? `, none on ${m.none}` : ''}${m.failed ? `, ${m.failed} failed` : ''}.`
      : `Engine: ${run.engine === 'google_ai_mode' ? 'Google AI Mode through DataForSEO, location United Kingdom, desktop, in English' : run.engine === 'gemini' ? `Gemini through Google's Gemini API with Google Search on${model ? `, model ${esc(model)}` : ''}. The API has no location setting, so each question is sent with one line saying the person asking is in the United Kingdom. Gemini names the sites it read, not the pages, so its cited pages show as sites` : run.engine === 'claude' ? `Claude through Anthropic's API with web search on, location United Kingdom${model ? `, model ${esc(model)}` : ''}` : run.engine === 'perplexity' ? `Perplexity through its Agent API with its "fast" preset, its own quick answer with a web search${model ? `, model ${esc(String(model).replace(/ \(UK\)$/, ''))}` : ''}${/ \(UK\)$/.test(String(model || '')) ? ', location United Kingdom' : ". These answers weren't asked with a United Kingdom location"}` : `ChatGPT through the OpenAI API with web search on, location United Kingdom${model ? `, model ${esc(model)}` : ''}`}. Each prompt asked ${plural(run.attempts, 'time')}, ${plural(m.total, 'answer')} in all, ${m.done} answered${m.failed ? `, ${m.failed} failed` : ''}.`}</p>
    <p>${(['gemini', 'claude', 'perplexity'].includes(run.engine) ? [LIMITS[0].replace('ChatGPT', engineName(run.engine)), LIMITS[1]] : run.engine !== 'chatgpt' && run.engine ? ['Answers come from a real Google search in the UK, signed out, so they can differ from what a signed-in person sees.', LIMITS[1]] : LIMITS).map(esc).join(' ')}</p>
    <p>${run.engine === 'google_aio' ? `Cost this run: about $${((m.done + m.none) * 0.004).toFixed(2)} at DataForSEO's live price, plus scoring the Overviews on a cheaper model.` : run.engine === 'google_ai_mode' ? `Cost this run: about $${(m.done * 0.004).toFixed(2)} at DataForSEO's live price, plus scoring on a cheaper model.` : run.engine === 'gemini' ? geminiCost(m, model) : run.engine === 'claude' ? `Usage this run: ${num(m.tokens.searches)} web searches (Anthropic charges $10 per 1,000), ${num(m.tokens.input)} input and ${num(m.tokens.output)} output tokens for the answers (scoring is extra, on a cheaper model).` : run.engine === 'perplexity' ? `Usage this run: ${num(m.tokens.searches)} web searches, ${num(m.tokens.input)} input and ${num(m.tokens.output)} output tokens. Perplexity bills the searches and tokens together; its API dashboard shows the cost (scoring is extra, on a cheaper model).` : `Usage this run: ${num(m.tokens.searches)} web searches, ${num(m.tokens.input)} input and ${num(m.tokens.output)} output tokens for the answers (scoring is extra, on a cheaper model).`}</p>
  </div></section>`;
}

/* ---------- The tab ---------- */

// The whole tab, from loaded data. Used by the brand page and by the samples.
export function visibilityContent({ brand, trend, run, rows = [], prevRows = null, group = null, prompt = null, named = null, link, answerHref, progress = null, promptCount = 0, sample = false, screen = null, engine = 'chatgpt', descChecks = new Map(), sites = new Map(), marks = new Map(), shop = false }) {
  if (!run) return runBar({ brand, run: null, promptCount, sample, engine }) + `<p class="empty">No finished run yet for this date.</p><p class="empty" data-admin>${promptCount ? 'Start one on the Runs page.' : 'Add the prompt list in Settings first.'}</p>`;
  const m = summarise(rows, brand, marks);
  const model = rows.find((r) => r.model)?.model;
  const at = trend.findIndex((r) => r.id === run.id);
  const prev = trend.slice(at + 1).find((r) => r.status === 'complete' && r.n);
  // A changed question list moves the lines by itself, so the trend says when that happened.
  const asked = (list) => list.filter((r) => r.status === 'done' && r.s_status);
  const listNote = engine !== 'google_aio' && prevRows && likeForLike(asked(rows), asked(prevRows), brand) ? ' The question list changed before this run, so part of the move from the last run is the new questions, not the answers.' : '';
  if (engine === 'google_aio') {
    const seen = m.done + m.none;
    const note = `<p class="aio-note">Google showed an AI Overview on <b>${m.done} of ${seen}</b> of your top UK searches${seen < m.total ? ` (${m.total - seen} still to check or failed)` : ''}.${m.done ? ` The numbers below are from those ${m.done}.` : ''}</p>`;
    if (!m.done) return [runBar({ brand, run, promptCount, progress, sample, engine }), note, answersList(m, { group, prompt, link, answerHref, named }), methodNote(run, m, model)].join('\n');
    // How many searches showed an Overview sits under the opening, in small type.
    return [runBar({ brand, run, promptCount, progress, sample, engine }), summaryBlock(m, prev, screen, brand, engine, sites, `<p class="ov-small">Google showed an AI Overview on ${m.done} of ${seen} of your top UK searches${seen < m.total ? ` (${m.total - seen} still to check or failed)` : ''}. The numbers here are from those ${m.done}.</p>`, { shop, link }), `<h2 class="detail-h">The detail</h2>`, headline(m), `<section class="sec full"><h2>Trend</h2><p class="sec-note">How often you were named in each run, all questions together and each group on its own line. Read the direction over several runs: one run can swing.${listNote}</p>${trendChart(trend, brand)}</section>`, insteadTable(m, link), citedTables(m), flagTable(m, answerHref), answersList(m, { group, prompt, link, answerHref, named }), methodNote(run, m, model)].join('\n');
  }
  return [
    runBar({ brand, run, promptCount, progress, sample, engine }),
    summaryBlock(m, prev, screen, brand, engine, sites, '', { shop, link, prevRows }),
    describedBlock({ rows, brand, checks: descChecks, who: engineName(engine), sample }),
    `<h2 class="detail-h">The detail</h2>`,
    headline(m),
    `<section class="sec full"><h2>Trend</h2><p class="sec-note">How often you were named in each run, all questions together and each group on its own line. Read the direction over several runs: one run can swing.${listNote}</p>${trendChart(trend, brand)}</section>`,
    groupTable(m, link),
    insteadTable(m, link),
    citedTables(m),
    searchedTable(m, engineName(engine)),
    flagTable(m, answerHref),
    answersList(m, { group, prompt, link, answerHref, named }),
    methodNote(run, m, model),
  ].join('\n');
}

// Time left, from how fast this run has gone so far. Google answers move when the page or the cron
// picks them up, so the estimate settles after the first few.
export function timeLeft(p, finished, at = Date.now()) {
  if (p.status === 'complete') return 'Finished';
  if (p.status === 'failed') return 'Failed';
  if (p.status === 'cancelled') return 'Stopped';
  if (!p.waiting) return p.scoring ? 'Scoring the answers' : 'Finishing';
  const mins = (at - Date.parse(p.started_at)) / 60000;
  if (finished < 3 || !(mins > 0.5)) return 'Working out how long is left';
  const left = p.waiting / (finished / mins);
  if (left < 1) return 'Under a minute left';
  if (left < 90) return `About ${Math.ceil(left)} minute${Math.ceil(left) === 1 ? '' : 's'} left`;
  return `About ${Math.round(left / 60)} hours left`;
}

export function progressOf(p, at = Date.now()) {
  if (!p) return null;
  const total = Number(p.total) || 0;
  const finished = (p.done || 0) + (p.failed || 0) + (p.cancelled || 0);
  const short = `${p.done || 0} of ${total} answered, so no page uses this run.`;
  const label = p.status === 'complete'
    ? `Finished: ${p.done} answered${p.failed ? `, ${p.failed} failed` : ''}.`
    : p.status === 'failed' ? `Failed: ${short}`
    : p.status === 'cancelled' ? `Stopped: ${short}`
    : p.waiting
      ? `${finished} of ${total} answers done${p.failed ? ` (${p.failed} failed)` : ''}. Leave it to run: it finishes on its own, about 6 to 8 answers a minute. You can close this page.`
      : `All answered. Scoring ${p.scoring} again…`;
  return {
    id: p.id, engine: p.engine || 'chatgpt', status: p.status, total, finished, waiting: p.waiting || 0, label,
    count: `${finished} of ${total}${p.failed ? `, ${p.failed} failed` : ''}`,
    left: timeLeft(p, finished, at),
    percent: total ? Math.round((finished / total) * 100) : 0,
  };
}

function runBar({ brand, run, promptCount, progress, sample = false, engine = 'chatgpt' }) {
  const g = progressOf(progress);
  const running = run && run.status === 'running';
  const buttons = running
    ? `<button type="button" class="ghost small" data-action="run-stop" data-token="${sample ? 'SAMPLE' : run.id}" data-label="Stop run" data-confirm="Stop this run?">Stop run</button>`
    : `<button type="button" class="ghost small primary" data-action="run-now" data-token="${sample ? 'SAMPLE' : esc(brand.slug)}" data-label="Run now" data-confirm="${esc(`Ask ${promptCount * (Number(brand.asks_per_week) || 3)} questions now?`)}" data-wait="Starting the run and asking the first questions…"${promptCount ? '' : ' disabled'}>Run now</button>
       ${engine !== 'chatgpt' ? `<button type="button" class="ghost small" data-action="run-now" data-token="${sample ? 'SAMPLE' : esc(brand.slug)}" data-value="${esc(engine)}" data-label="Run ${esc(engineName(engine))} only" data-confirm="${esc(engine === 'google_aio' ? 'Check your top 30 Google searches for an AI Overview now?' : `Ask ${promptCount * (Number(brand.asks_per_week) || 3)} questions in ${engineName(engine)} now?`)}" data-wait="Starting…">Run ${esc(engineName(engine))} only</button>` : ''}
       ${run ? `<button type="button" class="ghost small" data-action="rescore" data-token="${sample ? 'SAMPLE' : run.id}" data-label="Re-score this run" data-confirm="Score every answer again?" data-wait="Queuing the answers for scoring…">Re-score this run</button>` : ''}`;
  const status = running && g
    ? `<div class="grow" ${sample ? '' : 'id="progress" '}data-run="${run.id}"><p data-text>${esc(g.label)}</p><span class="meter"><span style="width:${g.percent}%"></span></span></div>`
    : `<div class="grow">${run ? `Showing the run of ${esc(fmtDateTime(run.started_at))}` : 'No runs yet'}<span>${run?.engine === 'google_aio' ? `${plural(run.total, 'top search', 'top searches')} from Search Console, each checked once` : `${promptCount} prompts, each asked ${plural(Number(brand.asks_per_week) || 3, 'time')}`}. ${esc(scheduleLine(brand))}.</span></div>`;
  return `<div class="run-bar">${status}${buttons}</div>`;
}


/* ---------- One answer in full ---------- */

// The answer as written, escaped, with the brand's names marked. Line breaks are kept, and the
// little Markdown ChatGPT uses is tidied after escaping: **bold** and headings become bold, and
// [label](link) shows its label (every cited link is listed under the answer).
export function answerText(text, brand) {
  const safe = esc(text)
    .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
    .replace(/^#{1,6} +(.+)$/gm, '<b>$1</b>')
    .replace(/\[([^\]\n]+)\]\((?:https?:)[^)\s]*\)/g, '$1');
  const re = namePattern([brand.name, ...(brand.match_names || [])].map(esc));
  return re ? safe.replace(re, (m) => `<mark>${m}</mark>`) : safe;
}

export function answerBody(a, brand, { back }) {
  const citations = typeof a.citations === 'string' ? parse(a.citations, []) : a.citations || [];
  const recommended = typeof a.recommended === 'string' ? parse(a.recommended, []) : a.recommended || [];
  const flags = typeof a.flags === 'string' ? parse(a.flags, []) : a.flags || [];
  const labels = new Map((brand.flags || []).map((f) => [f.key, f.label]));
  const ranQ = (typeof a.queries === 'string' ? parse(a.queries, []) : a.queries || []).filter((q) => typeof q === 'string');
  const facts = [
    ['Group', `${a.grp}. ${brand.groups?.[a.grp] || ''}`],
    ['Attempt', String(a.attempt)],
    ['Asked', a.asked_at ? fmtDateTime(a.asked_at) : '–'],
    ['Model', a.model || '–'],
    ['Web searches', String(a.searches || 0)],
    ['Tokens', `${num(a.input_tokens)} in, ${num(a.output_tokens)} out`],
  ];
  const scoreRows = a.s_status
    ? [
      ['Brand named', a.brand_named ? 'Yes' : 'No'],
      ['Position', a.brand_position ? `#${a.brand_position} of ${recommended.length}` : a.brand_named ? 'Named, not in the list of recommendations' : '–'],
      ['Named above it', (typeof a.above === 'string' ? parse(a.above, []) : a.above || []).join(', ') || '–'],
      ['Own site cited', a.domain_cited ? 'Yes' : 'No'],
      ['Scored', `${a.s_status === 'partial' ? 'By rule only' : 'By rule and model'}, scorer version ${a.s_version || '–'}`],
    ]
    : [['Scored', 'Not yet']];
  return `
  <h2 class="answer-q">${eyebrow2('Answer')}${esc(a.prompt_text)}</h2>
  <dl class="facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  ${a.status === 'failed' ? `<p class="status error">This answer failed.${a.error ? `<span data-owner> ${esc(a.error)}</span>` : ''}</p>` : a.status !== 'done' ? `<p class="status error">Status: ${esc(a.status)}</p>` : ''}
  ${a.s_status === 'partial' && a.s_error ? `<p class="sec-note" data-owner>Scored by rule only: ${esc(a.s_error)}</p>` : ''}
  <section class="sec"><h2>Scoring</h2><div>
    <table class="kv"><tbody>${scoreRows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
    ${flags.length ? `<h3 class="sub-h">Framing flags</h3><ul class="boxes">${flags.map((f) => `<li class="box"><div><h3>${esc(labels.get(f.key) || f.key)}</h3><p>“${esc(f.evidence)}”</p></div></li>`).join('')}</ul>` : ''}
    ${recommended.length ? `<h3 class="sub-h">Recommended, in order</h3><ol class="recs">${recommended.map((r) => `<li${r.is_brand ? ' class="brand"' : ''}>${esc(r.name)}</li>`).join('')}</ol>` : ''}
  </div></section>
  ${a.text ? `<section class="sec full"><h2>The answer in full</h2><div class="answer-text">${answerText(a.text, brand)}</div></section>` : ''}
  ${ranQ.length ? `<section class="sec full"><h2>Searches it ran</h2><ol class="links">${ranQ.map((q) => `<li>${esc(q)}</li>`).join('')}</ol></section>` : ''}
  <section class="sec full"><h2>Cited links</h2>${citations.length ? `<ol class="links">${citations.map((c) => `<li>${safeLink(c.url, c.title || c.url)}<span class="url">${esc(shortUrl(c.url))}</span></li>`).join('')}</ol>` : '<p class="muted">No links cited.</p>'}</section>
  <p><a class="ghost" href="${esc(back)}">Back to the run</a></p>`;
}

// The phone frame's styles, shared with the report sheet (reports.js).
export const PHONE_CSS = `
/* The handset: a metal band, a black bezel and the side buttons (action button and volume on the
   left, power and camera control on the right), in proportion to its width. The screen inside is
   sized in units of its own width (1cqw = 1/100 of the screen), so it scales as one piece.
   The phone, in units of its own width (1cqw = 1/100 of the screen), so it scales as one piece.
   iPhone 390 by 844: status bar 47, page 714, Safari bar 83. */
.iphone { position: relative; padding: 3.2%; border-radius: 15.5% / 7.2%; background: linear-gradient(135deg, #8d8f93 0%, #4b4d51 18%, #2e3034 50%, #55575b 82%, #9a9ca0 100%); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.25), inset 0 0 0 2px rgba(0, 0, 0, 0.6), 0 24px 48px rgba(0, 0, 0, 0.55); }
.iphone::before { content: ""; position: absolute; inset: 1.4%; border-radius: 14.5% / 6.7%; background: #050505; }
.iphone .hw { position: absolute; width: 1.6%; border-radius: 1px; background: linear-gradient(90deg, #3a3c40, #8a8c90 50%, #3a3c40); }
.iphone .act { left: -1.3%; top: 15%; height: 3.6%; }
.iphone .vup { left: -1.3%; top: 22.5%; height: 7%; }
.iphone .vdn { left: -1.3%; top: 31%; height: 7%; }
.iphone .pwr { right: -1.3%; top: 24%; height: 11%; }
.iphone .cam { right: -1%; top: 58%; height: 6.5%; width: 1.2%; }
.phone-screen { position: relative; container-type: inline-size; display: flex; flex-direction: column; overflow: hidden; aspect-ratio: 390 / 844; border-radius: 13.2% / 6.1%; background: #ffffff; }
.ios-status { position: relative; flex: none; height: 12.05cqw; display: flex; align-items: center; justify-content: space-between; padding: 1.5cqw 7.5cqw 0 9cqw; font: 600 4.3cqw/1 -apple-system, "SF Pro Text", system-ui, sans-serif; }
.ios-status.on-light { color: #000000; }
.ios-status.on-dark { color: #ffffff; }
.ios-status .island { position: absolute; left: 50%; top: 2.8cqw; width: 31cqw; height: 9.2cqw; margin-left: -15.5cqw; border-radius: 6cqw; background: #000000; }
.ios-status .icons { display: flex; align-items: center; gap: 1.4cqw; }
.ios-status svg { display: block; height: 3.1cqw; width: auto; fill: currentColor; }
.ios-status svg:last-child { height: 3.4cqw; }
.ios-page { flex: 1 1 auto; min-height: 0; overflow: hidden; background: #f4f4f4; }
.ios-page img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top; }
.ios-safari { position: relative; flex: none; height: 21.3cqw; display: flex; align-items: flex-start; gap: 2cqw; padding: 2.6cqw 3.6cqw 0; background: rgba(246, 246, 246, 0.96); border-top: 0.3cqw solid rgba(0, 0, 0, 0.08); color: #000000; }
.ios-safari .round { flex: none; display: grid; place-items: center; width: 11.3cqw; height: 11.3cqw; border-radius: 50%; background: #ffffff; box-shadow: 0 0.4cqw 1.5cqw rgba(0, 0, 0, 0.12); }
.ios-safari .round svg { width: 3.6cqw; height: 3.6cqw; fill: currentColor; }
.ios-safari .addr { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; justify-content: center; gap: 1.6cqw; height: 11.3cqw; padding: 0 3cqw; border-radius: 6cqw; background: #ffffff; box-shadow: 0 0.4cqw 1.5cqw rgba(0, 0, 0, 0.12); font: 500 3.9cqw/1 -apple-system, "SF Pro Text", system-ui, sans-serif; }
.ios-safari .addr b { overflow: hidden; font-weight: 500; white-space: nowrap; text-overflow: ellipsis; }
.ios-safari .addr svg { flex: none; width: 2.6cqw; height: 3.4cqw; fill: currentColor; }
.ios-safari .addr svg:last-child { width: 3.2cqw; height: 3.2cqw; fill: none; }
.ios-safari .home { position: absolute; left: 50%; bottom: 2.2cqw; width: 34cqw; height: 1.3cqw; margin-left: -17cqw; border-radius: 1cqw; background: #000000; }
`;

export const DASH_STYLES = `
/* Question by question: three bands, closest to won first. */
.ai-qs .qs-band { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 16px 24px; margin-top: 40px; padding-top: 24px; border-top: 1px solid var(--line); }
.ai-qs .qs-head h3 { margin: 0; font: 500 26px/1.1 var(--display); text-transform: uppercase; }
.ai-qs .qs-head p { margin: 8px 0 0; font: 500 13px/1.4 var(--display); color: var(--muted); }
.ai-qs ul { list-style: none; margin: 0; padding: 0; }
.ai-qs li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 24px; padding: 14px 0; border-top: 1px solid var(--line); }
.ai-qs li:first-child { padding-top: 0; border-top: 0; }
.ai-qs li a, .ai-qs li > span:first-child { font: 400 18px/1.35 var(--serif); color: inherit; text-underline-offset: 3px; }
.ai-qs .qs-c { font: 500 15px/1.5 var(--display); white-space: nowrap; }
.ai-qs .qs-w, .ai-qs .qs-more { grid-column: 1 / -1; font: 500 13px/1.3 var(--display); color: var(--muted); }
@media (max-width: 760px) { .ai-qs .qs-band { grid-template-columns: minmax(0, 1fr); } }
/* The Edit page: a site's address stays as typed. */
.sources-form th[scope=row] { text-transform: none; letter-spacing: 0; }
.sources-form select { width: 100%; }

.summary { padding: 40px; background: var(--desk); color: var(--on-desk); }
.summary h2 { margin-bottom: 16px; font-size: 16px; line-height: 1; text-transform: uppercase; }
.summary.with-phone { display: grid; grid-template-columns: 240px minmax(0, 1fr); grid-template-areas: "phone score" "phone nums" "phone next" "phone wins" "phone note"; column-gap: 48px; align-items: start; }
.summary.with-phone .phone { grid-area: phone; }
.summary.with-phone .sum-nums { grid-area: nums; }
.summary.with-phone .sum-next { grid-area: next; }
.summary.with-phone .sum-wins { grid-area: wins; }
.summary.with-phone .sum-note { grid-area: note; }
.phone { margin: 0; position: sticky; top: 24px; }
${PHONE_CSS}.phone figcaption { margin-top: 12px; font: 500 12px/1.4 var(--display); letter-spacing: 0.02em; color: var(--d-mute, #9a9a9a); text-align: center; overflow-wrap: anywhere; }
.phone figcaption button { display: block; margin: 8px auto 0; padding: 6px 10px; border: 1px solid var(--d-line, #393939); background: none; color: var(--d-soft, #cfcfcf); font: 500 11px/1 var(--display); cursor: pointer; }
.phone figcaption button:hover { border-color: var(--d-soft, #cfcfcf); }
.sum-nums { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 32px; padding-bottom: 40px; border-bottom: 1px solid var(--d-line, #393939); }
.sum-nums .big { font: 500 88px/0.95 var(--display); letter-spacing: -0.01em; }
.sum-nums .big.blue { color: var(--blue); }
.sum-nums .lbl { margin-top: 12px; font: 500 15px/1.3 var(--display); color: var(--d-soft, #cfcfcf); }
.sum-nums .verdict { margin-top: 12px; padding-left: 12px; border-left: 3px solid var(--d-mid, #6b6b6b); font: 500 13px/1.35 var(--display); color: var(--on-desk); }
.sum-nums .verdict.ahead { border-color: var(--blue); }
.sum-nums .verdict.close { border-color: var(--d-bar, #8a8a8a); }
.sum-nums .verdict.behind { border-color: var(--d-line, #ffffff); }
.sum-nums .chg-line { margin-top: 12px; }
.sum-next { padding-top: 32px; }
.steps { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--d-line, #393939); }
.steps li { display: grid; grid-template-columns: 72px minmax(0, 1fr); column-gap: 16px; padding: 28px 0; border-bottom: 1px solid var(--d-line, #393939); }
.steps .n { font: 500 38px/1 var(--display); color: var(--blue); }
.steps h3 { margin-bottom: 16px; font-size: 22px; line-height: 1.25; color: var(--on-desk); }
.step-rows { margin: 0; }
.step-rows > div { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 16px; padding: 12px 0; border-top: 1px solid var(--d-track, #2a2a2a); }
.step-rows dt { padding-top: 3px; font: 500 12px/1.2 var(--display); letter-spacing: 0.02em; text-transform: uppercase; color: var(--d-mute, #9a9a9a); }
.step-rows dd { margin: 0; color: var(--d-soft, #cfcfcf); }
.step-rows .measure dd { font: 500 15px/1.4 var(--display); color: var(--on-desk); }
.steps.wins li { align-items: baseline; padding: 16px 0; }
.steps.wins .n { font-size: 26px; }
.steps .win { font: 500 16px/1.4 var(--display); color: var(--on-desk); }
.sum-score { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: "list how"; align-items: end; gap: 16px 40px; padding-bottom: 40px; margin-bottom: 40px; border-bottom: 1px solid var(--d-line, #393939); }
.summary.with-phone .sum-score { grid-area: score; }
.score-main { grid-area: main; }
.score-side { grid-area: list; align-self: end; }
.score-side .score-list { margin-top: 16px; }
.sum-lead { margin-top: 16px; font: 500 30px/1.3 var(--display); letter-spacing: -0.01em; color: var(--on-desk); }
.sum-prev { margin-top: 16px; font: 500 14px/1.4 var(--display); color: var(--d-soft, #cfcfcf); }
.sum-nums .cnt { margin-top: 6px; font: 500 13px/1.3 var(--display); color: var(--d-mute, #9a9a9a); }
.sum-nums.one { grid-template-columns: minmax(0, 1fr); }
.eyebrow-d { font: 500 14px/1 var(--display); letter-spacing: 0.02em; text-transform: uppercase; color: var(--d-mute, #9a9a9a); }
.score { margin-top: 12px; font: 500 120px/0.9 var(--display); letter-spacing: -0.02em; }
.score .blue { color: var(--blue); }
.score small { margin-left: 6px; font-size: 32px; color: var(--d-mute, #9a9a9a); letter-spacing: 0; }
.sum-score .verdict { margin-top: 16px; padding-left: 12px; border-left: 3px solid var(--d-mid, #6b6b6b); font: 500 14px/1.35 var(--display); }
.sum-score .verdict.ahead { border-color: var(--blue); }
.sum-score .verdict.close { border-color: var(--d-bar, #8a8a8a); }
.sum-score .verdict.behind { border-color: var(--d-line, #ffffff); }
.score-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.score-list li { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr) 64px; align-items: center; gap: 12px; font: 500 14px/1.2 var(--display); color: var(--d-soft, #cfcfcf); }
.score-list .who { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.score-list .sbar { display: block; height: 8px; background: var(--d-track, #2a2a2a); }
.score-list .sbar > span { display: block; height: 100%; background: var(--d-bar, #8a8a8a); }
.score-list .pts { text-align: right; }
.score-list li.me { color: var(--on-desk); }
.score-list li.me .sbar > span { background: var(--blue); }
.score-how { grid-area: how; font: 500 12px/1.45 var(--display); letter-spacing: 0.02em; color: var(--d-mute, #9a9a9a); }
.summary a { color: var(--on-desk); }
.sum-wins { padding-top: 32px; }
.sum-wins ul { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; color: var(--d-soft, #cfcfcf); }
.summary .muted { color: var(--d-mute, #9a9a9a); }
.sum-note { margin-top: 24px; font: 500 12px/1.4 var(--display); letter-spacing: 0.02em; color: var(--d-mute, #9a9a9a); }
.detail-h { padding-top: 16px; font-size: 22px; line-height: 1.3; text-transform: uppercase; }
/* Laptop widths with the phone beside: the two lists stack so neither gets squeezed. */
@media (max-width: 1240px) {
  .sum-score { grid-template-columns: 1fr; grid-template-areas: "list" "how"; }
  .summary.with-phone .sum-nums .big { font-size: 72px; }
}
@media (max-width: 900px) {
  .summary { margin-inline: -16px; padding: 24px 16px; }
  /* On a phone the finding comes first, then the picture of the site. */
  .summary.with-phone { display: flex; flex-direction: column; }
  .summary.with-phone > * { order: 3; }
  .summary.with-phone > .sum-score { order: 1; }
  .summary.with-phone > .phone { order: 2; }
  .phone { position: static; width: 180px; margin: 0 auto 24px; }
  .sum-lead { font-size: 22px; }
  .sum-nums { grid-template-columns: 1fr 1fr; gap: 24px 16px; padding-bottom: 24px; }
  .sum-nums .big { font-size: 52px; }
  .sum-nums .lbl { font-size: 13px; }
  .steps li { grid-template-columns: 40px minmax(0, 1fr); column-gap: 12px; }
  .steps .n { font-size: 28px; }
  .steps.wins .n { font-size: 22px; }
  .step-rows > div { grid-template-columns: 1fr; gap: 4px; }
  .sum-score { grid-template-columns: 1fr; grid-template-areas: "list" "how"; padding-bottom: 24px; margin-bottom: 24px; }
  .sum-next, .sum-wins { padding-top: 24px; }
}
.meter { display: block; width: 100%; height: 6px; background: var(--line); }
.meter > span { display: block; height: 100%; background: var(--blue); }
td.w-meter, th.w-meter { width: 22%; }
td.w-meter .meter { margin-top: 6px; }
.gap-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.gap-row > div { padding: 24px; background: var(--box); display: flex; flex-direction: column; gap: 8px; }
.gap-row .k { font: 500 14px/1.3 var(--display); color: var(--muted); }
.gap-row .v { font: 500 38px/1 var(--display); }
.gap-row .v.blue { color: var(--blue); }
.gap-row .small { font: 500 13px/1.4 var(--display); color: var(--muted); }
.url { display: block; margin-top: 2px; font-size: 12px; color: var(--muted); overflow-wrap: anywhere; }
table.cited a, .links a { color: var(--ink); }
.pill.own { border-color: var(--blue); color: var(--blue); }
td.quote { font: 400 13px/1.5 var(--serif); }
td.quote a { font: 500 12px/1 var(--display); }
.chart { margin: 0; }
.chart svg { display: block; width: 100%; height: auto; font: 500 12px var(--display); fill: var(--muted); }
.chart .g { stroke: var(--line); stroke-width: 1; }
.chart path { fill: none; stroke-width: 2; }
.chart circle { stroke: none; }
.chart .s-all { stroke: var(--blue); fill: var(--blue); }
.chart path.s-all { fill: none; }
.chart .s-a { stroke: var(--ink); fill: var(--ink); }
.chart path.s-a { fill: none; }
.chart .s-b { stroke: var(--d-bar, #8a8a8a); fill: var(--d-bar, #8a8a8a); }
.chart path.s-b { fill: none; stroke-dasharray: 5 4; }
.chart .launch { stroke: var(--muted); stroke-width: 1; stroke-dasharray: 3 3; }
.chart .launch-t { fill: var(--muted); }
.legend { display: flex; gap: 24px; margin-top: 8px; font: 500 13px/1 var(--display); }
.legend span::before { content: ""; display: inline-block; width: 18px; height: 2px; margin: 0 8px 4px 0; vertical-align: middle; background: currentColor; }
.legend .s-all { color: var(--blue); }
.legend .s-a { color: var(--ink); }
.legend .s-b { color: var(--d-bar, #8a8a8a); }
table.runs tr.here td { background: var(--box); }
.filters { margin-bottom: 16px; }
table.answers td.g-key { width: 24px; color: var(--muted); }
td.atts { white-space: nowrap; }
.ans, td.atts .pill { display: inline-block; margin: 0 6px 4px 0; padding: 4px 8px; border: 1px solid var(--line); font: 500 12px/1 var(--display); text-decoration: none; color: var(--muted); }
.ans.yes { border-color: var(--blue); color: var(--blue); }
.ans.them { border-color: var(--ink); color: var(--ink); }
.ans b { font-weight: 500; color: var(--ink); }
.excerpts { list-style: none; margin: 24px 0 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.excerpts li { padding: 12px; background: var(--box); }
.excerpts a { font: 500 14px/1.3 var(--display); }
.excerpts p { margin-top: 4px; }
.answer-q { font-size: 28px; line-height: 1.15; text-transform: uppercase; }
.answer-text b { font-family: var(--display); font-weight: 500; }
.answer-text { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 15px; }
mark { background: #fce233; color: inherit; padding: 0 2px; }
.recs { margin: 0; padding-left: 24px; font: 500 14px/1.6 var(--display); }
.recs li.brand { color: var(--blue); }
.links { margin: 0; padding-left: 24px; display: flex; flex-direction: column; gap: 8px; font: 500 14px/1.3 var(--display); }
.method .cols p + p { margin-top: 1em; }
@media (max-width: 900px) {
  .gap-row { grid-template-columns: 1fr; }
  .gap-row > div { padding: 16px; }
  .gap-row .v { font-size: 28px; }
  td.w-meter, th.w-meter { display: none; }
  td.atts { white-space: normal; }
}
`;
