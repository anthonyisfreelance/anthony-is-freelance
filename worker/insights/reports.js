// Reports (phase 2): any finished run, or two runs side by side, as an A4 sheet at a private link,
// with the same sheet as a PDF.
//
//   Kinds:   snapshot   one run
//            compare    a before run and an after run
//   Status:  draft -> approved -> sent. Withdraw turns the link off at once (withdrawn_at), Restore
//            turns it back on. Only approved and sent reports open for anyone without the admin
//            login; drafts open only for Anthony.
//
// A report keeps its own copy of the numbers (`data`), taken when it is made, so it never changes
// under the client's feet if runs are re-scored later. A draft can take a fresh copy (Refresh).
//
// The recommendations section is Anthony's alone: empty unless he writes in it, never generated.
// Everything from AI answers (names, excerpts, titles, links) is escaped.

import { esc, fmtDate, masthead, eyebrow, legalFooter, shell, topBar, downloadLink, backLink } from '../docs/shared.js';
import { db, parse, now } from './db.js';
import { summarise, leaderboard, LIMITS, safeLink, phoneFrame, PHONE_CSS } from './dashboard.js';
import { namePattern, domainOf } from './text.js';
import { ga4ReportPage, trafficSection } from './ga4view.js';
import { tag, bigArrow, words, TONE_CSS } from './tone.js';

export const REPORT_KINDS = { snapshot: 'AI visibility snapshot', compare: 'AI visibility before and after', ga4: 'GA4 and search audit' };

const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const posText = (p) => (p == null ? '–' : (Math.round(p * 10) / 10).toFixed(1));

/* ---------- The numbers, frozen ---------- */

// Every answer in a run with its score, text included (for the excerpts).
export async function runRows(env, runId) {
  const { results } = await db(env)
    .prepare(`SELECT a.id, a.prompt_id, a.prompt_text, a.grp, a.attempt, a.status, a.model, a.text, a.citations, a.searches, a.input_tokens, a.output_tokens,
      s.status AS s_status, s.brand_named, s.brand_position, s.domain_cited, s.recommended, s.above, s.flags
      FROM answers a LEFT JOIN scores s ON s.answer_id = a.id WHERE a.run_id = ? ORDER BY a.id`)
    .bind(runId)
    .all();
  return results;
}

// The numbers a report shows for one run, worked out once and kept with the report.
export function freezeRun(run, rows, brand) {
  const m = summarise(rows, brand);
  const names = [brand.name, ...(brand.match_names || [])];
  const branded = (text) => Boolean(namePattern(names)?.test(text));
  const done = (list) => list.filter((r) => r.status === 'done' && r.s_status);
  const open = done(rows).filter((r) => !branded(r.prompt_text));
  const parsed = m.prompts.flatMap((p) => p.answers).filter((r) => r.status === 'done' && r.s_status && !branded(r.prompt_text));
  const all = leaderboard(parsed, brand);
  const inGroup = (g) => leaderboard(parsed.filter((r) => r.grp === g), brand);
  const gA = inGroup('A');
  const gB = inGroup('B');
  const rate = (b) => (b.n ? pct(b.me?.answers || 0, b.n) : null);
  const top = all.ranked.slice(0, 5);
  if (all.me && !top.includes(all.me)) top.push(all.me);
  const questions = new Set(open.map((r) => r.prompt_id)).size;
  return {
    run: { id: run.id, started_at: run.started_at, completed_at: run.completed_at, attempts: run.attempts, total: m.total, model: rows.find((r) => r.model)?.model || null },
    done: m.done,
    failed: m.failed,
    scored: m.scored,
    questions,
    questionsAll: m.prompts.length,
    openAnswers: all.n,
    score: { score: all.me?.score || 0, rank: all.scoreRank, of: all.ranked.length, top: top.map((e) => ({ name: e.isBrand ? brand.name : e.name, score: e.score, me: e.isBrand })) },
    // Who is named most, by answers, with the others level with the brand: what the report leads with.
    named: { n: all.n, top: [...all.list.slice(0, 5), ...(all.me && !all.list.slice(0, 5).includes(all.me) ? [all.me] : [])].map((e) => ({ name: e.isBrand ? brand.name : e.name, answers: e.answers, me: e.isBrand })), tied: (all.tied || []).map((e) => e.name) },
    rates: { all: rate(all), A: rate(gA), B: rate(gB) },
    ranks: { all: all.rank, A: gA.rank, B: gB.rank, ofAll: all.list.length, ofA: gA.list.length, ofB: gB.list.length },
    leaders: Object.fromEntries([['all', all], ['A', gA], ['B', gB]].map(([k, g]) => [k, g.leader ? { name: g.leader.name, pct: pct(g.leader.answers, g.n) } : null])),
    share: all.mentions ? Math.round(((all.me?.answers || 0) / all.mentions) * 100) : 0,
    position: m.position,
    ownCited: pct(m.ownCited, m.scored),
    groups: m.groups.map((g) => ({ key: g.key, label: g.label, answers: g.answers, named: g.named, position: g.position, ownCited: g.ownCited })),
    instead: all.list.filter((e) => !e.isBrand).slice(0, 10).map((e) => ({ name: e.name, pct: pct(e.answers, all.n) })),
    domains: m.topDomains.slice(0, 8).map((d) => ({ domain: d.domain, own: d.own, pct: pct(d.answers, m.scored) })),
    pages: m.topPages.filter((p) => !p.own).slice(0, 5).map((p) => ({ url: p.url, title: p.title, answers: p.answers })),
    excerpts: excerpts(parsed, brand),
  };
}

