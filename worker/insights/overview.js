// The overview tab: how people find the brand, on Google and in AI answers, in one page. It reads
// only what is already saved (the latest finished AI visibility run, the run before it, and the
// latest GA4 audit), so opening it costs nothing.
//
// Every sentence is written by fixed rules from the numbers, never generated text. Search terms,
// business names and page titles come from Google or from AI answers, so all of it is escaped.

import { esc, fmtDate } from '../docs/shared.js';
import { competitorsOf } from './competitors.js';
import { rangeCaps, changeWords, num, money, arrow } from './ga4view.js';
import { RATINGS } from './audit.js';
import { phoneFrame } from './dashboard.js';
import { behaviourOf, behaviourHeadline, pageLine } from './clarity.js';

const STALE_DAYS = 45;
const GOOGLE = 'Google search';

const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const dayCaps = (iso) => fmtDate(String(iso).slice(0, 10), 'long').toUpperCase();
const ageDays = (iso, today) => Math.floor((Date.parse(`${today}T12:00:00Z`) - Date.parse(String(iso).slice(0, 10) + 'T12:00:00Z')) / 86400000);

// A change in points between two runs: { text, dir, cls }.
function ptsChange(now, before) {
  if (before == null || now == null) return null;
  const d = now - before;
  if (!d) return { text: `Same as the run before (${before}%)`, dir: 0, cls: '' };
  return { text: `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} points on the run before`, dir: Math.sign(d), cls: d > 0 ? 'good' : 'bad' };
}

// A change of place between two runs: lower is better.
function placeChange(now, before) {
  if (before == null || now == null) return null;
  const d = before - now;
  if (!d) return { text: `Same place as the run before`, dir: 0, cls: '' };
  return { text: `${d > 0 ? 'Up' : 'Down'} ${plural(Math.abs(d), 'place')} on the run before`, dir: Math.sign(d), cls: d > 0 ? 'good' : 'bad' };
}


/* ---------- What the page reads ---------- */

// Everything the page shows, from the saved data. Pure, so the tests can call it.
export function overviewOf({ brand, run = null, rows = [], prevRows = null, audit = null, today = new Date().toISOString().slice(0, 10) }) {
  const c = run && rows.length ? competitorsOf(rows, brand, prevRows) : null;
  const ai = c && c.n ? c : null;
  const x = audit?.data && audit.data.totals ? audit.data : null;
  const s = x?.search && !x.search.error ? x.search : null;
  const p = s?.positions && s.positions.total?.now ? s.positions : null;
  const pageOne = (k) => (p ? p.bands.filter((b) => b.key === 'top3' || b.key === 'page1').reduce((n, b) => n + (b[k] ?? 0), 0) : null);
  const google = x ? (x.sources || []).find((e) => e.name === GOOGLE) || null : null;
  return {
    brand,
    run,
    ai,
    x,
    audit,
    search: s,
    positions: p,
    pageOne: p ? { now: pageOne('now'), before: p.total.before != null ? pageOne('before') : null, top3: p.bands.find((b) => b.key === 'top3')?.now || 0 } : null,
    google,
    stale: audit ? ageDays(audit.created_at, today) > STALE_DAYS : false,
    auditAge: audit ? ageDays(audit.created_at, today) : null,
  };
}

/* ---------- The headline ---------- */

export function overviewHeadline(o) {
  const out = [];
  const shop = o.x?.goal?.shop;
  const noun = shop ? 'orders' : 'leads';
  if (o.ai) {
    const { me, place, field, rivals } = o.ai;
    const leader = rivals[0];
    if (!me.answers) out.push(`ChatGPT didn't name you in any of ${num(o.ai.n)} answers${leader ? `; ${leader.name} is named most` : ''}.`);
    else if (place === 1) out.push(`ChatGPT names you in ${me.rate}% of answers, more than any other business.`);
    else out.push(`ChatGPT names you in ${me.rate}% of answers, ${ordinal(place)} of ${field} businesses${leader ? `, behind ${leader.name} on ${leader.rate}%` : ''}.`);
  }
  if (o.pageOne) {
    const { now, before } = o.pageOne;
    const was = before == null || before === now ? '' : `, ${before > now ? 'down' : 'up'} from ${num(before)}`;
    out.push(now ? `On Google you're on page one for ${plural(now, 'UK search', 'UK searches')}${was}.` : `On Google you're not on page one for any UK search yet${was}.`);
  }
  if (o.x) {
    const t = o.x.totals.now;
    const found = (o.google?.conv || 0) + (o.x.ai?.now?.conv || 0);
    if (t.conv) out.push(`Google search and AI assistants brought in ${num(found)} of your ${num(t.conv)} ${noun}.`);
    else out.push(`No ${noun} were recorded in the GA4 period.`);
    if (o.x.check?.rating === 'unreliable') out.push('The GA4 data check found serious problems, so treat the visits and leads as rough.');
  }
  return out.join(' ');
}

/* ---------- What to do next ---------- */

export function overviewActions(o, h) {
  const out = [];
  const shop = o.x?.goal?.shop;
  if (o.x && o.x.check?.rating !== 'clean') {
    const first = (o.x.check.checks || []).find((k) => k.level !== 'ok');
    out.push({
      title: 'Check the data before acting on it',
      why: `The GA4 data check says ${RATINGS[o.x.check.rating].toLowerCase()}${first ? `: ${first.title.charAt(0).toLowerCase()}${first.title.slice(1)} (${esc(first.value)})` : ''}.`,
      todo: 'Open the data check and fix what it flags in GA4, then run a fresh audit. The Google positions are not affected.',
      where: [h.check, 'The data check'],
    });
  }
  if (!o.run) out.push({ title: 'Run AI visibility', why: 'There is no finished run yet, so there is nothing on AI answers or competitors.', todo: 'Add the prompts in Settings, then press Run now on the AI visibility tab.', where: [h.ai, 'AI visibility'] });
  if (!o.audit) out.push({ title: 'Run a GA4 audit', why: 'There is no audit yet, so there is nothing on Google positions, visits or leads.', todo: `Give the platform read access to GA4 and Search Console (the steps are on the GA4 tab), then run an audit.`, where: [h.ga4, 'The GA4 tab'] });
  else if (o.stale) out.push({ title: 'Run a fresh GA4 audit', why: `The latest audit is ${plural(o.auditAge, 'day')} old.`, todo: 'Run a new one for the last 28 or 90 days, so the Google and visits numbers line up with the AI run.', where: [h.ga4, 'The GA4 tab'] });
  const drop = o.positions?.down?.find((r) => r.before < 10.5) || null;
  if (drop) {
    const gone = drop.now >= 10.5;
    out.push({
      title: gone ? `Win back “${esc(drop.query)}”` : `Hold on to “${esc(drop.query)}”`,
      why: gone ? `It was on page one at ${drop.before.toFixed(1)} and is now ${drop.now.toFixed(1)}, off page one.` : `It slipped from ${drop.before.toFixed(1)} to ${drop.now.toFixed(1)}, the biggest drop on page one.`,
      todo: 'Search it yourself and see who has taken your place. Check the page that ranked for it still answers that search plainly, and link to it from your homepage.',
      where: [h.ga4, 'Google positions'],
    });
  }
  const listed = o.ai?.listed?.[0];
  if (listed) {
    out.push({
      title: `Get onto ${esc(listed.domain)}`,
      why: `Cited in ${plural(listed.without, 'AI answer')} that name ${listed.names.length ? listed.names.map(esc).join(', ') : 'a competitor'} and not you.`,
      todo: 'Ask the author to add you, or take a listing where they sell one. The next pages to go after are on the Competitors tab.',
      where: [h.listed, 'Where to get listed'],
    });
  }
  const near = o.positions?.nearly || [];
  if (near.length) {
    out.push({
      title: `Move ${plural(near.length, 'search', 'searches')} from page two to page one`,
      why: `On page two: ${near.slice(0, 3).map((r) => `“${esc(r.query)}” (${r.position.toFixed(1)})`).join(', ')}${near.length > 3 ? ` and ${near.length - 3} more` : ''}. Page two gets few clicks.`,
      todo: 'Give each one a page that answers it in plain words, with a clear title, and link to it from pages that already rank.',
      where: [h.ga4, 'Google positions'],
    });
  }
  const leader = o.ai?.rivals?.[0];
  if (o.ai && o.ai.place !== 1 && leader) {
    out.push({
      title: `Close the gap on ${esc(leader.name)}`,
      why: `Named in ${leader.rate}% of answers to your ${o.ai.me.rate}%.`,
      todo: 'See how the answers describe them against you, and which pages list them and not you.',
      where: [h.competitors, 'Competitors'],
    });
  }
  if (o.x && !shop && o.x.totals.now.conv && !(o.x.ai?.now?.conv) && o.x.ai?.now?.sessions >= 20) {
    out.push({ title: 'Turn AI visits into leads', why: `${num(o.x.ai.now.sessions)} visits from AI assistants and no leads.`, todo: 'Look at which pages they land on and make the next step obvious there.', where: [h.ga4, 'The GA4 tab'] });
  }
  return out.slice(0, 4);
}