// A few short excerpts: up to two where the brand is named, and one general question where it isn't.
function excerpts(rows, brand) {
  const re = namePattern([brand.name, ...(brand.match_names || [])]);
  const plain = (t) => String(t || '').replace(/\*\*|__|`/g, '').replace(/^#+\s*/gm, '').replace(/^\s*\|.*\|\s*$/gm, ' ').replace(/^[-*]\s+/gm, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
  // About 300 characters around the brand's first mention, starting and ending on whole sentences.
  const cut = (text, at) => {
    let from = 0;
    if (at > 160) {
      const stop = text.lastIndexOf('. ', at - 1);
      from = stop > 0 ? stop + 2 : text.indexOf(' ', Math.max(0, at - 120)) + 1;
    }
    let out = text.slice(from, from + 300);
    if (from + 300 < text.length) {
      const end = out.lastIndexOf('. ');
      out = end > 140 ? out.slice(0, end + 1) : `${out.replace(/\s+\S*$/, '')} …`;
    }
    out = out.replace(/\s\d+\.$/, ''); // a numbered list's next number, left hanging
    return (from > 0 ? '… ' : '') + out.trim();
  };
  const out = [];
  for (const g of ['A', 'B', 'C', 'D', 'E']) {
    const r = rows.find((x) => x.grp === g && x.brand_named && x.text && !out.some((o) => o.prompt === x.prompt_text));
    if (!r) continue;
    const t = plain(r.text);
    const m = re ? new RegExp(re.source, 'iu').exec(t) : null;
    out.push({ prompt: r.prompt_text, named: true, text: cut(t, m ? m.index : 0) });
    if (out.length === 2) break;
  }
  const miss = rows.find((x) => x.grp === 'A' && !x.brand_named && x.text);
  if (miss) out.push({ prompt: miss.prompt_text, named: false, text: cut(plain(miss.text), 0) });
  return out;
}

/* ---------- Storing reports ---------- */

export async function listReports(env, brandId) {
  const { results } = await db(env)
    .prepare(`SELECT id, token, kind, title, status, withdrawn_at, recipient_name, recipient_email, run_id, before_run_id, created_at, approved_at, sent_at FROM reports WHERE brand_id = ? ORDER BY created_at DESC`)
    .bind(brandId)
    .all();
  return results;
}

export async function getReport(env, where, value) {
  const row = await db(env).prepare(`SELECT * FROM reports WHERE ${where === 'token' ? 'token' : 'id'} = ?`).bind(value).first();
  return row ? { ...row, data: parse(row.data, {}) } : null;
}

export function defaultTitle(kind, brand, after, before) {
  // For a GA4 report, `after` is the audit's data.
  if (kind === 'ga4') return `${brand.name}: GA4 and search, ${fmtDate(after.period.start, 'long')} to ${fmtDate(after.period.end, 'long')}`;
  if (kind === 'compare' && before) return `${brand.name}: AI visibility, ${fmtDate(before.started_at, 'long')} to ${fmtDate(after.started_at, 'long')}`;
  return `${brand.name}: AI visibility, ${fmtDate(after.started_at, 'long')}`;
}

/* ---------- The sheet ---------- */

const delta = (now, before, unit = ' pts') => {
  if (before == null || now == null) return '';
  const d = now - before;
  return tag({ text: `${d > 0 ? '+' : ''}${d}${unit}`, dir: Math.sign(d), cls: d > 0 ? 'good' : d < 0 ? 'bad' : '' }, { sm: true });
};

// The top of the report, like the summary on the AI visibility tab: the homepage on a phone, the
// visibility score with the top five, then the four headline numbers, each with where the brand
// stands among the businesses named in the same answers.
function standing(rate, rank, of, leader) {
  if (rate == null) return { cls: '', text: 'No answers' };
  if (!rank) return { cls: 'behind', text: leader ? `Not named. ${leader.name} leads with ${leader.pct}%` : 'Not named' };
  if (rank === 1) return { cls: 'ahead', text: `Most named of ${of}` };
  return { cls: rank <= 3 ? 'close' : 'behind', text: `#${rank} of ${of}. ${leader?.name || ''} leads with ${leader?.pct ?? 0}%` };
}

function panel(a, b, screen) {
  const since = b ? ` since ${fmtDate(b.run.started_at)}` : '';
  const move = (now, before, unit = ' pts') => {
    if (!b || before == null || now == null) return null;
    const d = now - before;
    return { text: `${d === 0 ? 'No change' : `${d > 0 ? '+' : ''}${d}${unit}`}${since}`, dir: Math.sign(d), cls: d > 0 ? 'good' : d < 0 ? 'bad' : '' };
  };
  const chg = (now, before, unit) => {
    const c = move(now, before, unit);
    return c ? `<p class="chg-line">${words(c)}</p>` : '';
  };
  // Leads with how many answers name the business, and its place by that. Reports saved before
  // this have no counts frozen, so they show the percentage and the place without the list.
  const of = a.ranks.ofAll;
  const tied = a.named?.tied || [];
  const place = a.ranks.all ? (a.ranks.all === 1 ? (tied.length ? `Joint most named of ${of} businesses, level with ${tied.slice(0, 2).join(' and ')}${tied.length > 2 ? ` and ${tied.length - 2} more` : ''}` : `Most named of ${of} businesses`) : `#${a.ranks.all} of ${of} businesses named${a.leaders.all ? `. ${a.leaders.all.name} leads with ${a.leaders.all.pct}%` : ''}`) : 'Not named in these answers';
  const placeCls = a.ranks.all === 1 ? 'ahead' : a.ranks.all && a.ranks.all <= 3 ? 'close' : 'behind';
  const num = (value, label, st, before) => `<div><p class="big">${value == null ? '–' : `${value}%`}${bigArrow(move(value, before))}</p><p class="lbl">${esc(label)}</p>${st ? `<p class="verdict ${st.cls}">${esc(st.text)}</p>` : ''}${chg(value, before)}</div>`;
  const list = a.named?.n ? `<ol class="rp-top">${a.named.top.map((e) => `<li${e.me ? ' class="me"' : ''}><span class="who">${esc(e.name)}</span><span class="sbar"><span style="width:${pct(e.answers, a.named.n)}%"></span></span><span class="pts">${e.answers} of ${a.named.n}</span></li>`).join('')}</ol>` : '';
  return `<section class="rp${screen ? ' with-phone' : ''}" aria-label="Summary">
    ${screen ? `<figure class="rp-phone">${phoneFrame(screen)}<figcaption>${esc(domainOf(screen.url))}${screen.taken_at ? ` · ${esc(fmtDate(screen.taken_at))}` : ''}</figcaption></figure>` : ''}
    <div class="rp-score">
      <p class="eyebrow-d">Named in answers${a.named?.n ? `, ${a.named.top.find((e) => e.me)?.answers ?? 0} of ${a.named.n}` : ''}</p>
      <p class="score"><span class="blue">${a.rates.all == null ? '–' : a.rates.all}</span><small>%</small>${bigArrow(move(a.rates.all, b?.rates.all))}</p>
      ${chg(a.rates.all, b?.rates.all)}
      <p class="verdict ${placeCls}">${esc(place)}</p>
      ${list}
    </div>
    <div class="rp-nums">
      ${num(a.rates.A, 'when buyers just ask for the best', standing(a.rates.A, a.ranks.A, a.ranks.ofA, a.leaders.A), b?.rates.A)}
      ${num(a.rates.B, 'when they ask for freelance or independent', standing(a.rates.B, a.ranks.B, a.ranks.ofB, a.leaders.B), b?.rates.B)}
      ${num(a.share, 'of all the business mentions in those answers are you', null, b?.share)}
    </div>
  </section>`;
}

function groupTable(a, b) {
  const was = new Map((b?.groups || []).map((g) => [g.key, g]));
  const rows = a.groups
    .map((g) => {
      const w = was.get(g.key);
      const now = pct(g.named, g.answers);
      return `<tr><td>${esc(g.key)}. ${esc(g.label)}</td><td class="r">${g.answers}</td><td class="r">${g.answers ? `${now}%` : '–'}${b && w?.answers ? ` ${delta(now, pct(w.named, w.answers))}` : ''}</td><td class="r">${posText(g.position)}</td><td class="r">${g.answers ? `${pct(g.ownCited, g.answers)}%` : '–'}</td></tr>`;
    })
    .join('');
  return `<section class="sec full"><h2>By group of questions</h2>
    <table class="rtable"><thead><tr><th>Group</th><th class="r">Answers</th><th class="r">Named</th><th class="r">Avg position</th><th class="r">Own site cited</th></tr></thead><tbody>${rows}</tbody></table></section>`;
}

function insteadTable(a, b) {
  const was = new Map((b?.instead || []).map((e) => [e.name.toLowerCase(), e.pct]));
  const rows = a.instead.map((e, i) => `<tr><td><span class="n">${i + 1}</span>${esc(e.name)}</td><td class="r">${e.pct}%${b && was.has(e.name.toLowerCase()) ? ` ${delta(e.pct, was.get(e.name.toLowerCase()))}` : ''}</td></tr>`).join('');
  return `<section class="sec full"><h2>Who is named instead</h2>
    <p class="sec-note">The other businesses recommended in the same answers, by share of answers naming them.</p>
    <table class="rtable"><thead><tr><th>Business</th><th class="r">Named in</th></tr></thead><tbody>${rows || '<tr><td colspan="2">Nobody else was named.</td></tr>'}</tbody></table></section>`;
}

function sourcesTable(a) {
  const sites = a.domains.map((d) => `<tr><td>${esc(d.domain)}${d.own ? ' <span class="own">Own site</span>' : ''}</td><td class="r">${d.pct}%</td></tr>`).join('');
  const pages = a.pages.map((p) => `<li>${safeLink(p.url, p.title || p.url)}<span class="url">${esc(domainOf(p.url))}</span></li>`).join('');
  return `<section class="sec full"><h2>Most cited sources</h2>
    <p class="sec-note">The sites ChatGPT links to as its sources, by share of answers citing them. Third-party lists here are the ones that shape its answers.</p>
    <table class="rtable"><thead><tr><th>Site</th><th class="r">Cited in</th></tr></thead><tbody>${sites || '<tr><td colspan="2">No sources cited.</td></tr>'}</tbody></table>
    ${pages ? `<h3 class="sub-h">Most cited third-party pages</h3><ol class="rlinks">${pages}</ol>` : ''}</section>`;
}

function excerptBlock(a) {
  if (!a.excerpts?.length) return '';
  return `<section class="sec full"><h2>What ChatGPT said</h2>
    <ul class="quotes">${a.excerpts.map((e) => `<li><p class="q">“${esc(e.prompt)}”</p><blockquote>${esc(e.text)}</blockquote><p class="tag">${e.named ? 'Named' : 'Not named'}</p></li>`).join('')}</ul></section>`;
}

function recommendations(text) {
  const t = String(text || '').trim();
  if (!t) return '';
  return `<section class="sec full recs-sec"><h2>Recommendations</h2><div class="prose">${t.split(/\n\s*\n/).map((para) => `<p>${esc(para.trim()).replace(/\n/g, '<br>')}</p>`).join('')}</div></section>`;
}

function method(a, b) {
  const runs = b
    ? `Two runs: ${fmtDate(b.run.started_at, 'long')} (${plural(b.done, 'answer')}) and ${fmtDate(a.run.started_at, 'long')} (${plural(a.done, 'answer')}).`
    : `One run on ${fmtDate(a.run.started_at, 'long')}: ${plural(a.done, 'answer')}${a.failed ? `, ${a.failed} failed` : ''}.`;
  return `<section class="fine rmethod"><h2>Method</h2>
    <p>${runs} Engine: ChatGPT, through the OpenAI API with web search on and the location set to the United Kingdom${a.run.model ? ` (model ${esc(a.run.model)})` : ''}. Each question asked ${plural(a.run.attempts || 3, 'time')}. The headline numbers count only the questions that don't name the business, since those always name it back.</p>
    <p>Businesses are ranked by how many answers name them, each counted once per answer. Two on the same count are level. Where a business sits inside an answer changes a lot from one answer to the next, so it isn't used to rank.</p>
    <p>${LIMITS.map(esc).join(' ')}</p>
  </section>`;
}

export function compareLine(a, b, brand) {
  const days = Math.round((Date.parse(a.run.started_at) - Date.parse(b.run.started_at)) / 864e5);
  const launch = brand.launch_date && brand.launch_date > b.run.started_at.slice(0, 10) && brand.launch_date <= a.run.started_at.slice(0, 10)
    ? `, before and after the launch on ${fmtDate(brand.launch_date, 'long')}` : '';
  return `Comparing ChatGPT's answers on ${fmtDate(b.run.started_at, 'long')} with ${fmtDate(a.run.started_at, 'long')}, ${plural(days, 'day')} apart${launch}.`;
}

export function reportPage({ base, report, brand, pdf = false, admin = false }) {
  if (report.kind === 'ga4') return ga4ReportPage({ base, report, brand, pdf, admin, recommendations: recommendations(report.recommendations), css: REPORT_CSS });
  const a = report.data.after || report.data;
  const b = report.kind === 'compare' ? report.data.before : null;
  const intro = b
    ? compareLine(a, b, brand)
    : `ChatGPT was asked ${plural(a.questionsAll || a.questions, 'question')} a UK buyer might ask, ${plural(a.run.attempts || 3, 'time')} each, on ${fmtDate(a.run.started_at, 'long')}. This is how it answered.`;
  const bar = pdf ? '' : topBar(`${admin ? backLink(`/admin/brands/${brand.slug}/reports/${report.id}/`, isShared(report) ? 'Back to the report' : 'Private: back to the report') : '<span></span>'}${downloadLink(`/report/${report.token}/report.pdf`)}`);
  const body = `
  ${masthead(REPORT_KINDS[report.kind] || 'AI visibility', fmtDate(a.run.started_at, 'long'))}
  <div class="rhead"><h1>${eyebrow(brand.name)}${esc(b ? 'AI visibility: before and after' : 'AI visibility')}</h1>
  <p class="standfirst">${esc(intro)}</p></div>
  ${panel(a, b, report.data.screen || null)}
  ${groupTable(a, b)}
  ${insteadTable(a, b)}
  ${sourcesTable(a)}
  ${excerptBlock(a)}
  ${trafficSection(report.data.traffic)}
  ${recommendations(report.recommendations)}
  ${method(a, b)}
  ${legalFooter()}`;
  return shell({ title: report.title, base, body, css: REPORT_CSS, bar });
}

export const REPORT_CSS = `
.rhead h1 { margin: 0; font: 500 40px/1.05 var(--display); text-transform: uppercase; }
.rhead .standfirst { margin-top: 16px; font-size: 16px; line-height: 1.5; max-width: 560px; }
.sheet > .rp { margin-top: 32px; }
.rp { padding: 32px; background: var(--desk); color: var(--on-desk); break-inside: avoid; }
.rp.with-phone { display: grid; grid-template-columns: 168px minmax(0, 1fr); grid-template-areas: "phone score" "nums nums"; column-gap: 32px; }
.rp-phone { grid-area: phone; margin: 0; }
.rp-phone figcaption { margin-top: 10px; font: 500 11px/1.3 var(--display); color: #9a9a9a; text-align: center; }
.rp-score { grid-area: score; min-width: 0; }
.rp .eyebrow-d { font: 500 13px/1 var(--display); letter-spacing: 0.02em; text-transform: uppercase; color: #9a9a9a; }
.rp .score { margin-top: 10px; font: 500 96px/0.9 var(--display); letter-spacing: -0.02em; }
.rp .score .blue { color: var(--blue); }
.rp .score small { margin-left: 4px; font-size: 26px; color: #9a9a9a; letter-spacing: 0; }
.rp .verdict { margin-top: 12px; padding-left: 10px; border-left: 3px solid #6b6b6b; font: 500 13px/1.35 var(--display); color: var(--on-desk); }
.rp .verdict.ahead { border-color: var(--blue); }
.rp .verdict.close { border-color: #8a8a8a; }
.rp .verdict.behind { border-color: #ffffff; }
.rp { --tag-ink: var(--on-desk); --tag-paper: #111111; --tag-muted: #9a9a9a; --tag-line: #555555; }
.rp .chg-line { margin-top: 10px; font-size: 12px; }
.rp-nums > div:first-child .big { color: var(--blue); }
.rp-top { list-style: none; margin: 20px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.rp-top li { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) 56px; align-items: center; gap: 10px; font: 500 13px/1.2 var(--display); color: #cfcfcf; }
.rp-top .who { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.rp-top .sbar { display: block; height: 7px; background: #2a2a2a; }
.rp-top .sbar > span { display: block; height: 100%; background: #8a8a8a; }
.rp-top .pts { text-align: right; }
.rp-top li.me { color: var(--on-desk); }
.rp-top li.me .sbar > span { background: var(--blue); }
.rp-nums { grid-area: nums; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; margin-top: 28px; padding-top: 24px; border-top: 1px solid #393939; }
.rp-nums .big { font: 500 46px/0.95 var(--display); }
.rp-nums .lbl { margin-top: 8px; font: 500 12px/1.3 var(--display); color: #cfcfcf; }
.rp-nums .verdict { font-size: 12px; }
${PHONE_CSS}
${TONE_CSS}
.sec { break-inside: avoid; }
.sec.full > h2 { margin: 0 0 12px; font: 500 18px/1.2 var(--display); text-transform: uppercase; }
.sec-note { margin-bottom: 12px; color: var(--muted); }
.sub-h { margin: 20px 0 8px; font: 500 14px/1.3 var(--display); text-transform: uppercase; }
table.rtable { width: 100%; border-collapse: collapse; font: 500 14px/1.3 var(--display); }
table.rtable th { padding: 6px 8px 6px 0; border-bottom: 1px solid var(--line); text-align: left; font-weight: 500; color: var(--muted); }
table.rtable td { padding: 7px 8px 7px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
table.rtable .r { text-align: right; padding-right: 0; white-space: nowrap; }
table.rtable tr.me td { color: var(--blue); }
table.rtable .w-bar { width: 38%; }
.rbar { display: block; height: 8px; margin-top: 4px; background: var(--line); }
.rbar > span { display: block; height: 100%; background: #8a8a8a; }
tr.me .rbar > span { background: var(--blue); }
.n { display: inline-block; min-width: 24px; color: var(--muted); }
.own { margin-left: 6px; padding: 2px 6px; border: 1px solid var(--blue); font-size: 11px; color: var(--blue); }
.rlinks { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; font: 500 14px/1.3 var(--display); }
.rlinks a { color: var(--ink); overflow-wrap: anywhere; }
.url { display: block; font-size: 12px; color: var(--muted); }
.quotes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.quotes li { padding: 16px; background: var(--box); break-inside: avoid; }
.quotes .q { font: 500 14px/1.3 var(--display); }
.quotes blockquote { margin: 8px 0 0; }
.quotes .tag { margin-top: 8px; font: 500 12px/1 var(--display); letter-spacing: 0.02em; text-transform: uppercase; color: var(--muted); }
.recs-sec .prose p + p { margin-top: 1em; }
.rmethod h2 { margin: 0 0 8px; font: 500 14px/1.3 var(--display); text-transform: uppercase; }
.rmethod p { color: var(--muted); font-size: 12px; }
.rmethod p + p { margin-top: 6px; }
@media (max-width: 720px) {
  .rhead h1 { font-size: 30px; }
  .rp { margin-inline: -16px; padding: 24px 16px; }
  .rp.with-phone { display: block; }
  .rp-phone { width: 150px; margin: 0 auto 24px; }
  .rp-nums { grid-template-columns: 1fr 1fr; }
  table.rtable .w-bar { display: none; }
}
@media print {
  .rp.with-phone { display: grid; }
  .rp-nums { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
`;

/* ---------- The Reports tab and a report's page (admin) ---------- */

const runLabel = (r) => `${fmtDate(r.started_at, 'long')}${r.kind === 'weekly' ? ', weekly' : r.kind === 'manual' ? ', Run now' : ''}`;
// A report is shared when its link opens for anyone who has it.
export const isShared = (r) => r.status !== 'draft' && !r.withdrawn_at;
export const sharePill = (r) => (isShared(r) ? '<span class="pill sent">Shared</span>' : '<span class="pill">Private</span>');
export const statusPill = sharePill;

export function reportsTab({ brand, reports, runs, href = (id) => `/admin/brands/${brand.slug}/reports/${id}/`, sample = false }) {
  const token = sample ? 'SAMPLE' : esc(brand.slug);
  const done = runs.filter((r) => r.status === 'complete' && r.n);
  const pct2 = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : '–');
  const compare = done.length > 1
    ? `<form class="form compare" data-save="report-new" data-token="${token}">
        <input type="hidden" name="kind" value="compare">
        <label><span>Before</span><select name="before">${done.slice(1).map((r) => `<option value="${r.id}">${esc(runLabel(r))}</option>`).join('')}</select></label>
        <label><span>After</span><select name="run">${done.slice(0, -1).map((r) => `<option value="${r.id}">${esc(runLabel(r))}</option>`).join('')}</select></label>
        <div><button type="submit" class="btn">Compare</button></div>
        <p class="status wide" role="status" hidden></p>
      </form>`
    : '<p class="muted">Compare opens up once there are two finished runs. The weekly run adds one every Monday.</p>';
  const runRows = done
    .map((r) => `<div class="adm-row">
      <div class="c-name"><b>${esc(fmtDate(r.started_at, 'long'))}</b><span>${esc(r.kind === 'weekly' ? 'Weekly run' : 'Run now')}</span></div>
      <div class="c-meta">Named in ${pct2(r.named, r.n)} of ${r.n} answers</div>
      <div class="c-act"><button type="button" class="ghost small primary" data-action="report-quick" data-token="${token}" data-value="${r.id}" data-label="Make a report" data-wait="Making the report…">Make a report</button></div>
    </div>`)
    .join('');
  const saved = reports
    .map((r) => `<div class="adm-row">
      <div class="c-name"><a href="${esc(href(r.id))}"><b>${esc(r.kind === 'compare' ? 'Before and after' : r.kind === 'ga4' ? 'GA4 and search' : 'Snapshot')}</b></a><span>Made ${esc(fmtDate(r.created_at, 'long'))}</span></div>
      <div class="c-meta">${esc(r.title)}</div>
      <div class="c-act">${sharePill(r)}<a class="ghost small" href="${esc(href(r.id))}">Open</a></div>
    </div>`)
    .join('');
  return `<p class="sec-note">A report is a fixed copy of a run's results: an A4 page and a PDF that never change, even as new runs come in. Use one to keep a record, or to compare before and after a change. GA4 reports are made from an audit on the GA4 tab. AI visibility reports also show the visits from AI and Google from the latest GA4 audit, if there is one.</p>
  <section class="sec full"><h2>Before and after</h2>${compare}</section>
  <section class="sec full"><h2>Your reports</h2><div class="adm brand-list"><div>${saved || '<p class="empty">None yet. Make one from a run below.</p>'}</div></div></section>
  <section class="sec full"><h2>Runs</h2><div class="adm brand-list"><div>${runRows || '<p class="empty">Reports are made from finished runs. Once the first run finishes, it shows here.</p>'}</div></div></section>`;
}