/* ---------- The page, in the anthonyis.uk style ---------- */

const ARROW = `<svg class="ov-ar" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 13L13 5M6 5h7v7"/></svg>`;
const link = (href, text) => `<a class="ov-link" href="${esc(href)}">${esc(text)}${ARROW}</a>`;
const heading = (eyebrowText, text, level = 2) => `<h${level} class="ov-h${level}"><span class="ov-eyebrow">${esc(eyebrowText)}<span class="sr">. </span></span>${esc(text)}</h${level}>`;
const dir = (now, before) => (now == null || before == null ? 0 : Math.sign(now - before));
const found = (o, k = 'now') => {
  if (!o.x) return null;
  const g = k === 'now' ? o.google?.conv : o.google?.before?.conv;
  const a = k === 'now' ? o.x.ai?.now?.conv : o.x.ai?.before?.conv;
  return (g || 0) + (a || 0);
};

// The cover's title, from which way things moved: never more than the numbers say.
export function coverTitle(o) {
  if (!o.ai && !o.x) return 'How people find you';
  const ai = o.ai ? dir(o.ai.me.rate, o.ai.me.before?.rate) : 0;
  const g = o.pageOne ? dir(o.pageOne.now, o.pageOne.before) : 0;
  const c = o.x?.compare ? dir(found(o), found(o, 'before')) : 0;
  // Coming first is the news, whichever way the rates moved.
  if (o.ai?.me.answers && o.ai.place === 1) return g < 0 ? 'First in AI answers, with Google to win back' : c > 0 ? 'First in AI answers, and more people buying' : 'First in AI answers';
  const ups = [ai, g].filter((v) => v > 0).length;
  const downs = [ai, g].filter((v) => v < 0).length;
  if (ups && !downs) return c > 0 ? 'Found more often, and chosen more often' : 'Found more often';
  if (downs && !ups) return c > 0 ? 'Harder to find, but more people buying' : 'Harder to find than before';
  if (ai > 0 && g < 0) return 'Stronger in AI answers, slipping on Google';
  if (ai < 0 && g > 0) return 'Stronger on Google, slipping in AI answers';
  return 'Holding steady';
}

function heroBlock(o, h, media) {
  const title = media.headline?.title || coverTitle(o);
  const badges = [];
  if (o.x) badges.push(`<span class="ov-badge">${esc(rangeCaps(o.x.period.start, o.x.period.end))}</span>`);
  if (o.x?.compare) badges.push(`<span class="ov-badge quiet">${o.x.compare.kind === 'year' ? 'Against last year' : 'Against the period before'}</span>`);
  if (o.run) badges.push(`<span class="ov-badge quiet">AI answers from ${esc(fmtDate(String(o.run.started_at).slice(0, 10)))}</span>`);
  const r = o.x?.check?.rating;
  if (r) badges.push(`<a class="ov-badge check ${esc(r)}" href="${esc(h.check)}"><span class="dot"></span>Data check: ${esc(RATINGS[r]).toLowerCase()}</a>`);
  const lede = media.headline?.standfirst || overviewHeadline(o);
  const picture = media.cover
    ? `<img class="ov-cover" src="${esc(media.cover)}" alt="${esc(`From ${o.brand.name}'s own site`)}">`
    : `<div class="ov-cover empty"><p>The brand's own lifestyle image goes here.</p>${media.coverAction || ''}</div>`;
  return `<section class="ov-hero">
    <div class="ov-copy">
      ${heading(title === 'How people find you' ? 'Overview' : 'How people find you', title, 1)}
      ${lede ? `<p class="ov-lede">${esc(lede)}</p>` : ''}
      ${badges.length ? `<p class="ov-badges">${badges.join('')}</p>` : ''}
    </div>
    ${picture}
  </section>`;
}

function stat({ value, label, chg, caption, href, linkText }) {
  return `<div class="ov-stat">
    <dd class="ov-num${value === '–' ? ' none' : ''}">${value}</dd>
    <dt>${esc(label)}</dt>
    <dd class="ov-cap">${chg ? `<span class="chg ${chg.cls}">${arrow(chg)}${esc(chg.text)}.</span> ` : ''}${esc(caption)}${href ? ` <a href="${esc(href)}">${esc(linkText)}</a>` : ''}</dd>
  </div>`;
}

function numbersBlock(o, h) {
  const shop = o.x?.goal?.shop;
  const items = [];
  if (o.ai) {
    const { me, n, rivals } = o.ai;
    items.push(stat({ value: `${me.rate}%`, label: 'Named by ChatGPT', chg: ptsChange(me.rate, me.before?.rate), caption: `Of ${num(n)} answers to questions that don't name you.` }));
    items.push(stat({
      value: me.answers ? ordinal(o.ai.place) : '–',
      label: 'Against competitors',
      chg: me.answers ? placeChange(o.ai.place, o.ai.prevPlace) : null,
      caption: me.answers ? `Of ${plural(o.ai.field, 'business', 'businesses')} named.${o.ai.place !== 1 && rivals[0] ? ` ${rivals[0].name} is first.` : ''}` : `Not named yet.${rivals[0] ? ` ${rivals[0].name} is first.` : ''}`,
    }));
  } else {
    items.push(stat({ value: '–', label: 'Named by ChatGPT', caption: 'No finished run yet.', href: h.ai, linkText: 'AI visibility' }));
    items.push(stat({ value: '–', label: 'Against competitors', caption: 'Shows after the first run.' }));
  }
  if (o.pageOne) {
    items.push(stat({ value: num(o.pageOne.now), label: 'Searches on Google page one', chg: o.x.compare && o.pageOne.before != null ? changeWords(o.pageOne.now, o.pageOne.before, o.x) : null, caption: `UK searches where you show in the top 10. ${num(o.pageOne.top3)} in the top 3.` }));
  } else {
    items.push(stat({ value: '–', label: 'Searches on Google page one', caption: o.x ? 'Search Console is not connected.' : 'No GA4 audit yet.', href: h.ga4, linkText: 'GA4' }));
  }
  if (o.x) {
    const total = o.x.totals.now.conv;
    const worth = shop ? ` Worth ${money((o.google?.revenue || 0) + (o.x.ai?.now?.revenue || 0), o.x.currency)}.` : '';
    items.push(stat({ value: num(found(o)), label: shop ? 'Orders from search and AI' : 'Leads from search and AI', chg: changeWords(found(o), o.x.compare ? found(o, 'before') : null, o.x), caption: total ? `${num(o.google?.conv || 0)} from Google, ${num(o.x.ai?.now?.conv || 0)} from AI assistants, of ${num(total)} in all.${worth}` : 'None recorded in the period.' }));
  } else {
    items.push(stat({ value: '–', label: shop ? 'Orders from search and AI' : 'Leads from search and AI', caption: 'No GA4 audit yet.', href: h.ga4, linkText: 'GA4' }));
  }
  return `<section class="ov-sec">${heading('The numbers', 'At a glance')}<dl class="ov-stats">${items.join('')}</dl></section>`;
}

function nextBlock(o, h) {
  const acts = overviewActions(o, h);
  const rows = acts
    .map((a, i) => `<li><h3><span class="n">${String(i + 1).padStart(2, '0')}</span>${a.title}</h3><div><p>${a.why} ${a.todo}</p>${link(a.where[0], a.where[1])}</div></li>`)
    .join('');
  return `<section class="ov-sec">${heading('Next steps', 'What to do next')}${rows ? `<ol class="ov-next">${rows}</ol>` : '<p class="ov-quiet">Nothing stands out right now.</p>'}</section>`;
}

// A plain weekly line: this period in blue, the one before dotted behind it.
function weekChart(o) {
  const t = o.x?.trend;
  const weeks = Math.floor((o.x?.period?.days || 0) / 7);
  if (!t?.now?.length || weeks < 2) return '';
  const now = t.now.slice(0, weeks).map((w) => w.sessions || 0);
  const before = t.before ? t.before.slice(0, weeks).map((w) => w.sessions || 0) : null;
  const max = Math.max(1, ...now, ...(before || []));
  const min = Math.min(...now, ...(before || []));
  const lo = Math.max(0, min - (max - min) * 0.25);
  const pts = (list) => list.map((v, i) => `${Math.round((i * 1000) / Math.max(1, list.length - 1))},${Math.round(200 - ((v - lo) / Math.max(1, max - lo)) * 180)}`).join(' ');
  const label = `Visits per week, from ${num(now[0])} to ${num(now[now.length - 1])}${before ? `, against ${num(before[0])} to ${num(before[before.length - 1])} before` : ''}`;
  return `<div class="ov-chart">
    <p class="ov-chart-head"><span>Visits, week by week</span><span class="key"><i class="now"></i>This period${before ? `<i class="was"></i>${o.x.compare.kind === 'year' ? 'Last year' : 'The period before'}` : ''}</span></p>
    <svg viewBox="0 0 1000 210" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">
      <line x1="0" y1="205" x2="1000" y2="205" class="ax"/>
      ${before ? `<polyline points="${pts(before)}" class="was"/>` : ''}
      <polyline points="${pts(now)}" class="now"/>
    </svg>
    <p class="ov-chart-foot"><span>Week 1</span><span>Week ${now.length}</span></p>
  </div>`;
}