export function reportEditor({ brand, report, base, sample = false, emailOn = false, preview = null }) {
  const token = sample ? 'SAMPLE' : String(report.id);
  const shared = isShared(report);
  const link = `${base}/report/${report.token}/`;
  const view = preview || `/report/${report.token}/`;
  const pdf = preview ? `${preview.replace(/\/$/, '')}/report.pdf` : `/report/${report.token}/report.pdf`;
  const shareBtn = shared
    ? `<button type="button" class="ghost small" data-action="report-unshare" data-token="${token}" data-label="Turn sharing off" data-wait="Turning the link off…">Turn sharing off</button>`
    : `<button type="button" class="ghost small" data-action="report-share" data-token="${token}" data-label="Share the link" data-confirm="Anyone with the link can open it. Share?" data-wait="Sharing…">Share the link</button>`;
  // Sending to a client by email only appears once it's switched on (INSIGHTS_REPORT_EMAIL).
  const send = emailOn
    ? `<section class="sec full"><h2>Send by email</h2>
      <form class="form" data-save="report-save" data-token="${token}">
        <input type="hidden" name="title" value="${esc(report.title)}"><input type="hidden" name="recommendations" value="${esc(report.recommendations)}">
        <label><span>Name</span><input name="recipient_name" maxlength="120" value="${esc(report.recipient_name)}" autocomplete="off"></label>
        <label><span>Email</span><input name="recipient_email" type="email" maxlength="200" value="${esc(report.recipient_email)}" autocomplete="off"></label>
        <div class="wide"><button type="submit" class="btn">Save</button> ${report.recipient_email && shared ? `<button type="button" class="ghost small primary" data-action="report-send" data-token="${token}" data-label="Send" data-confirm="${esc(`Send to ${report.recipient_email}?`)}" data-wait="Saving the PDF to Drive and emailing it from your Gmail…">Send</button>` : ''}</div>
        <p class="status wide" role="status" hidden></p>
      </form></section>`
    : '';
  return `<div class="run-bar"><div class="grow">${esc(report.title)}<p class="pill-line">${sharePill(report)}</p></div>
    <a class="ghost small primary" href="${esc(view)}">View</a><a class="ghost small" href="${esc(pdf)}">PDF</a>${shareBtn}</div>
  ${shared ? `<p class="note">Anyone with this link can open it: <a href="${esc(link)}">${esc(link)}</a></p>` : '<p class="note">Private: only you can open it while you are logged in.</p>'}
  <section class="sec full"><h2>Recommendations</h2>
    <form class="form" data-save="report-save" data-token="${token}">
      <input type="hidden" name="title" value="${esc(report.title)}">
      <input type="hidden" name="recipient_name" value="${esc(report.recipient_name)}"><input type="hidden" name="recipient_email" value="${esc(report.recipient_email)}">
      <label class="wide"><textarea name="recommendations" maxlength="6000" rows="8" aria-label="Recommendations">${esc(report.recommendations)}</textarea><small>Optional, and only ever yours. Left empty, the report has no recommendations section. Blank lines start new paragraphs.</small></label>
      <div class="wide"><button type="submit" class="btn">Save</button></div>
      <p class="status wide" role="status" hidden></p>
    </form>
  </section>
  ${send}`;
}