function journeyBlock(o) {
  if (!o.x && !o.ai) return '';
  const shop = o.x?.goal?.shop;
  const x = o.x;
  const cell = (big, small, chg = null, blue = false) => `<td><b${blue ? ' class="blue"' : ''}>${big}</b><span>${chg ? `<i class="chg ${chg.cls}">${esc(chg.text)}.</i> ` : ''}${esc(small)}</span></td>`;
  const none = (why) => `<td class="ov-quiet">${esc(why)}</td>`;
  const uk = o.search?.uk;
  const g = o.google;
  const a = x?.ai;
  const goal = (now, before, revenue) => cell(num(now), shop ? `Orders, ${money(revenue || 0, x.currency)}` : now === 1 ? 'Lead' : 'Leads', x?.compare ? changeWords(now, before, x) : null, true);
  const noAudit = 'No GA4 audit yet.';
  return `<section class="ov-sec ov-panel">
    ${heading('The journey', shop ? 'From being seen to buying' : 'From being seen to getting in touch')}
    <div class="ov-table"><table>
      <thead><tr><th></th><th>Seen</th><th>Visited</th><th>${shop ? 'Bought' : 'Got in touch'}</th></tr></thead>
      <tbody>
        <tr><th>Google</th>${uk ? cell(num(uk.now.impressions), 'Times in UK results', x.compare ? changeWords(uk.now.impressions, uk.before?.impressions, x) : null) : none(x ? 'Search Console not connected.' : noAudit)}${x ? cell(num(g?.sessions || 0), 'Visits from Google search', x.compare ? changeWords(g?.sessions || 0, g?.before?.sessions || 0, x) : null) : none(noAudit)}${x ? goal(g?.conv || 0, g?.before?.conv || 0, g?.revenue) : none(noAudit)}</tr>
        <tr><th>AI assistants</th>${o.ai ? cell(`${o.ai.me.rate}%`, 'Of ChatGPT answers name you', ptsChange(o.ai.me.rate, o.ai.me.before?.rate)) : none('No AI visibility run yet.')}${x ? cell(num(a.now.sessions), 'Visits from AI assistants', x.compare ? changeWords(a.now.sessions, a.before?.sessions, x) : null) : none(noAudit)}${x ? goal(a.now.conv, a.before?.conv ?? 0, a.now.revenue) : none(noAudit)}</tr>
      </tbody></table></div>
    ${weekChart(o)}
    <p class="ov-note">Seen on Google is Search Console, UK only. Visits and ${shop ? 'orders' : 'leads'} are GA4${o.brand.uk_only ? ', UK visitors only' : ''}. ChatGPT is the AI visibility run.</p>
  </section>`;
}

function floorBlock(o, h, media, days) {
  const b = days?.length ? behaviourOf(days) : null;
  const has = b && b.totals.sessions;
  if (!media.phone && !has) return '';
  const w = has ? b.worst[0] : null;
  const pct = (v) => (v == null ? '–' : `${v < 10 && v > 0 ? Math.round(v * 10) / 10 : Math.round(v)}%`);
  const path = (url) => {
    try {
      const p = new URL(url).pathname;
      return p === '/' ? 'the homepage' : p;
    } catch {
      return url;
    }
  };
  const nums = has
    ? `<dl class="ov-stats two">
        <div class="ov-stat"><dd class="ov-num">${pct(b.totals.rage)}</dd><dt>Visits with a rage click</dt><dd class="ov-cap">Clicked the same spot again and again, usually because nothing happened.</dd></div>
        ${w ? `<div class="ov-stat"><dd class="ov-num small">${esc(path(w.url))}</dd><dt>Where people get stuck most</dt><dd class="ov-cap">${esc(pageLine(w))}</dd></div>` : `<div class="ov-stat"><dd class="ov-num">${pct(b.totals.quickback)}</dd><dt>Visits that went straight back</dt><dd class="ov-cap">Opened a page and left it at once.</dd></div>`}
      </dl>`
    : '';
  return `<section class="ov-sec ov-floor">
    ${media.phone ? `<figure class="ov-phone">${phoneFrame(media.phone)}<figcaption>Your homepage${media.phone.taken_at ? `, ${esc(fmtDate(media.phone.taken_at))}` : ''}</figcaption></figure>` : ''}
    <div class="ov-copy">
      ${heading('Behaviour', 'On the shop floor')}
      <p class="ov-lede small">${has ? esc(behaviourHeadline(b)) : 'Connect Microsoft Clarity to see where people get stuck: rage clicks, dead clicks and quick backs, page by page.'}</p>
      ${nums}
      ${link(h.behaviour, has ? 'The pages to look at first' : 'Connect Clarity')}
    </div>
  </section>`;
}

function detailBlock(o, h) {
  const items = [
    [h.ai, 'AI visibility', o.ai ? 'Every answer, and who is named instead' : 'Set up the prompts and run the first check'],
    [h.competitors, 'Competitors', o.ai ? `${plural(o.ai.rivals.length, 'competitor')} side by side, and where to get listed` : 'Shows after the first run'],
    [h.ga4, o.x?.goal?.shop ? 'Visits and orders' : 'Visits and leads', o.x ? 'By source, week by week, and Google positions' : 'Connect GA4 and Search Console'],
    [h.behaviour, 'Behaviour', 'The pages where people get stuck'],
  ];
  return `<section class="ov-sec">${heading('The detail', 'Go deeper')}<nav class="ov-index" aria-label="The detail">${items.map(([href, t, d]) => `<a href="${esc(href)}"><b>${esc(t)}</b><span>${esc(d)}${ARROW}</span></a>`).join('')}</nav></section>`;
}

// media: { cover: image address or null, coverAction: a button to fetch one, phone: phoneFrame's
// screen or null }. days: saved Clarity days, for the shop floor.
// Rewrite the issue's headline: Anthony's words are kept for this issue; a new run or audit gets a
// new draft. Hidden on samples and when there is nothing to write about yet.
const SOURCES = { ai: 'Written from this issue’s numbers. Check it before it goes to the client.', edited: 'Your own words, kept for this issue.', rules: 'Written by the rules: the AI draft isn’t available.' };
function editBlock(brand, hl) {
  if (!hl || !hl.key || hl.key === '0:0' || brand.sample) return '';
  return `<details class="ov-edit">
    <summary>Edit the headline</summary>
    <p class="note">${esc(SOURCES[hl.source] || '')}</p>
    <form class="form" data-save="headline-save" data-token="${esc(brand.slug)}">
      <input type="hidden" name="key" value="${esc(hl.key)}">
      <label class="wide"><span>Headline</span><input name="title" maxlength="90" required value="${esc(hl.title)}"></label>
      <label class="wide"><span>Standfirst</span><textarea name="standfirst" rows="3" maxlength="360" required>${esc(hl.standfirst)}</textarea></label>
      <div class="wide"><button class="btn" type="submit">Save</button>
        <button type="button" class="ghost small" data-action="headline-redo" data-token="${esc(brand.slug)}" data-label="Write a new draft" data-confirm="Replace this headline with a new draft?" data-wait="Writing a new draft…">Write a new draft</button></div>
      <p class="status wide" role="status" hidden></p>
    </form>
  </details>`;
}

export function overviewTab({ brand, run = null, rows = [], prevRows = null, audit = null, today, hrefs, media = {}, days = [] }) {
  const h = hrefs || {
    ai: `/admin/brands/${brand.slug}/`,
    competitors: `/admin/brands/${brand.slug}/competitors/`,
    listed: `/admin/brands/${brand.slug}/competitors/#listed`,
    ga4: `/admin/brands/${brand.slug}/ga4/`,
    check: `/admin/brands/${brand.slug}/ga4/#check`,
    behaviour: `/admin/brands/${brand.slug}/behaviour/`,
  };
  const o = overviewOf({ brand, run, rows, prevRows, audit, today });
  return [heroBlock(o, h, media), editBlock(brand, media.headline), numbersBlock(o, h), nextBlock(o, h), journeyBlock(o), floorBlock(o, h, media, days), detailBlock(o, h)].join('\n');
}

// The site's dark theme: #111 ground, white type, blue numbers, Mint Grotesk capitals, hairlines.
// Scoped to body.site, so the other tabs keep their look until they move over.
export const OVERVIEW_CSS = '';
export const SITE_CSS = `
body.site { --desk: #111111; --paper: #111111; --ink: #ffffff; --muted: #c9c9c9; --line: #393939; --box: #1b1b1b; --on-desk: #ffffff; color-scheme: dark; padding: 0 0 40px; }
body.site .bar { max-width: none; margin: 0; padding: 16px 24px 0; }
body.site .sheet { max-width: 1440px; padding: 8px 0 0; background: transparent; color: var(--ink); }
body.site .sheet > * + * { margin-top: 0; }
body.site .sheet > .ov-sec, body.site .sheet > .ov-hero { margin-top: 80px; }
body.site .sheet > .mast, body.site .sheet > .doc-tabs, body.site .sheet > .tools { margin-left: 24px; margin-right: 24px; }
body.site .mast { padding: 16px 0 24px; }
body.site .sheet > .doc-tabs { margin-top: 8px; }
body.site .sheet > .tools { margin-top: 80px; }
body.site .busy { background: rgba(17, 17, 17, 0.95); }
body.site .ghost { background: transparent; color: var(--ink); border-color: var(--line); }
body.site .sheet > .ov-edit { margin: 24px 24px 0; }
.ov-edit { border-top: 1px solid var(--line); padding-top: 12px; }
.ov-edit summary { cursor: pointer; font: 500 14px/1.3 var(--display); text-transform: uppercase; }
.ov-edit .form { margin-top: 16px; max-width: 676px; }
.ov-edit .note { margin-top: 8px; font: 400 14px/1.5 var(--serif); color: var(--muted); }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.ov-h1, .ov-h2 { margin: 0; font: 500 38px/1.1 var(--display); text-transform: uppercase; }
.ov-h1 { font-size: clamp(38px, 4.6vw, 64px); }
.ov-eyebrow { display: block; margin-bottom: 24px; font: 500 14px/1.3 var(--display); text-transform: none; color: var(--muted); }
.ov-eyebrow::before { content: "+ "; }
.ov-eyebrow::after { content: " +"; }
.ov-hero { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px; align-items: center; margin-top: 80px; }
.ov-copy { display: flex; flex-direction: column; gap: 24px; padding: 0 24px; }
.ov-lede { max-width: 560px; font: 400 16px/1.5 var(--serif); color: var(--muted); }
.ov-badges { display: flex; flex-wrap: wrap; gap: 8px; }
.ov-badge { display: inline-flex; align-items: center; gap: 8px; padding: 8px 12px; border: 1px solid var(--line); font: 500 14px/1.2 var(--display); text-transform: uppercase; color: var(--ink); text-decoration: none; }
.ov-badge.quiet { color: var(--muted); }
.ov-badge .dot { width: 8px; height: 8px; border-radius: 50%; background: #2fbf71; }
.ov-badge.care .dot { background: #f5b300; }
.ov-badge.unreliable .dot { background: #ff5a5a; }
a.ov-badge:hover { border-color: var(--ink); }
.ov-cover { display: block; width: 100%; aspect-ratio: 4 / 5; max-height: 760px; object-fit: cover; }
.ov-cover.empty { display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-end; gap: 16px; padding: 32px; background: #1b1b1b; color: var(--muted); font: 400 16px/1.5 var(--serif); }
.ov-sec { margin: 80px 24px 0; }
.ov-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 40px; margin: 64px 0 0; }
.ov-stats.two { grid-template-columns: repeat(2, minmax(0, 1fr)); margin-top: 16px; }
.ov-stat { display: flex; flex-direction: column; gap: 16px; }
.ov-num { order: 1; margin: 0; font: 500 80px/1 var(--display); color: var(--blue); overflow-wrap: anywhere; }
.ov-num.none { color: var(--line); }
.ov-num.small { font-size: 32px; line-height: 1.1; text-transform: uppercase; overflow-wrap: anywhere; }
.ov-stat dt { order: 2; font: 500 18px/1.4 var(--display); }
.ov-cap { order: 3; margin: 0; padding-top: 8px; border-top: 1px solid var(--line); font: 500 14px/1.35 var(--display); letter-spacing: 0.02em; color: var(--muted); }
.ov-cap a { color: var(--ink); }
.ov-cap .chg, .ov-panel .chg { font-style: normal; color: var(--ink); }
.ov-cap .chg.good, .ov-panel .chg.good { color: #4cd98a; }
.ov-cap .chg.bad, .ov-panel .chg.bad { color: #ff7a7a; }
.ov-cap .chg svg { width: 12px; height: 12px; vertical-align: -1px; margin-right: 4px; }
.ov-next { list-style: none; margin: 64px 0 0; padding: 0; border-bottom: 1px solid var(--line); }
.ov-next li { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 40px; padding: 32px 0; border-top: 1px solid var(--line); }
.ov-next h3 { display: flex; gap: 24px; margin: 0; font: 500 26px/1.1 var(--display); text-transform: uppercase; }
.ov-next h3 .n { flex: none; color: var(--blue); }
.ov-next p { font: 400 16px/1.5 var(--serif); color: var(--muted); }
.ov-link { display: inline-flex; align-items: center; gap: 4px; margin-top: 16px; font: 500 14px/1 var(--display); text-transform: uppercase; color: var(--ink); text-decoration: none; }
.ov-link:hover, .ov-index a:hover b { text-decoration: underline; text-underline-offset: 4px; }
.ov-ar { flex: none; }
.ov-panel { padding: 40px; background: #1b1b1b; }
.ov-table { overflow-x: auto; margin-top: 40px; }
.ov-table table { width: 100%; min-width: 640px; border-collapse: collapse; }
.ov-table thead th { padding: 0 24px 12px 0; text-align: left; font: 500 14px/1.3 var(--display); text-transform: uppercase; color: var(--muted); }
.ov-table tbody th { width: 22%; padding: 24px 24px 24px 0; text-align: left; vertical-align: top; font: 500 22px/1.1 var(--display); text-transform: uppercase; }
.ov-table td { padding: 24px 24px 24px 0; vertical-align: top; border-top: 1px solid var(--line); }
.ov-table tbody th { border-top: 1px solid var(--line); }
.ov-table td b { display: block; font: 500 48px/1 var(--display); }
.ov-table td b.blue { color: var(--blue); }
.ov-table td span { display: block; margin-top: 8px; font: 400 14px/1.45 var(--serif); color: var(--muted); }
.ov-chart { margin-top: 56px; }
.ov-chart-head, .ov-chart-foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 24px; font: 500 14px/1.3 var(--display); text-transform: uppercase; }
.ov-chart-foot { margin-top: 12px; color: var(--muted); }
.ov-chart .key { display: inline-flex; align-items: center; gap: 8px; color: var(--muted); }
.ov-chart .key i { display: inline-block; width: 24px; height: 0; border-top: 2px solid var(--blue); }
.ov-chart .key i.was { margin-left: 16px; border-top: 2px dotted #7a7a7a; }
.ov-chart svg { display: block; width: 100%; height: 220px; margin-top: 24px; overflow: visible; }
.ov-chart .ax { stroke: var(--line); stroke-width: 1; vector-effect: non-scaling-stroke; }
.ov-chart .now { fill: none; stroke: var(--blue); stroke-width: 2; vector-effect: non-scaling-stroke; }
.ov-chart .was { fill: none; stroke: #7a7a7a; stroke-width: 1.25; stroke-dasharray: 2 5; vector-effect: non-scaling-stroke; }
.ov-note { margin-top: 32px; font: 400 14px/1.5 var(--serif); color: var(--muted); }
.ov-quiet { color: var(--muted); }
.ov-floor { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 40px; align-items: center; margin-left: 0; margin-right: 0; }
.ov-floor > .ov-copy:only-child { grid-column: 1 / -1; }
.ov-phone { display: flex; flex-direction: column; align-items: center; margin: 0; padding: 64px 24px; background: #262626; }
.ov-phone .iphone { width: 280px; }
.ov-phone figcaption { margin-top: 16px; font: 500 14px/1.3 var(--display); color: var(--muted); }
.ov-lede.small { font-size: 16px; }
.ov-index { display: flex; flex-direction: column; margin-top: 40px; border-bottom: 1px solid var(--line); }
.ov-index a { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 32px; padding: 24px 0; border-top: 1px solid var(--line); color: var(--ink); text-decoration: none; }
.ov-index b { font: 500 26px/1.1 var(--display); text-transform: uppercase; }
.ov-index span { display: inline-flex; align-items: center; gap: 8px; font: 400 16px/1.5 var(--serif); color: var(--muted); }
@media (max-width: 1023px) {
  .ov-hero, .ov-floor { grid-template-columns: 1fr; }
  body.site .sheet > .ov-hero { margin-top: 40px; }
  body.site .sheet > .ov-sec { margin-top: 64px; }
  .ov-hero .ov-cover { order: -1; aspect-ratio: 3 / 2; }
  .ov-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ov-next li { grid-template-columns: 1fr; }
  .ov-num { font-size: min(64px, 13vw); }
  .ov-panel { padding: 24px; }
}
@media (max-width: 560px) {
  .ov-stats, .ov-stats.two { grid-template-columns: 1fr; }
  .ov-h2 { font-size: 28px; }
}
`;
