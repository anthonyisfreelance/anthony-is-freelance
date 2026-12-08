// The overview tab: how people find the brand, on Google and in AI answers, in one page. It reads
// only what is already saved (the latest finished AI visibility run, the run before it, and the
// latest GA4 audit), so opening it costs nothing.
//
// Every sentence is written by fixed rules from the numbers, never generated text. Search terms,
// business names and page titles come from Google or from AI answers, so all of it is escaped.

import { esc, fmtDate, COMPANY } from '../docs/shared.js';
import { competitorsOf } from './competitors.js';
import { leftOut } from './text.js';
import { rangeCaps, changeWords, num, money, funnelBlock, worthOf, spanText, periodWords } from './ga4view.js';
import { stepRate, FUNNEL_RULES } from './funnel.js';
import { bigArrow, words, badge } from './tone.js';
import { RATINGS, countingNote } from './audit.js';
import { phoneFrame, namesText, likeChange, likeNote } from './dashboard.js';
import { ARROW, link, heading, stat, phoneTile } from './parts.js';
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

// How often the brand is named against the run before. When the question list changed between the
// two, the change is counted only on the questions asked both times (ai.same) and says so.
const namedChange = (ai) => (ai.same ? likeChange(ai.same) : ptsChange(ai.me.rate, ai.me.before?.rate));
function placeMoved(ai) {
  const s = ai.same;
  if (!s) return placeChange(ai.place, ai.prevPlace);
  if (s.place == null || s.prevPlace == null) return null;
  const d = s.prevPlace - s.place;
  if (!d) return { text: 'Same place, like for like', dir: 0, cls: '' };
  return { text: `${d > 0 ? 'Up' : 'Down'} ${plural(Math.abs(d), 'place')}, like for like`, dir: Math.sign(d), cls: d > 0 ? 'good' : 'bad' };
}

/* ---------- What the page reads ---------- */

// Everything the page shows, from the saved data. Pure, so the tests can call it.
export function overviewOf({ brand, run = null, rows = [], prevRows = null, audit = null, marks = new Map(), today = new Date().toISOString().slice(0, 10) }) {
  const c = run && rows.length ? competitorsOf(rows, brand, prevRows, marks) : null;
  const ai = c && c.n ? c : null;
  const x = audit?.data && audit.data.totals ? audit.data : null;
  const s = x?.search && !x.search.error ? x.search : null;
  const out = leftOut(brand);
  const p0 = s?.positions && s.positions.total?.now ? s.positions : null;
  const keep = (list) => (list || []).filter((r) => !out.search(r.query));
  const p = p0 ? { ...p0, top: keep(p0.top), up: keep(p0.up), down: keep(p0.down), nearly: keep(p0.nearly) } : null;
  const pageOne = (k) => (p ? p.bands.filter((b) => b.key === 'top3' || b.key === 'page1').reduce((n, b) => n + (b[k] ?? 0), 0) : null);
  const google = x ? (x.sources || []).find((e) => e.name === GOOGLE) || null : null;
  return {
    brand,
    today,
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
  const noun = shop ? 'orders' : 'enquiries';
  if (o.ai) {
    const { me, place, field, rivals } = o.ai;
    const leader = rivals[0];
    if (!me.answers) out.push(`ChatGPT didn't name you in any of ${num(o.ai.n)} answers${leader ? `; ${leader.name} is named most` : ''}.`);
    else if (place === 1 && o.ai.tied?.length) out.push(`ChatGPT names you in ${me.rate}% of answers, level with ${namesText(o.ai.tied)} as the most named.`);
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
    if (o.x.check?.rating === 'unreliable') out.push('The GA4 data check found serious problems, so treat the visits and enquiries as rough.');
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
  // Tracking that's missing for the steps: a fix for whoever looks after the site's GA4.
  const fc = o.x?.funnel?.check;
  if (fc && fc.level !== 'ok') {
    out.push({
      title: shop ? 'Fix the shop tracking' : 'Fix the enquiry tracking',
      why: fc.lines[0],
      todo: shop
        ? 'Ask whoever looks after the site to send the missing GA4 events (on Shopify, the Google & YouTube app sends them all), then run a fresh audit.'
        : 'Mark the form\'s "sent" event as a key event in GA4, then run a fresh audit.',
      where: [`${h.ga4}#funnel`, 'Where people drop out'],
    });
  }
  if (!o.run) out.push({ title: 'Run AI visibility', why: 'There is no finished run yet, so there is nothing on AI answers or competitors.', todo: 'Add the prompts in Settings, then press Run now on the AI visibility tab.', where: [h.ai, 'AI visibility'] });
  if (!o.audit) out.push({ title: 'Run a GA4 audit', why: 'There is no audit yet, so there is nothing on Google positions, visits or enquiries.', todo: `Give the platform read access to GA4 and Search Console (the steps are on the GA4 tab), then run an audit.`, where: [h.ga4, 'The GA4 tab'] });
  else if (o.stale) out.push({ title: 'Run a fresh GA4 audit', why: `The latest audit is ${plural(o.auditAge, 'day')} old.`, todo: 'Run a new one for the last 28 or 90 days, so the Google and visits numbers line up with the AI run.', where: [h.ga4, 'The GA4 tab'] });
  // The page-one drop that matters most: the most seen, where the audit saved how often it was seen.
  const drop = (o.positions?.down || []).filter((r) => r.before < 10.5 && (r.impressions == null || r.impressions >= 30)).sort((a, b) => (b.impressions || 0) - (a.impressions || 0))[0] || null;
  if (drop) {
    const gone = drop.now >= 10.5;
    out.push({
      title: gone ? `Win back “${esc(drop.query)}”` : `Hold on to “${esc(drop.query)}”`,
      why: gone ? `It was on page one at ${drop.before.toFixed(1)} and is now ${drop.now.toFixed(1)}, off page one.` : `It slipped from ${drop.before.toFixed(1)} to ${drop.now.toFixed(1)}, the biggest drop on page one.`,
      todo: 'Search it yourself and see who has taken your place. Check the page that ranked for it still answers that search plainly, and link to it from your homepage.',
      where: [h.ga4, 'Google positions'],
    });
  }
  // A channel that brings plenty of visits but rarely gets to the basket (or an enquiry): its
  // visitors aren't finding what brought them. Measured, never estimated.
  const f = o.x?.funnel;
  const key = shop ? 'basket' : 'sent';
  if (f && f.tracked?.[key] && (!fc || fc.level === 'ok')) {
    const site = stepRate(f.all.now, key);
    const weak = (f.channels || [])
      .filter((c) => !c.rest && c.name !== 'Unknown' && c.now.visits >= FUNNEL_RULES.minVisits && c.now.visits >= f.all.now.visits * 0.1)
      .map((c) => ({ ...c, r: stepRate(c.now, key) }))
      .filter((c) => site && c.r != null && c.r < site / 2)
      .sort((a, b) => b.now.visits - a.now.visits)[0];
    if (weak) {
      const pc = (r) => `${r < 10 ? r.toFixed(1) : Math.round(r)}%`;
      out.push({
        title: shop ? `${weak.name} visitors rarely add to basket` : `${weak.name} visitors rarely get in touch`,
        why: `${pc(weak.r)} of visits from ${weak.name.toLowerCase()} ${shop ? 'add something to the basket' : 'send an enquiry'}, against ${pc(site)} across the site. It brings ${Math.round((weak.now.visits / f.all.now.visits) * 100)}% of visits.`,
        todo: 'Look at the pages those visits land on. Check each one delivers what the post, ad or link promised, with the product and the next step in plain sight.',
        where: [`${h.ga4}#funnel`, 'Where people drop out'],
      });
    }
  }
  // The site walkthrough's open fixes.
  if (o.checks?.fix?.length && h.checks) {
    const first = o.checks.fix[0];
    out.push({
      title: `Fix ${plural(o.checks.fix.length, 'thing', 'things')} from the site checks`,
      why: `Walking the site on a phone, ${esc(first.label.charAt(0).toLowerCase() + first.label.slice(1))} needs fixing${first.note ? `: ${esc(first.note)}` : ''}.${o.checks.fix.length > 1 ? ` And ${o.checks.fix.length - 1} more.` : ''}`,
      todo: 'Start with the ones a customer meets first: the product page, delivery and the checkout.',
      where: [h.checks, 'Site checks'],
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
    out.push({ title: 'Turn AI visits into enquiries', why: `${num(o.x.ai.now.sessions)} visits from AI assistants and no enquiries.`, todo: 'Look at which pages they land on and make the next step obvious there.', where: [h.ga4, 'The GA4 tab'] });
  }
  return out.slice(0, 4);
}

/* ---------- The page, in the anthonyis.uk style ---------- */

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
  const ai = o.ai ? (o.ai.same ? dir(o.ai.same.now, o.ai.same.before) : dir(o.ai.me.rate, o.ai.me.before?.rate)) : 0;
  const g = o.pageOne ? dir(o.pageOne.now, o.pageOne.before) : 0;
  const c = o.x?.compare ? dir(found(o), found(o, 'before')) : 0;
  // Coming first is the news, whichever way the rates moved.
  const first = o.ai?.tied?.length ? 'Joint 1st' : '1st';
  if (o.ai?.me.answers && o.ai.place === 1) return g < 0 ? `${first} in AI answers, with Google to win back` : c > 0 ? `${first} in AI answers, and more people buying` : `${first} in AI answers`;
  const ups = [ai, g].filter((v) => v > 0).length;
  const downs = [ai, g].filter((v) => v < 0).length;
  if (ups && !downs) return c > 0 ? 'Found more often, and chosen more often' : 'Found more often';
  if (downs && !ups) return c > 0 ? 'Harder to find, but more people buying' : 'Harder to find than before';
  if (ai > 0 && g < 0) return 'Stronger in AI answers, slipping on Google';
  if (ai < 0 && g > 0) return 'Stronger on Google, slipping in AI answers';
  return 'Holding steady';
}

// What the data check found, in the house slide-up panel (info.js styles).
function checkPanel(c, href) {
  const found = (c.checks || []).filter((k) => k.level !== 'ok');
  const meaning = c.rating === 'unreliable'
    ? 'The numbers listed under Affected are off by too much to trust for this period. The rest are fine.'
    : 'Something in the data makes some numbers less exact. They are close, but read the ones listed under Affected with care. The rest are fine.';
  const item = (k) => `<li><span class="n">${k.level === 'bad' ? 'Not reliable' : 'Care'}</span><div><h3>${esc(k.title)}</h3><p>${esc(k.value)}.${(k.lines || []).slice(0, 3).map((l) => ` ${esc(l)}.`).join('')}</p></div></li>`;
  const landing = c.landing && c.landing.level !== 'ok' ? `<li><span class="n">${c.landing.level === 'bad' ? 'Not reliable' : 'Care'}</span><div><h3>Landing pages without a name</h3><p>${Math.round(c.landing.share * 1000) / 10}% of visits start on a page GA4 records as "(not set)".</p></div></li>` : '';
  return `<div class="info-panel" id="check-panel" popover aria-label="About the data check">
    <div class="info-top"><p>About the data check</p><button type="button" class="info-close" popovertarget="check-panel" popovertargetaction="hide" aria-label="Close">Close</button></div>
    <div class="info-body"><h2>Data check: ${esc(RATINGS[c.rating]).toLowerCase()}</h2>
      <p class="info-lead">Before any number goes in this report, Google Analytics is checked for things that make numbers wrong: bot visits, the site's own links tagged as campaigns, orders counted twice and missing tracking. ${meaning}</p>
      ${found.length || landing ? `<ol class="info-steps">${found.map(item).join('')}${landing}</ol>` : ''}
      <dl>${c.unsafe?.length ? `<div><dt>Affected</dt><dd>${esc(c.unsafe.join(', '))}.</dd></div>` : ''}${c.safe?.length ? `<div><dt>Fine to use</dt><dd>${esc(c.safe.join(', '))}.</dd></div>` : ''}</dl>
      <p><a class="ov-link" href="${esc(href)}">See the full data check${ARROW}</a></p></div>
  </div>`;
}

function heroBlock(o, h, media) {
  const title = media.headline?.title || coverTitle(o);
  const lede = media.headline?.standfirst || overviewHeadline(o);
  const r = o.x?.check?.rating;
  // Only a shaky data check is worth flagging on the cover; the date sits beside the tabs.
  // The badge opens a slide-up panel saying what was found and which numbers it touches.
  const check = r && r !== 'clean' ? `<p class="ov-badges"><button type="button" class="ov-badge check ${esc(r)}" popovertarget="check-panel"><span class="dot"></span>Data check: ${esc(RATINGS[r]).toLowerCase()}</button></p>${checkPanel(o.x.check, h.check)}` : '';
  const first = overviewActions(o, h)[0];
  const todo = first ? `<p class="ov-first"><span>First thing to do</span>${first.title}</p>` : '';
  const issue = media.headline?.key ? ` data-issue="${esc(media.headline.key)}"` : '';
  // With the homepage on file, it opens the report: the copy on the left, the phone running to
  // the right edge of the screen.
  if (media.phone) {
    return `<section class="ov-hero with-phone"${issue}>
    <div class="ov-copy">${heading('Search and discovery overview', title, 1)}${lede ? `<p class="ov-stand">${esc(lede)}</p>` : ''}${todo}${check}</div>
    ${phoneTile(o.brand.name, media.phone)}
  </section>`;
  }
  return `<section class="ov-hero"${issue}>
    <div class="ov-copy">${heading('Search and discovery overview', title, 1)}</div>
    <div class="ov-copy">${lede ? `<p class="ov-stand">${esc(lede)}</p>` : ''}${todo}${check}</div>
  </section>`;
}

// The period beside the tabs, as on the design.
export function overviewAside(audit) {
  const x = audit?.data && audit.data.totals ? audit.data : null;
  return x ? `<span class="ov-badge soft">${esc(rangeCaps(x.period.start, x.period.end))}</span>` : '';
}


const sales = (o) => (o.x?.goal?.shop ? 'orders' : 'enquiries');
const Sales = (o) => (o.x?.goal?.shop ? 'Orders' : 'Enquiries');

function numbersBlock(o, h) {
  const items = [];
  if (o.ai) {
    const { me, n, rivals } = o.ai;
    items.push(stat({ value: `${me.rate}%`, label: 'Named by ChatGPT', about: 'named', chg: namedChange(o.ai), caption: `Of ${num(n)} answers to questions that don't name you.${o.ai.same ? ` ${likeNote(o.ai.same)}` : ''}` }));
    items.push(stat({
      // A tie shows as =1st, the same as the Competitors list.
      value: me.answers ? `${o.ai.tied?.length ? '=' : ''}${ordinal(o.ai.place)}` : '–',
      label: 'Against competitors',
      about: 'place',
      chg: me.answers ? placeMoved(o.ai) : null,
      caption: me.answers ? `${o.ai.tied?.length ? `Level with ${namesText(o.ai.tied)}, of` : 'Of'} ${plural(o.ai.field, 'business', 'businesses')} named, by how many answers name each.${o.ai.place !== 1 && rivals[0] ? ` ${rivals[0].name} is first.` : ''}` : `Not named yet.${rivals[0] ? ` ${rivals[0].name} is first.` : ''}`,
    }));
  } else {
    items.push(stat({ value: '–', label: 'Named by ChatGPT', caption: 'No finished run yet.', href: h.ai, linkText: 'AI visibility' }));
    items.push(stat({ value: '–', label: 'Against competitors', caption: 'Shows after the first run.' }));
  }
  if (o.pageOne) {
    items.push(stat({ value: num(o.pageOne.now), label: 'Searches on Google page one', about: 'pageone', chg: o.x.compare && o.pageOne.before != null ? changeWords(o.pageOne.now, o.pageOne.before, o.x) : null, caption: `UK searches where you show in the top 10. ${num(o.pageOne.top3)} in the top 3.` }));
  } else {
    items.push(stat({ value: '–', label: 'Searches on Google page one', caption: o.x ? 'Search Console is not connected.' : 'No GA4 audit yet.', href: h.ga4, linkText: 'GA4' }));
  }
  if (o.x) {
    const total = o.x.totals.now.conv;
    const worth = o.x.goal?.shop ? ` Worth ${money((o.google?.revenue || 0) + (o.x.ai?.now?.revenue || 0), o.x.currency)}.` : worthOf(found(o), o.brand.enquiry_value) ? ` ${worthOf(found(o), o.brand.enquiry_value)}` : '';
    items.push(stat({ value: num(found(o)), label: `${Sales(o)} from search and AI`, about: o.x.goal?.shop ? 'found-shop' : 'found-service', chg: changeWords(found(o), o.x.compare ? found(o, 'before') : null, o.x), caption: total ? `${num(o.google?.conv || 0)} from Google, ${num(o.x.ai?.now?.conv || 0)} from AI assistants, of ${num(total)} in all.${worth}` : 'None recorded in the period.' }));
  } else {
    items.push(stat({ value: '–', label: 'Orders from search and AI', caption: 'No GA4 audit yet.', href: h.ga4, linkText: 'GA4' }));
  }
  return `<section class="ov-sec">${heading('The numbers', 'At a glance')}<dl class="ov-stats">${items.join('')}</dl></section>`;
}

// One figure, big, on a dark band: the share of sales that start with a search or an AI answer.
export function shareWords(p) {
  if (p >= 60) return 'Most of';
  if (p >= 45) return 'About half of';
  if (p >= 36) return 'Over a third of';
  if (p >= 30) return 'About a third of';
  if (p >= 23) return 'About a quarter of';
  if (p >= 15) return 'About one in five of';
  if (p >= 8) return 'About one in ten of';
  return 'A small share of';
}
function spotlightBlock(o) {
  const total = o.x?.totals?.now?.conv || 0;
  const f = found(o) || 0;
  if (!total || !f) return '';
  const p = Math.round((f / total) * 100);
  const tb = o.x.compare ? o.x.totals.before?.conv || 0 : 0;
  const pb = tb ? Math.round((found(o, 'before') / tb) * 100) : null;
  const was = pb == null ? '' : `, ${pb === p ? 'the same as' : pb < p ? 'up from' : 'down from'} ${pb}% ${o.x.compare.kind === 'year' ? 'last year' : 'the period before'}`;
  const when = o.x.compare?.kind === 'year' ? 'last year' : 'the period before';
  const chg = pb == null ? null : { dir: Math.sign(p - pb), cls: p > pb ? 'good' : p < pb ? 'bad' : '', text: pb === p ? `Same as ${when}` : `${pb < p ? 'Up' : 'Down'} from ${pb}% ${when}` };
  return `<section class="ov-band ov-dark ov-spot">
    <div class="ov-giant-wrap">${badge(chg)}<p class="ov-giant" data-count="${p}">${p}%</p></div>
    <div class="ov-copy">
      ${heading(`Where your ${sales(o)} begin`, `${shareWords(p)} your ${sales(o)} start with a search or an AI answer`)}
      <p class="ov-body">${num(f)} of ${num(total)} ${sales(o)} this period${was}.</p>
    </div>
  </section>`;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayLabel = (start, add) => {
  const d = new Date(`${start}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + add);
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
};

// Visits week by week: this period in blue, the one before dotted behind it.
function weekBlock(o) {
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
  const last = now.length - 1;
  const ticks = [...new Set([0, Math.round(last / 3), Math.round((2 * last) / 3), last])].map((i) => `<span>${esc(dayLabel(o.x.period.start, i * 7))}</span>`).join('');
  const was = o.x.compare?.kind === 'year' ? 'the same weeks last year' : 'the weeks before';
  const nowSpan = spanText(o.x.period.start, o.x.period.end);
  const wasSpan = o.x.compare ? spanText(o.x.compare.start, o.x.compare.end) : '';
  return `<section class="ov-sec">
    ${heading('Week by week', 'Visits, week by week', 2, before ? `${nowSpan} against ${was}, ${wasSpan}.` : `Visits each week, ${nowSpan}.`)}
    <div class="ov-chart">
      <p class="ov-key"><span class="now">${esc(nowSpan)}</span>${before ? `<span class="was">${esc(wasSpan)}</span>` : ''}</p>
      <svg viewBox="0 0 1000 210" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">
        <line x1="0" y1="205" x2="1000" y2="205" class="ax"/>
        ${before ? `<polyline points="${pts(before)}" class="was"/>` : ''}
        <polyline points="${pts(now)}" class="now"/>
      </svg>
      <p class="ov-ticks">${ticks}</p>
    </div>
  </section>`;
}

function journeyBlock(o) {
  if (!o.x && !o.ai) return '';
  const shop = o.x?.goal?.shop;
  const x = o.x;
  const cell = (big, small, chg = null, blue = false) => `<td>${chg ? badge(chg) : ''}<b${blue ? ' class="blue"' : ''}>${big}</b>${capLine(null, small)}</td>`;
  const none = (why) => `<td class="ov-quiet">${esc(why)}</td>`;
  const uk = o.search?.uk;
  const g = o.google;
  const a = x?.ai;
  const goal = (now, before, revenue) => cell(num(now), shop ? `Orders, ${money(revenue || 0, x.currency)}` : now === 1 ? 'Enquiry' : 'Enquiries', x?.compare ? changeWords(now, before, x) : null, true);
  const noAudit = 'No GA4 audit yet.';
  // Each cell says which step it is, for the phone, where the table stacks.
  const steps = ['Seen', 'Visited', shop ? 'Bought' : 'Got in touch'];
  const row = (...tds) => tds.map((t, i) => t.replace('<td', `<td data-label="${steps[i]}"`)).join('');
  return `<section class="ov-sec">
    ${heading('The journey', shop ? 'From being seen to buying' : 'From being seen to getting in touch', 2, `Where people see you, how many visit, and how many ${shop ? 'buy' : 'get in touch'}${x?.period ? `. Visits and search from ${periodWords(x)}` : ''}.`)}
    <div class="ov-table"><table>
      <thead><tr><th></th><th>Seen</th><th>Visited</th><th>${shop ? 'Bought' : 'Got in touch'}</th></tr></thead>
      <tbody>
        <tr><th>Google</th>${row(uk ? cell(num(uk.now.impressions), 'Times in UK results', x.compare ? changeWords(uk.now.impressions, uk.before?.impressions, x) : null) : none(x ? 'Search Console not connected.' : noAudit), x ? cell(num(g?.sessions || 0), 'Visits from Google search', x.compare ? changeWords(g?.sessions || 0, g?.before?.sessions || 0, x) : null) : none(noAudit), x ? goal(g?.conv || 0, g?.before?.conv || 0, g?.revenue) : none(noAudit))}</tr>
        <tr><th>AI assistants</th>${row(o.ai ? cell(`${o.ai.me.rate}%`, 'Of ChatGPT answers name you', namedChange(o.ai)) : none('No AI visibility run yet.'), x ? cell(num(a.now.sessions), 'Visits from AI assistants', x.compare ? changeWords(a.now.sessions, a.before?.sessions, x) : null) : none(noAudit), x ? goal(a.now.conv, a.before?.conv ?? 0, a.now.revenue) : none(noAudit))}</tr>
      </tbody></table></div>
    ${countingNote(x) ? `<p class="ga-counting">${esc(countingNote(x))}</p>` : ''}
  </section>`;
}

// A caption under a big number: the up or down arrow as its own block beside the words, so a
// second line wraps under the words and not under the arrow.
function capLine(chg, small) {
  return `<span class="ov-capline"><span>${chg ? `${words(chg, `${chg.text}.`)} ` : ''}${esc(small)}</span></span>`;
}

const tint = (t) => (/^#[0-9a-f]{6}$/i.test(String(t || '')) ? t : '#d8d8d8');


function floorBlock(o, h, media, days) {
  const b = days?.length ? behaviourOf(days) : null;
  const has = b && b.totals.sessions;
  if (!media.page && !has) return '';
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
  const two = has
    ? `<dl class="ov-two">
        <div><dd class="ov-num">${pct(b.totals.rage)}</dd><dt>Visits with a rage click</dt></div>
        ${w ? `<div><dd class="ov-num small">${esc(path(w.url))}</dd><dt>${esc(pageLine(w))}</dt></div>` : `<div><dd class="ov-num">${pct(b.totals.quickback)}</dd><dt>Visits that went straight back</dt></div>`}
      </dl>`
    : '';
  return `<section class="ov-floor">
    ${media.page ? phoneTile(o.brand.name, { ...media.page, alt: `${o.brand.name}'s ${path(media.page.url)} on a phone${media.page.taken_at ? `, ${fmtDate(media.page.taken_at)}` : ''}` }) : ''}
    <div class="ov-copy">
      ${heading('Behaviour', 'On the shop floor', 2, has ? behaviourHeadline(b) : 'Connect Microsoft Clarity to see where people get stuck: rage clicks, dead clicks and quick backs, page by page.')}
      ${two}
      ${link(h.behaviour, has ? 'The pages to look at first' : 'Connect Clarity')}
      ${media.page ? `<p class="ov-floor-cap">In the picture: ${esc(path(media.page.url))}, ${media.page.from === 'ga4' ? 'your most visited landing page after the homepage, in GA4' : 'your busiest page after the homepage, in Clarity'}${media.page.taken_at ? `. Taken ${esc(fmtDate(media.page.taken_at))}` : ''}.</p>` : ''}
    </div>
  </section>`;
}

// The goal agreed with the client (work.js): where they started, where they are and the target,
// in words, with one bar from the start to the target. "Now" is read from the same saved data as
// the number it is measured by, never typed in.
const GOAL_NOW = {
  named: { label: () => 'Named by ChatGPT', pc: true, now: (o) => (o.ai?.n ? o.ai.me.rate : null) },
  pageone: { label: () => 'Searches on Google page one', now: (o) => o.pageOne?.now ?? null },
  found: { label: (o) => `${Sales(o)} from search and AI`, now: (o) => (o.x ? found(o) : null) },
};
export function goalOfOverview(o) {
  const b = o.brand;
  const m = GOAL_NOW[b.goal_metric];
  if (!m || !(b.goal_target > 0)) return null;
  const fmt = (v) => (m.pc ? `${v}%` : num(v));
  const now = m.now(o);
  const start = b.goal_start == null ? null : Number(b.goal_start);
  const target = Number(b.goal_target);
  const base = start == null ? 0 : start;
  const reached = now != null && now >= target;
  const fill = now == null ? 0 : target > base ? Math.max(0, Math.min(1, (now - base) / (target - base))) : reached ? 1 : 0;
  const togo = now == null ? null : Math.max(0, target - now);
  const lines = [];
  if (start != null) lines.push(`Started at ${fmt(start)}${b.goal_start_on ? ` on ${fmtDate(b.goal_start_on, 'long')}` : ''}.`);
  lines.push(now == null ? 'No number yet.' : `Now ${fmt(now)}.`);
  lines.push(`The target is ${fmt(target)}${b.goal_by ? ` by ${fmtDate(b.goal_by, 'long')}` : ''}.`);
  if (now != null) lines.push(reached ? 'Reached.' : `${m.pc ? `${togo} ${togo === 1 ? 'point' : 'points'}` : num(togo)} to go.`);
  return { label: m.label(o), title: b.goal_text || `${m.label(o)}: ${fmt(target)}`, line: lines.join(' '), fill, reached, start: start == null ? null : fmt(start), now: now == null ? null : fmt(now), target: fmt(target) };
}
function goalBlock(o) {
  const g = goalOfOverview(o);
  if (!g) return '';
  return `<section class="ov-sec ov-goal">${heading('The goal', g.title, 2, g.line)}
    <div class="ov-goal-bar" role="img" aria-label="${esc(g.line)}"><span style="width:${Math.round(g.fill * 100)}%"></span></div>
    <p class="ov-goal-ends"><span>${g.start == null ? 'Start' : `Start: ${esc(g.start)}`}</span><span>Measured by: ${esc(g.label)}</span><span>Target: ${esc(g.target)}</span></p>
  </section>`;
}

// Since last issue: what was done, from the work log and from site checks marked fixed. Dated, in
// Anthony's words; nothing here is generated.
export function sinceItems(o, days = 35) {
  const from = new Date(Date.parse(`${o.today}T00:00:00Z`) - days * 86400000).toISOString().slice(0, 10);
  const items = (o.work || []).filter((w) => w.done_on >= from && w.done_on <= o.today).map((w) => ({ on: w.done_on, text: w.text }));
  if (o.checks?.done_on >= from) for (const i of o.checks.fixed || []) items.push({ on: o.checks.done_on, text: `Fixed: ${i.label}` });
  return items.sort((a, b) => (a.on < b.on ? 1 : a.on > b.on ? -1 : 0)).slice(0, 8);
}
function sinceBlock(o) {
  const items = sinceItems(o);
  if (!items.length) return '';
  return `<section class="ov-sec">${heading('Work done', 'Since last issue', 2, 'What has been done on the site and around it in the last five weeks.')}
    <ul class="ov-work">${items.map((i) => `<li><span class="on">${esc(fmtDate(i.on))}</span><span class="tx">${esc(i.text)}</span></li>`).join('')}</ul></section>`;
}

function nextBlock(o, h) {
  const acts = overviewActions(o, h);
  const rows = acts
    .map((a, i) => `<li><span class="n">${String(i + 1).padStart(2, '0')}</span><h3>${a.title}</h3><p>${a.why} ${a.todo}</p>${link(a.where[0], a.where[1])}</li>`)
    .join('');
  return `<section class="ov-sec">${heading('Next steps', 'What to do next', 2, 'The most useful first. Each one links to the detail behind it.')}${rows ? `<ol class="ov-next">${rows}</ol>` : '<p class="ov-quiet">Nothing stands out right now.</p>'}</section>`;
}

function detailBlock(o, h) {
  const items = [
    [h.ai, 'AI visibility', o.ai ? 'Every answer, and who is named instead' : 'Set up the prompts and run the first check'],
    [h.competitors, 'Competitors', o.ai ? `${plural(o.ai.rivals.length, 'competitor')} side by side, and where to get listed` : 'Shows after the first run'],
    [h.ga4, `Visits and ${sales(o)}`, o.x ? 'By source, week by week, and Google positions' : 'Connect GA4 and Search Console'],
    [h.behaviour, 'Behaviour', 'The pages where people get stuck'],
    ...(o.checks && h.checks ? [[h.checks, 'Site checks', `${plural(o.checks.fix.length, 'thing')} to fix, from a walk through the site`]] : []),
  ];
  return `<section class="ov-sec">${heading('The detail', 'Go deeper', 2, 'Every number above has a page behind it.')}<nav class="ov-index" aria-label="The detail">${items.map(([href, t, d]) => `<a href="${esc(href)}"><b>${esc(t)}</b><span>${esc(d)}</span><em>Open${ARROW}</em></a>`).join('')}</nav></section>`;
}

// The back page: when the next update is, how to reach Anthony, where the numbers come from, and
// who the report is for.
export function overviewFooter(o, h, { next = null, days = [] } = {}) {
  const name = o.brand.name;
  const src = [];
  if (o.x) src.push(`${o.search ? 'Google Search Console and ' : ''}Google Analytics 4, ${rangeWords(o.x.period)}`);
  if (o.run) src.push(`AI answers asked on ${fmtDate(String(o.run.started_at).slice(0, 10))}; answers vary from day to day, so read them as a snapshot`);
  if (days?.length) src.push(`Behaviour from Microsoft Clarity, the last ${days.length >= 28 ? 28 : days.length} days`);
  const year = new Date().getUTCFullYear();
  return `<footer class="ov-band ov-dark ov-foot">
    <div class="ov-foot-top">
      <div class="ov-copy">
        ${heading('Next update', next ? fmtDate(next, 'long') : 'With the next review', 2, 'So you can see what moved. Want to talk it through before then?')}
        <p><a class="ov-btn" href="https://anthonyis.uk/contact/">Book a call${ARROW}</a></p>
      </div>
      <div class="ov-copy">
        <span class="ov-eyebrow">Get in touch</span>
        <p class="ov-mail"><a href="mailto:hello@anthonyis.uk">hello@anthonyis.uk</a></p>
        ${src.length ? `<p class="ov-small">Where the numbers come from: ${esc(src.join('. '))}.</p>` : ''}
        ${link(h.ai, 'How this report works')}
      </div>
    </div>
    <div class="ov-foot-end">
      <p class="ov-prepared"><span>Prepared for ${esc(name)}<br>by Anthony Bliss, Anthony is Freelance.</span></p>
      <p class="ov-small right">Private to ${esc(name.replace(/\.$/, ''))}. Please don’t forward this link.<br>${esc(COMPANY.name)}, company no. ${esc(COMPANY.number)}. © ${year}.</p>
    </div>
  </footer>`;
}
const rangeWords = (p) => `${fmtDate(p.start)} to ${fmtDate(p.end)}`;

// media: { cover: image address or null, coverAction: a button to fetch one, phone: phoneFrame's
// screen or null }. days: saved Clarity days, for the shop floor.
// Rewrite the issue's headline: Anthony's words are kept for this issue; a new run or audit gets a
// new draft. Hidden on samples and when there is nothing to write about yet.
const SOURCES = { ai: 'Written from this issue’s numbers. Check it before it goes to the client.', edited: 'Your own words, kept for this issue.', rules: 'Written by the rules: the AI draft isn’t available.' };
export function editBlock(brand, hl, { open = false } = {}) {
  if (!hl || !hl.key || hl.key === '0:0' || brand.sample) return '';
  return `<details class="ov-edit"${open ? ' open' : ''}>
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

export const overviewHrefs = (brand) => ({
  ai: `/admin/brands/${brand.slug}/`,
  competitors: `/admin/brands/${brand.slug}/competitors/`,
  listed: `/admin/brands/${brand.slug}/competitors/#listed`,
  ga4: `/admin/brands/${brand.slug}/ga4/`,
  check: `/admin/brands/${brand.slug}/ga4/#check`,
  behaviour: `/admin/brands/${brand.slug}/behaviour/`,
});

export function overviewTab({ brand, run = null, rows = [], prevRows = null, audit = null, today, hrefs, media = {}, days = [], checks = null, work = [], marks = new Map(), ownPages = '' }) {
  const h = hrefs || {
    ai: `/admin/brands/${brand.slug}/`,
    competitors: `/admin/brands/${brand.slug}/competitors/`,
    listed: `/admin/brands/${brand.slug}/competitors/#listed`,
    ga4: `/admin/brands/${brand.slug}/ga4/`,
    check: `/admin/brands/${brand.slug}/ga4/#check`,
    behaviour: `/admin/brands/${brand.slug}/behaviour/`,
    checks: `/admin/brands/${brand.slug}/walkthrough/`,
  };
  const o = overviewOf({ brand, run, rows, prevRows, audit, today , marks });
  // The latest site walkthrough (walkthrough.js): { working, fix, fixed, broke, done_on }.
  o.checks = checks;
  o.work = work;
  return [heroBlock(o, h, media), numbersBlock(o, h), goalBlock(o), spotlightBlock(o), ownPages, journeyBlock(o), weekBlock(o), o.x ? funnelBlock(o.x) : '', floorBlock(o, h, media, days), sinceBlock(o), nextBlock(o, h), detailBlock(o, h)].join('\n');
}

// The site's light theme, from the Figma design (.insights page): white ground, #111 type and bars,
// blue numbers, Mint Grotesk capitals, Source Serif body, hairlines, 24px margins. Dark bands
// (.ov-dark) flip the colours for the spotlight and the footer. Scoped to body.site.
export const OVERVIEW_CSS = '';
export const SITE_CSS = `
body.site { --desk: #ffffff; --paper: #ffffff; --ink: #111111; --muted: #5c5c5c; --line: #d8d8d8; --box: #f7f7f7; --on-desk: #111111; color-scheme: light; padding: 0; background: #ffffff; }
body.site .bar { max-width: none; margin: 0; padding: 12px 24px; background: #111111; color: #ffffff; text-transform: uppercase; }
body.site .bar a { color: #ffffff; }
body.site .sheet { max-width: none; margin: 0; padding: 0; background: transparent; color: var(--ink); box-shadow: none; }
body.site .sheet > * + * { margin-top: 0; }
body.site .sheet > .mast { margin: 0 24px; padding: 40px 0 32px; }
body.site .sheet > .doc-tabs, body.site .sheet > .tabs-row { margin: 0 24px; }
body.site .sheet > .tools { margin: 80px 24px 40px; }
body.site .busy { background: rgba(255, 255, 255, 0.95); }
body.site .ghost { background: transparent; color: var(--ink); border-color: var(--line); }
.tabs-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; border-bottom: 1px solid var(--line); }
.tabs-row > .doc-tabs { margin: 0; border-bottom: 0; flex: 1 1 auto; min-width: 0; overflow-x: auto; scrollbar-width: none; }
.tabs-row > .aside { flex: none; padding-bottom: 12px; }
body.site .sheet > .ov-edit { margin: 24px 24px 0; }
.ov-edit { border-top: 1px solid var(--line); padding-top: 12px; }
.ov-edit summary { cursor: pointer; font: 500 14px/1.3 var(--display); text-transform: uppercase; }
.ov-edit .form { margin-top: 16px; max-width: 676px; }
.ov-edit .note { margin-top: 8px; font: 400 14px/1.5 var(--serif); color: var(--muted); }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.ov-h1, .ov-h2 { margin: 0; font: 500 38px/1.1 var(--display); text-transform: uppercase; }
.ov-h3 { margin: 0; font: 500 26px/1.15 var(--display); text-transform: uppercase; }
.ov-eyebrow { display: block; margin-bottom: 24px; font: 500 14px/1.3 var(--display); text-transform: none; color: var(--ink); }
.ov-eyebrow::before { content: "+ "; }
.ov-eyebrow::after { content: " +"; }
.ov-body { margin: 24px 0 0; max-width: 676px; font: 400 16px/1.5 var(--serif); color: var(--muted); }
.ov-dark { --ink: #ffffff; --muted: #c9c9c9; --line: #393939; background: #111111; color: #ffffff; }
.ov-band { padding: 120px 24px; }
.ov-hero { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px; align-items: start; padding: 80px 24px 120px; }
.ov-copy { display: flex; flex-direction: column; gap: 24px; }
.ov-stand { margin: 0; font: 400 26px/1.4 var(--serif); color: var(--ink); }
.ov-badges { display: flex; flex-wrap: wrap; gap: 8px; }
.ov-badge { display: inline-flex; align-items: center; gap: 8px; padding: 8px 12px; border: 1px solid var(--line); font: 500 14px/1.2 var(--display); text-transform: uppercase; color: var(--ink); text-decoration: none; }
.ov-badge.soft { border-color: transparent; background: var(--box); padding: 12px 16px; }
.ov-badge .dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
.ov-badge.check { border-color: currentColor; }
.ov-badge.unreliable { background: var(--ink); color: var(--paper, #ffffff); }
a.ov-badge:hover { border-color: var(--ink); }
.ov-sec { margin: 0 24px; padding: 80px 0; border-top: 1px solid var(--line); }
.ov-band + .ov-sec, .ov-floor + .ov-sec { border-top: 0; }
.ov-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 40px; margin: 64px 0 0; }
.ov-stat { display: flex; flex-direction: column; gap: 16px; }
.ov-chg { order: 0; margin: 0; }
.ov-chg .chg-badge-line { margin: 0; }
.ov-num { order: 1; margin: 0; font: 500 80px/1 var(--display); color: var(--blue); overflow-wrap: anywhere; }
.ov-num.none { color: var(--line); }
.ov-num.small { font-size: 32px; line-height: 1.1; text-transform: uppercase; overflow-wrap: anywhere; }
.ov-stat dt { order: 2; font: 500 18px/1.4 var(--display); }
.ov-cap { order: 3; margin: 0; padding-top: 12px; border-top: 1px solid var(--line); font: 500 14px/1.35 var(--display); letter-spacing: 0.02em; color: var(--muted); }
.ov-cap a { color: var(--ink); }
.ov-cap .chg, .ov-table .chg { font-style: normal; font: 500 14px/1.35 var(--display); }
.ov-spot { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px; align-items: end; }
.ov-giant { margin: 0; font: 500 clamp(120px, 19vw, 280px)/0.85 var(--display); letter-spacing: -0.03em; color: var(--blue); }
.ov-spot .ov-body { color: var(--muted); }
.ov-first { margin: 0; padding-top: 24px; border-top: 1px solid var(--line); font: 500 18px/1.35 var(--display); color: var(--ink); }
.ov-first span { display: block; margin-bottom: 8px; font: 500 14px/1.3 var(--display); color: var(--muted); }
.ov-goal-bar { height: 12px; margin-top: 48px; background: var(--box); border: 1px solid var(--line); }
.ov-goal-bar > span { display: block; height: 100%; background: var(--ink); }
.ov-goal-ends { display: flex; justify-content: space-between; gap: 16px; margin: 12px 0 0; font: 500 14px/1.3 var(--display); color: var(--muted); }
.ov-work { list-style: none; margin: 48px 0 0; padding: 0; }
.ov-work li { display: grid; grid-template-columns: 160px minmax(0, 1fr); gap: 16px 40px; padding: 20px 0; border-top: 1px solid var(--line); }
.ov-work .on { font: 500 14px/1.5 var(--display); color: var(--muted); }
.ov-work .tx { font: 400 18px/1.45 var(--serif); }
@media (max-width: 700px) { .ov-work li { grid-template-columns: 1fr; gap: 4px; } .ov-goal-ends span:nth-child(2) { display: none; } }
.ov-next { list-style: none; margin: 64px 0 0; padding: 0; }
.ov-next li { display: grid; grid-template-columns: 120px minmax(0, 1fr) minmax(0, 1fr) auto; gap: 16px 40px; align-items: start; padding: 32px 0; border-top: 1px solid var(--line); }
.ov-next li:first-child { border-top: 0; padding-top: 0; }
.ov-next .n { font: 500 80px/0.9 var(--display); color: var(--blue); }
.ov-next h3 { margin: 0; font: 500 26px/1.15 var(--display); text-transform: uppercase; }
.ov-next p { margin: 0; font: 400 16px/1.5 var(--serif); color: var(--muted); }
.ov-next .ov-link { margin-top: 0; justify-self: end; }
.ov-link { display: inline-flex; align-items: center; gap: 4px; margin-top: 16px; font: 500 14px/1 var(--display); text-transform: uppercase; color: var(--ink); text-decoration: none; }
.ov-link:hover, .ov-index a:hover b { text-decoration: underline; text-underline-offset: 4px; }
.ov-ar { flex: none; }
.ov-table { overflow-x: auto; margin-top: 40px; }
.ov-table table { width: 100%; min-width: 640px; border-collapse: collapse; }
.ov-table thead th { padding: 0 24px 16px 0; text-align: left; font: 500 14px/1.3 var(--display); text-transform: uppercase; color: var(--ink); }
.ov-table tbody th { width: 25%; padding: 32px 24px 32px 0; text-align: left; vertical-align: top; font: 500 26px/1.1 var(--display); text-transform: uppercase; color: var(--ink); border-top: 1px solid var(--line); }
.ov-table td { padding: 32px 24px 32px 0; vertical-align: top; border-top: 1px solid var(--line); }
.ov-table td b { display: block; font: 500 80px/1 var(--display); letter-spacing: -0.01em; }
.ov-table td b.blue { color: var(--blue); }
.ov-table td .ov-capline { display: flex; gap: 10px; align-items: flex-start; margin-top: 12px; font: 400 14px/1.45 var(--serif); color: var(--muted); }
.ov-table td .ov-capline i { font-style: normal; }
.ov-cap { display: flex; gap: 10px; align-items: flex-start; }
.ov-chart { margin-top: 40px; }
.ov-key { display: flex; justify-content: flex-end; gap: 24px; margin: 0; font: 500 14px/1.3 var(--display); }
.ov-key .now { color: var(--blue); }
.ov-key .now::before { content: "— "; }
.ov-key .was::before { content: "··· "; }
.ov-chart svg { display: block; width: 100%; height: 240px; margin-top: 24px; overflow: visible; }
.ov-chart .ax { stroke: var(--line); stroke-width: 1; vector-effect: non-scaling-stroke; }
.ov-chart .now { fill: none; stroke: var(--blue); stroke-width: 2; vector-effect: non-scaling-stroke; }
.ov-chart .was { fill: none; stroke: #111111; stroke-width: 1.25; stroke-dasharray: 2 5; vector-effect: non-scaling-stroke; }
.ov-ticks { display: flex; justify-content: space-between; margin: 24px 0 0; font: 500 14px/1.3 var(--display); text-transform: uppercase; }
.ov-quiet { color: var(--muted); }
.ov-floor { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px; align-items: center; }
.ov-floor > .ov-copy { padding: 80px 24px 80px 0; }
.ov-floor > .ov-copy:only-child { grid-column: 1 / -1; padding-left: 24px; }
.ov-phone { position: relative; margin: 0; aspect-ratio: 1 / 1; overflow: hidden; background: #ffffff; }
.ov-phone-blur { position: absolute; inset: 0; transform: scale(1.25); filter: blur(60px); }
.ov-phone-blur img { width: 100%; height: 100%; object-fit: cover; }
.ov-phone::after { content: ""; position: absolute; inset: 0; background: rgba(255, 255, 255, 0.2); pointer-events: none; }
.ov-screen { position: absolute; bottom: 0; left: 24.5%; right: 24.5%; z-index: 1; aspect-ratio: 216 / 376; overflow: hidden; container-type: size; background: #ffffff; }
.ov-screen img { display: block; width: 100%; height: auto; }
.ov-screen:not(.tall) img { height: 100%; object-fit: cover; object-position: top; }
.ov-screen.tall img { animation: ov-scroll 26s ease-in-out infinite; }
@keyframes ov-scroll { 0%, 8% { transform: translateY(0); } 46%, 54% { transform: translateY(calc(-100% + 100cqh)); } 92%, 100% { transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .ov-screen.tall img { animation: none; } }
.ov-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px; margin: 16px 0 0; }
.ov-two > div { display: flex; flex-direction: column; gap: 16px; }
.ov-two dt { order: 2; padding-top: 12px; border-top: 1px solid var(--line); font: 500 18px/1.4 var(--display); }
.ov-index { display: grid; grid-template-columns: max-content minmax(0, 1fr) auto; column-gap: 40px; margin-top: 40px; border-bottom: 1px solid var(--line); }
.ov-index a { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: center; padding: 24px 0; border-top: 1px solid var(--line); color: var(--ink); text-decoration: none; }
.ov-index b { font: 500 26px/1.1 var(--display); text-transform: uppercase; }
.ov-index span { font: 400 16px/1.5 var(--serif); color: var(--muted); }
.ov-index em { display: inline-flex; align-items: center; gap: 4px; font: 500 14px/1 var(--display); font-style: normal; text-transform: uppercase; color: var(--ink); }
.ov-foot { padding: 80px 24px 0; }
.ov-foot-top { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px; padding-bottom: 80px; }
.ov-foot .ov-copy > .ov-eyebrow { margin: 0; }
.ov-mail { margin: 0; font: 500 26px/1.15 var(--display); text-transform: uppercase; }
.ov-mail a, .ov-foot a { color: var(--ink); text-decoration: none; }
.ov-btn { display: inline-flex; align-items: center; gap: 8px; padding: 14px 16px; background: var(--blue); color: #ffffff !important; font: 500 16px/1 var(--display); text-transform: uppercase; }
.ov-btn:hover { opacity: 0.9; }
.ov-small { margin: 0; font: 400 14px/1.5 var(--serif); color: var(--muted); }
.ov-small.right { text-align: right; }
.ov-foot-end { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px 40px; padding: 24px 0 32px; border-top: 1px solid var(--line); }
.ov-prepared { display: flex; align-items: center; gap: 16px; margin: 0; font: 400 14px/1.5 var(--serif); }
.ov-prepared .logo { height: 34px; color: var(--ink); }
@media (max-width: 1023px) {
  .ov-hero, .ov-floor, .ov-spot, .ov-foot-top { grid-template-columns: 1fr; }
  .ov-hero { padding: 48px 24px 64px; }
  .ov-band { padding: 64px 24px; }
  .ov-sec { padding: 64px 0; }
  .ov-floor > .ov-copy { padding: 40px 24px 64px; }
  .ov-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ov-next li { grid-template-columns: 64px minmax(0, 1fr); }
  .ov-next li > p, .ov-next li > .ov-link { grid-column: 2; justify-self: start; }
  .ov-next .n { font-size: 48px; }
  .ov-num, .ov-table td b { font-size: min(64px, 13vw); }
  .ov-stand { font-size: 22px; }
  .ov-small.right { text-align: left; }
  .tabs-row { flex-wrap: wrap; }
  .ov-index { grid-template-columns: minmax(0, 1fr) auto; }
  .ov-index span { grid-column: 1; grid-row: 2; margin-top: 8px; }
  .ov-index em { grid-column: 2; grid-row: 1 / 3; }
  .tabs-row > .aside { order: -1; width: 100%; padding: 0 0 12px; }
}
@media (max-width: 560px) {
  .ov-stats, .ov-two { grid-template-columns: 1fr; }
  .ov-h1, .ov-h2 { font-size: 28px; }
}

/* ---- The detail tabs in the site style: the same margins, headings, numbers and hairlines as the
   Overview. The dark summary at the top of a tab becomes a full-width dark band. ---- */
body.site .sheet > :not(.mast):not(.doc-tabs):not(.tabs-row):not(.sub-tabs):not(.menu-sheet):not(.ov-hero):not(.ov-band):not(.ov-floor):not(.ov-sec):not(.ov-edit):not(.summary):not(.tools):not(.run-strip) { margin-left: 24px; margin-right: 24px; }
body.site .sheet > .run-strip { margin: 32px 24px 0; }
body.site .sheet > .run-bar { margin-top: 40px; }
body.site .run-bar { padding: 0; background: transparent; border: 0; }
body.site .run-bar .grow { font-size: 16px; }
body.site .run-bar .grow > span { margin-top: 4px; font: 400 14px/1.4 var(--serif); }
/* The detail tabs are white, like the Overview: the old dark band's greys become the site's. */
body.site { --d-soft: #333333; --d-mute: #5c5c5c; --d-line: #d8d8d8; --d-track: #ececec; --d-mid: #8a8a8a; --d-bar: #9a9a9a; }
body.site .summary { margin: 0; padding: 0 24px 80px; background: transparent; color: var(--ink); }
/* AI visibility: who is named most, beside the homepage, as a 50/50 like the shop floor. */
.ai-field .score-list { display: block; margin: 40px 0 0; border-bottom: 1px solid var(--line); }
.ai-field .score-list li { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 72px; gap: 24px; align-items: center; padding: 16px 0; border-top: 1px solid var(--line); font: 500 18px/1.3 var(--display); color: var(--ink); }
.ai-field .score-list li:not(.me) { color: var(--muted); }
.ai-field .score-list .sbar { height: 8px; background: var(--d-track); }
.ai-field .score-list .sbar > span { background: var(--d-bar); }
.ai-field .score-list li.me .sbar > span { background: var(--blue); }
.ai-field .field-shot { margin: 24px 0 0; font: 500 14px/1.4 var(--display); color: var(--muted); }
.ai-field .field-shot button { margin-left: 8px; }
.ai-field + .ov-sec { border-top: 1px solid var(--line); }
.ai-detail { margin-top: 40px !important; }
/* On a phone: the picture, then the list straight under it, with even, tighter spacing. */
@media (max-width: 900px) {
  .ai-field > .ov-copy { padding: 32px 24px 48px; }
  .ai-field .ov-eyebrow { margin-bottom: 16px; }
  .ai-field .score-list, .ai-field .field { margin-top: 24px; }
  .ai-field .score-list li { grid-template-columns: minmax(0, 1fr) 72px; gap: 16px; padding: 14px 0; font-size: 16px; }
  .ai-field .score-list .who { white-space: normal; overflow: visible; }
  .ai-field .score-list .sbar { display: none; }
  .ai-field .ov-body { margin-top: 20px; }
  .ai-field .field-shot { margin-top: 12px; }
}
.ov-hero.tab { padding-bottom: 64px; }
body.site .summary + * { margin-top: 0; }
body.site .summary h2 { font: 500 14px/1.3 var(--display); text-transform: none; }
body.site .summary h2::before { content: "+ "; }
body.site .summary h2::after { content: " +"; }
body.site .eyebrow-d { font-size: 14px; text-transform: none; color: var(--ink); }
body.site .eyebrow-d::before { content: "+ "; }
body.site .eyebrow-d::after { content: " +"; }
body.site .sum-nums .big, body.site .score { color: var(--blue); }
body.site .sum-nums .lbl { font-size: 18px; color: var(--ink); }
body.site .steps .n { font-size: 64px; }
body.site .steps h3 { font-size: 26px; text-transform: uppercase; }
body.site .step-rows dd { font: 400 16px/1.5 var(--serif); }
body.site .ga-headline { font: 400 26px/1.4 var(--serif); }
body.site .summary .ga-when { font: 500 16px/1.3 var(--display); letter-spacing: 0.02em; }
body.site .summary .ga-vs { margin-top: 4px; font-size: 13px; }
body.site .detail-h { margin-top: 80px; padding: 0; font: 500 38px/1.1 var(--display); text-transform: uppercase; }
body.site .detail-h::before { content: "+ Behind the numbers +"; display: block; margin-bottom: 24px; font: 500 14px/1.3 var(--display); text-transform: none; }
body.site .sec { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 40px; margin-top: 0; padding: 80px 0; border-top: 1px solid var(--line); }
body.site .sec.full { display: block; }
body.site .detail-h + * , body.site .detail-h + .sec { border-top: 0; padding-top: 40px; }
body.site .sec h2, body.site .sec.full > h2 { margin: 0 0 40px; font: 500 38px/1.1 var(--display); text-transform: uppercase; }
body.site .sec:not(.full) h2 { margin-bottom: 0; }
body.site .sec > h3, body.site .sub-h { margin: 48px 0 24px; font: 500 26px/1.15 var(--display); text-transform: uppercase; }
body.site .sec-note, body.site .note { font: 400 16px/1.5 var(--serif); letter-spacing: 0; color: var(--muted); }
body.site .sec.full > h2 + .sec-note { margin: -16px 0 32px; }
body.site .ov-table tbody th { font: 500 26px/1.1 var(--display); }
body.site th { padding-bottom: 16px; font: 500 14px/1.3 var(--display); text-transform: uppercase; color: var(--ink); }
body.site td { padding: 16px 24px 16px 0; font: 500 16px/1.35 var(--display); }
body.site td .url, body.site .url { font: 400 13px/1.4 var(--serif); }
body.site .totals { gap: 40px; }
body.site .totals dt { font: 500 18px/1.4 var(--display); color: var(--ink); }
body.site .totals dd { margin-top: 12px; font-size: 64px; color: var(--blue); text-transform: none; }
body.site .totals p { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line); font: 500 14px/1.35 var(--display); }
body.site .gap-row { gap: 40px; }
body.site .gap-row > div { padding: 0; background: transparent; }
body.site .gap-row .k { order: 2; padding-top: 12px; font: 500 18px/1.4 var(--display); color: var(--ink); }
body.site .gap-row .v { order: 1; font-size: 64px; color: var(--blue); }
body.site .gap-row .small { order: 3; font: 400 14px/1.45 var(--serif); }
body.site .found { gap: 40px; }
body.site .found-card, body.site .band, body.site .tchart, body.site .excerpts li { padding: 0; background: transparent; }
body.site .found-card { padding-top: 16px; border-top: 1px solid var(--line); }
body.site .found-card .big { font-size: 64px; color: var(--blue); }
body.site .band { padding-top: 12px; border-top: 1px solid var(--line); }
body.site .band .big { font-size: 48px; }
body.site .tchart { padding-top: 16px; border-top: 1px solid var(--line); }
body.site .tchart .was { stroke: #111111; stroke-width: 1.25; stroke-dasharray: 2 5; }
body.site .tchart text { font-size: 12px; }
body.site .ga-card { padding: 24px 0 0; background: transparent; border-top: 1px solid #393939; }
body.site .ga-card.lead { border-top-color: var(--blue); }
body.site .ga-card .big { font-size: 64px; }
body.site .new-audit { padding: 32px 0; background: transparent; border-top: 1px solid var(--line); }
body.site details.ga-more { margin-top: 0; border-top: 1px solid var(--line); }
body.site details.ga-more > summary { padding: 40px 0; font-size: 38px; line-height: 1.1; }
body.site .method { padding: 80px 0; }
body.site .method h2 { font-size: 26px; }
body.site .fine, body.site .fine p { font: 400 14px/1.5 var(--serif); letter-spacing: 0; color: var(--muted); }
body.site .empty { padding: 80px 0; font: 400 18px/1.5 var(--serif); }
body.site .answer-q { font-size: 38px; }
body.site .answer-text { font: 400 17px/1.6 var(--serif); }
body.site .placeholder { padding: 40px 0; background: transparent; border-top: 1px solid var(--line); }
body.site .totals > div { display: flex; flex-direction: column; padding: 0; background: transparent; }
body.site .totals dd { order: 1; margin-top: 0; }
body.site .totals dt { order: 2; margin-top: 16px; }
body.site .totals p { order: 3; }
body.site .steps li { grid-template-columns: 112px minmax(0, 1fr); }
body.site .rcard, body.site .desc-card, body.site .site-card { padding: 24px 0 0; background: transparent; border-top: 1px solid var(--line); }
body.site .desc-card.me, body.site .desc-card.you { border: 0; border-top: 2px solid var(--blue); outline: 0; }
body.site .bh-body .n { font: 500 64px/0.9 var(--display); }
body.site .bh-body h3 { margin-top: 16px; font-size: 26px; text-transform: uppercase; }
/* Changes are tags (tone.js): solid for good news, outlined for bad, grey for no change. Blue stays the brand accent only. */
body.site .sum-nums .verdict.ahead, body.site .sum-score .verdict.ahead { border-color: var(--blue); }
body.site .sum-nums .verdict.close, body.site .sum-score .verdict.close { border-color: #8a8a8a; }
body.site .sum-nums .verdict.behind, body.site .sum-score .verdict.behind { border-color: var(--line); }
body.site .h2h td.beat { color: var(--ink); background: var(--box); }
html:has(body.site) { background: #ffffff; }
/* Plain pages (clients, all runs, settings, samples, sign in): full width with the page margin,
   and the spacing between blocks they had before. */
body.site.plain .sheet { padding-bottom: 40px; }
body.site.plain .sheet > * + * { margin-top: 40px; }
body.site.plain .sheet > .tools { margin-top: auto; }
body.site.plain .sheet > * { min-width: 0; }
@media (max-width: 900px) { body.site.plain .sheet > * + * { margin-top: 24px; } }

/* ---- QA round, 29 November 2026 ---- */
/* The menu stays at the top as the page scrolls; the second row is a light grey band. */
body.site .sheet > .tabs-row { position: sticky; top: 0; z-index: 40; background: #ffffff; }
body.site .sheet > .sub-tabs { margin: 0; padding: 16px 24px; background: var(--box); }
/* Every page opens the same way, the copy sitting on the heading's baseline. */
.ov-hero.tab { align-items: end; }
.ov-hero.tab .ov-small { margin: 0; }
/* Change badges are square, and a row with no changes keeps no empty space for them. */
body.site .chg-badge { border-radius: 0; }
.ov-stats:not(:has(.chg-badge)) .ov-chg, .rcards:not(:has(.chg-badge)) .chg-badge-line { display: none; }
/* A row of headline numbers shares its lines, so a label on two lines keeps every hairline level. */
.ov-stat { display: grid; grid-row: span 4; grid-template-rows: subgrid; row-gap: 16px; align-content: start; }
.ov-stats:not(:has(.chg-badge)) .ov-stat { grid-row: span 3; }
.ov-stats:has(.ov-cap-note) .ov-stat { grid-row: span 5; }
.ov-stats:not(:has(.chg-badge)):has(.ov-cap-note) .ov-stat { grid-row: span 4; }
/* "About this number" always sits at the right of its label or heading. */
.ov-stat dt > .info, .ov-h2 > .info, body.site .sec h2 > .info, body.site .sec.full > h2 > .info { float: right; margin: 6px 0 0 16px; }
/* Big numbers in tables are blue, like every other big number. */
.ov-table td b { color: var(--blue); }
/* The Overview's next steps: one set of columns for every row, so the headings all line up. */
.ov-next { display: grid; grid-template-columns: 120px minmax(0, 1fr) minmax(0, 1fr) auto; column-gap: 40px; }
.ov-next li { grid-column: 1 / -1; grid-template-columns: subgrid; }
/* An assistant's next steps: a real heading, the wins under a small one, shorter lines, more air. */
body.site .summary h2.ov-h2 { margin: 0; font: 500 38px/1.1 var(--display); text-transform: uppercase; }
body.site .summary h2.ov-h2::before, body.site .summary h2.ov-h2::after { content: none; }
body.site .sum-next .steps { margin-top: 48px; }
body.site .steps li { padding: 40px 0; }
body.site .steps li:last-child { border-bottom: 0; }
body.site .steps .step { max-width: 880px; }
body.site .sum-wins { padding-top: 64px; }
body.site .sum-wins .wins-h { margin: 0 0 8px; font: 500 26px/1.15 var(--display); text-transform: uppercase; color: var(--ink); }
body.site .steps.wins li { padding: 24px 0; align-items: center; }
body.site .steps.wins .n { font-size: 38px; }
/* Found in AI: the numbers first, the note under them. */
.ai-all .ov-stats { margin-top: 0; }
.ai-all .ov-body { margin-top: 48px; }
/* Who is named most: your own row and its number in blue, with a small "you" mark. */
.ai-field .score-list li.me, .ai-field .score-list li.me .pts { color: var(--blue); }
.ai-field .score-list .who small, .field .nm small { margin-left: 8px; padding: 2px 6px; border: 1px solid var(--blue); font: 500 11px/1.2 var(--display); text-transform: uppercase; letter-spacing: 0.04em; color: var(--ink); vertical-align: middle; }
/* The homepage peeks a little way down the page and back, like the recordings on the site. */
.ov-screen.tall img { animation: ov-peek 12s cubic-bezier(0.65, 0, 0.35, 1) infinite; }
@keyframes ov-peek { 0%, 4% { transform: translateY(0); } 42%, 52% { transform: translateY(max(calc(-100% + 100cqh), -90cqh)); } 92%, 100% { transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .ov-screen.tall img { animation: none; } }
/* Visits: the funnel takes half the width, like the blocks below it. */
body.site .fn .changed-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
body.site .sec > p + .table-wrap, body.site .sec > .sec-note + .table-wrap { margin-top: 24px; }
body.site .ga-ai .ov-stats { margin-top: 48px; }
body.site .ga-check { display: flex; align-items: center; }
/* When GA4 started counting differently: said beside the numbers, in the muted small type. */
body.site .ov-hero.tab .ga-counting { margin-top: 12px; max-width: 560px; }
.ga-counting { margin: 12px 0 0; font: 400 14px/1.5 var(--serif); color: var(--muted); }
body.site details.ga-more > summary { margin: 40px 0 0; padding: 32px 24px; background: var(--box); font-size: 26px; }
body.site details.ga-more > summary::before { content: '+'; display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border: 1px solid var(--ink); font-size: 22px; }
body.site details.ga-more[open] > summary::before { content: '−'; }
body.site details.ga-more > summary small { flex-basis: 100%; padding-left: 52px; }
/* Found on Google: room in the bands, figures right-aligned, the same size as the table above. */
body.site .band > * + * { margin-top: 12px; }
body.site td.r { text-align: right; }
body.site td:last-child, body.site th:last-child { padding-right: 0; }
body.site td.r .tag { display: flex; justify-content: flex-end; margin: 4px 0 0; }
body.site .movers li { padding: 14px 0; font: 500 16px/1.35 var(--display); }
.dist-row { grid-template-columns: 150px minmax(0, 1fr) 56px; }
/* Competitors: group names in sentence case, a key for the shading, page addresses under their names, and cards read number, name, detail. */
body.site .h2h thead th { text-transform: none; font: 500 14px/1.3 var(--display); }
.h2h-key { display: flex; align-items: center; gap: 10px; margin: 16px 0 0; font: 400 14px/1.5 var(--serif); color: var(--muted); }
.h2h-key .sw { flex: none; width: 16px; height: 16px; background: var(--box); border: 1px solid var(--line); }
td .pg { display: grid; grid-template-columns: 32px minmax(0, 1fr); align-items: start; }
td .pg .url { display: block; margin-top: 4px; }
body.site .rcard { padding-top: 0; border-top: 0; }
body.site .rcard .big { margin: 0; }
body.site .rcard .lbl { margin-top: 12px; font: 500 18px/1.3 var(--display); letter-spacing: 0; text-transform: none; }
body.site .rcard .rc-more { margin-top: 24px; padding-top: 12px; border-top: 1px solid var(--line); }

/* ---- QA round 2, 30 November 2026 ---- */
/* The tabs run edge to edge, so the sticky menu covers the whole width. A grey sub-menu is line enough. */
body.site .sheet > .tabs-row { margin: 0; padding: 0 24px; }
body.site .sheet > .tabs-row:has(+ .sub-tabs) { border-bottom: 0; }
/* The journey: captions in full ink, and more room above each row's line. */
.ov-table td .ov-capline { color: var(--ink); }
.ov-table tbody th, .ov-table td { padding-top: 40px; }
/* "About this number" sits at the top right of its label, however many lines the label runs to. */
.ov-stat dt, body.site .ga-card .lbl { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.ov-stat dt > .info, body.site .ga-card .lbl > .info { float: none; flex: none; margin: 2px 0 0; }
/* GA4 cards read like every other block of numbers: room under the label, every figure blue. */
body.site .ga-card .lbl + * { margin-top: 16px; }
body.site .ga-card .big { color: var(--blue); }
/* "90 of 90": the "of" is small and the pair stays on one line. */
.ov-num .of-pair { white-space: nowrap; }
.ov-num .of-pair small { font-size: 0.4em; letter-spacing: 0; }
/* An assistant's page: the numbers sit close under their heading, with room before the next section. */
body.site .ai-detail { padding: 0 0 80px; }
/* How to read it: a readable line length. */
body.site .summary .sum-note { max-width: 880px; }
/* Show the detail: a grey band across the whole width, no line above it. */
body.site details.ga-more { border-top: 0; }
body.site details.ga-more > summary { margin: 40px -24px 0; padding: 32px 24px; }
/* A rival with no screenshot yet: their name in the frame, not a blank phone. */
.ov-phone-none { background: var(--box); }
.ov-phone-none::after { content: none; }
.ov-none { display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 8px; height: 100%; padding: 16px; background: #ffffff; border: 1px solid var(--line); text-align: center; }
.ov-none strong { font: 500 22px/1.15 var(--display); text-transform: uppercase; color: var(--ink); }
.ov-none span { font: 400 14px/1.4 var(--serif); color: var(--muted); overflow-wrap: anywhere; }
/* The footer: "prepared for" on two rows beside the logo, and a smaller logo on a phone. */
@media (max-width: 900px) { .ov-prepared { gap: 12px; } .ov-prepared .logo { height: 24px; } .ov-small.right { text-align: left; } }

/* ---- QA round 3, 30 November 2026 ---- */
/* Reading text never runs wider than half the page, as on anthonyis.uk (676px at 1440). */
body.site :is(.sec-note, .sec > p, .ov-body, .ga-headline, .answer-text, .fine p, .empty, .step-rows dd), body.site .summary .sum-note { max-width: 676px; }
/* GA4 cards and the closest competitors: the same gaps as every other row of numbers, figures in blue. */
body.site .ga-cards { gap: 40px; }
body.site .rcards { gap: 56px 40px; }
body.site .rcard .big { color: var(--blue); }
/* Their sites: room between the name, each check, the date and the form. */
body.site .site-card .lbl + .checks { margin-top: 16px; }
body.site .checks li + li { margin-top: 8px; }
body.site .site-card .when { margin-top: 16px; }
body.site .site-form { margin-top: 24px; }
/* Show the detail: a solid black button. */
body.site details.ga-more > summary::before { background: var(--ink); border-color: var(--ink); color: #ffffff; }

/* ---- QA round 4, 30 November 2026 ---- */
/* The menu row: the date and the links share the same centre line, with even room above and below. */
body.site .tabs-row { align-items: center; }
body.site .tabs-row > .aside { padding: 8px 0; }
/* A grey second row is line enough under the menu. */
body.site .sheet:has(> .sub-tabs) > .tabs-row { border-bottom: 0; }
/* Every page opens with its heading and copy lined up at the top. */
.ov-hero.tab { align-items: start; }
/* Who is named most: the picture already separates it from the next section. */
.ai-field + .ov-sec { border-top: 0; }
/* Question by question: each band's heading stays in view under the sticky menu while its list scrolls. */
@media (min-width: 761px) { .ai-qs .qs-head { position: sticky; top: 96px; align-self: start; } }
/* The detail: a line and the same room above it as every section below. */
body.site .detail-h { margin-top: 0; padding-top: 80px; border-top: 1px solid var(--line); }
/* What to do next: number, heading, then Why, Do and Measure in the right half, on the same
   centre line as the sections above. Where you win uses the same columns and number size. */
body.site .steps.wins .n { font-size: 64px; }
@media (min-width: 1024px) {
  body.site .steps li { grid-template-columns: 112px minmax(0, 1fr) calc(50% - 12px); column-gap: 24px; }
  body.site .steps .step { display: contents; }
  body.site .steps .step h3 { grid-column: 2; margin: 0; }
  body.site .steps .step .step-rows { grid-column: 3; margin: 0; }
  body.site .steps .step .step-rows > div:first-child { padding-top: 0; border-top: 0; }
  body.site .steps.wins .win { grid-column: 2 / -1; }
}
/* Closest competitors: bigger figures, the % blue as well. */
body.site .rcard .big { font-size: 80px; }
body.site .rcard .big small { font-size: 1em; color: inherit; }
/* The Overview opens with the homepage: copy on the left, the phone running to the right edge. */
.ov-hero.with-phone { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 40px; align-items: center; padding: 0; }
.ov-hero.with-phone > .ov-copy { padding: 80px 0 80px 24px; }
.ov-hero.with-phone > .ov-phone { margin: 0; }
/* Cited pages: the address sits under the page title, not under the number. */
td .pg .n { font: 500 14px/1.5 var(--display); color: var(--muted); }

/* ---- QA round 5, 30 November 2026 ---- */
/* The menu row: the current page's underline sits on the row's line; a soft shadow only once the
   row is stuck to the top (it starts as the masthead scrolls away; no script). */
body.site .tabs-row > .doc-tabs { align-self: stretch; align-items: stretch; }
body.site .tabs-row > .doc-tabs > a { display: flex; align-items: center; }
body.site .tabs-row > .aside { align-self: center; }
body.site .sheet { timeline-scope: --mast; }
body.site .sheet > .mast { view-timeline: --mast block; }
@keyframes stuck { from { box-shadow: none; } to { box-shadow: 0 6px 16px rgba(17, 17, 17, 0.08); } }
@supports (animation-timeline: view()) {
  body.site .sheet > .tabs-row { animation: stuck linear both; animation-timeline: --mast; animation-range: exit 80% exit 100%; }
}
/* The Overview opens with the same room above it as between the logo and the menu. */
.ov-hero.with-phone { padding-top: 32px; align-items: start; }
.ov-hero.with-phone > .ov-copy { padding: 0 0 80px 24px; }
/* What to do next: Why, Do and Measure in ink and a size up; Where you win set apart from its line,
   its wins the size of the labels under the numbers. */
body.site .step-rows dt { font-size: 14px; color: var(--ink); }
body.site .sum-wins .wins-h { margin-bottom: 32px; }
body.site .steps.wins .win { font-size: 18px; line-height: 1.4; }
/* A note only Anthony sees (taken out of the client's pages), boxed and labelled so it doesn't
   read as part of the page. */
.owner-note { max-width: 676px; margin: 24px 0 0; padding: 16px 20px; background: var(--box); font: 400 15px/1.5 var(--serif); color: var(--ink); }
.owner-note::before { content: 'Only you see this'; display: block; margin-bottom: 6px; font: 500 12px/1.2 var(--display); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
@media (max-width: 1023px) {
  .ov-hero.with-phone > .ov-copy { padding: 0 24px 48px; }
  .ov-next { grid-template-columns: 64px minmax(0, 1fr); }
  body.site .rcard .big { font-size: 56px; }
  body.site .tabs-row > .aside { padding: 12px 0 0; }
  .ov-hero.with-phone { grid-template-columns: 1fr; gap: 0; }
  .ov-hero.with-phone > .ov-copy { padding: 48px 24px; }
}
@media (max-width: 900px) {
  body.site .sec h2, body.site .sec.full > h2, body.site .detail-h, body.site .summary h2.ov-h2 { font-size: 28px; }
  body.site .sec > h3, body.site .sub-h { font-size: 22px; }
  body.site .fn .changed-2 { grid-template-columns: 1fr; }
  body.site details.ga-more > summary { padding: 24px 16px; font-size: 20px; }
  body.site details.ga-more > summary small { padding-left: 0; }
  .dist-row { grid-template-columns: 110px minmax(0, 1fr) 48px; }
}
/* The first section under the tabs (or the run bar) needs no line of its own: the tabs have one. */
body.site .sheet > :is(.sub-tabs, .run-bar, .run-strip) + .sec { border-top: 0; padding-top: 40px; }
body.site .table-wrap { overflow-x: auto; }
body.site { min-height: 100vh; display: flex; flex-direction: column; }
/* Short pages: the buttons and the footer sit at the bottom of the screen, not halfway up. */
body.site .sheet { flex: 1 0 auto; display: flex; flex-direction: column; width: 100%; }
body.site .sheet > .tools { margin-top: auto; padding-top: 80px; }
body.site .sheet > .ov-foot { margin-top: auto; }
body.site .sheet > .tools + .ov-foot { margin-top: 0; }
body.site .sheet > .sub-tabs + :not(.ov-hero):not(.run-strip):not(.summary), body.site .sheet > .run-strip + :not(.ov-hero):not(.summary) { margin-top: 40px; }
@media (max-width: 1023px) {
  body.site .sec { grid-template-columns: 1fr; gap: 24px; padding: 64px 0; }
  body.site .sec h2, body.site .detail-h, body.site details.ga-more > summary { font-size: 28px; }
  body.site .summary { padding: 48px 24px; }
  body.site .totals dd, body.site .gap-row .v, body.site .found-card .big, body.site .ga-card .big { font-size: 48px; }
  body.site .steps .n { font-size: 40px; }
  body.site .summary .sum-nums .big { font-size: 48px; }
  body.site .ga-headline, body.site .ov-stand { font-size: 22px; }
  body.site .steps li { grid-template-columns: 56px minmax(0, 1fr); }
}

/* ---- QA round 6, 30 November 2026 ---- */
/* The Overview's opening copy starts lower than the phone beside it. */
.ov-hero.with-phone > .ov-copy { padding-top: 64px; }
/* At a glance: the numbers sit as close under the heading as the other sections' content. */
.ov-sec > .ov-stats { margin-top: 40px; }
/* The journey: the change badge under each number and its words. */
.ov-table td .chg-badge-line { margin: 0 0 16px; }
/* What to do next has a line above it, as the section under it does. */
.ov-floor + .ov-sec { border-top: 1px solid var(--line); }
/* The detail opens straight into its first section, without a line under the grey bar. */
body.site details.ga-more > summary + .sec, body.site details.ga-more > summary + * > .sec:first-child { border-top: 0; }
/* Behaviour: the link out to Clarity, in capitals with the arrow pointing off the site. */
body.site .ga-head > .ov-link.out { margin-top: 0; }
body.site .summary .ga-head { margin-bottom: 40px; }
/* Bars and charts ease in (the script in pages.js adds grow-in, then grown as each comes into view). */
html.grow-in :is(.sbar > span, .sbar2 > span, .ibar > span, .meter > span, .div .pos > span, .div .one > span, .stack, .ov-goal-bar > span) { transform: scaleX(0); transform-origin: left center; transition: transform 1.2s cubic-bezier(0.45, 0, 0.25, 1); }
html.grow-in .div .neg > span { transform: scaleX(0); transform-origin: right center; transition: transform 1.2s cubic-bezier(0.45, 0, 0.25, 1); }
html.grow-in :is(.tchart, .ov-chart) svg { clip-path: inset(0 100% 0 0); transition: clip-path 1.8s cubic-bezier(0.45, 0, 0.25, 1); }
html.grow-in .grown { transform: none; }
html.grow-in svg.grown { clip-path: inset(0 0 0 0); }
@media print { html.grow-in * { transform: none !important; clip-path: none !important; } }

/* ---- QA round 7, 30 November 2026 ---- */
/* Grown bars and charts: as specific as the rules that hid them, so every one comes in. */
html.grow-in :is(.sbar > span, .sbar2 > span, .ibar > span, .meter > span, .div .pos > span, .div .neg > span, .div .one > span, .stack, .ov-goal-bar > span).grown { transform: none; }
html.grow-in :is(.tchart, .ov-chart) svg.grown { clip-path: inset(0 0 0 0); }
/* A change upwards reads in ink, white on black. */
body .chg-badge:has(> svg.g.up) { background: var(--ink); color: #ffffff; }
body .chg-badge:has(> svg.g.up) * { color: inherit; }
/* The section tabs a size down. */
body.site .doc-tabs > a { font-size: 16px; }
/* An answer's question has no line under it. */
body.site h2.answer-q + .sec { border-top: 0; }
@media (max-width: 900px) {
  /* The tabs scroll sideways; no extra menu button, so the row is the same height on every page. */
  body.site .doc-tabs .menu-btn { display: none !important; }
  body.site .doc-tabs > a { flex: none; font-size: 15px; }
  /* The journey stacks: each source, then its three steps, each labelled. */
  .ov-table { overflow: visible; }
  .ov-table table { min-width: 0; }
  .ov-table thead { display: none; }
  .ov-table tr, .ov-table tbody th, .ov-table td { display: block; width: auto; }
  .ov-table tbody th { padding: 40px 0 8px; }
  .ov-table td { padding: 20px 0; border-top: 0; }
  .ov-table td + td { border-top: 1px solid var(--line); }
  .ov-table td::before { content: attr(data-label); display: block; margin-bottom: 8px; font: 500 13px/1.2 var(--display); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
  /* Numbered lists: the number above its words, so neither runs into the other. */
  body.site .steps li { grid-template-columns: 1fr; gap: 8px; }
}

/* ---- QA round 8, 1 December 2026 ---- */
/* The grey second row stays under the menu as the page scrolls (--nav-h and --stick are set by the
   page script from the rows' real heights). */
body.site .sheet > .sub-tabs { position: sticky; top: var(--nav-h, 0px); z-index: 39; }
/* On the dark spotlight, a change upwards is black on white. */
body .ov-dark .chg-badge:has(> svg.g.up) { background: #ffffff; color: #111111; }
/* A headline number's link: its own arrow, right aligned and level with the top of the caption. */
.ov-cap:has(> .ov-cap-link) { justify-content: space-between; gap: 24px; }
.ov-cap-link { flex: none; display: inline-flex; align-items: center; gap: 4px; font: 500 14px/1.35 var(--display); text-transform: uppercase; color: var(--ink); text-decoration: none; white-space: nowrap; }
.ov-cap-link .ov-ar { width: 14px; height: 14px; }
@media (max-width: 900px) {
  /* The journey on a phone: each step's change badge above its number, as in the numbers at a glance. */
  .ov-table td:not(.ov-quiet) { display: flex; flex-direction: column; align-items: flex-start; }
  .ov-table td::before { order: -2; }
  .ov-table td .chg-badge-line { order: -1; margin: 0 0 12px; }
  /* Where to get listed: each page on its own, then who is named and the two counts, labelled. */
  body.site .listed-table { min-width: 0; }
  .listed-table thead { display: none; }
  .listed-table tbody tr { display: grid; grid-template-columns: 1fr 1fr; column-gap: 16px; padding: 20px 0; border-bottom: 1px solid var(--line); }
  .listed-table tbody td { display: block; padding: 0; border: 0; text-align: left !important; }
  .listed-table tbody td:first-child, .listed-table tbody td:nth-child(2) { grid-column: 1 / -1; }
  .listed-table tbody td + td { margin-top: 12px; }
  .listed-table tbody td[data-label]::before { content: attr(data-label); display: block; margin-bottom: 4px; font: 500 12px/1.2 var(--display); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
  .listed-table tbody td:first-child .pg { grid-template-columns: 24px minmax(0, 1fr); }
}

/* ---- QA round 10, 2 December 2026 ---- */
/* The data check badge is a button opening its panel: no button chrome. */
button.ov-badge { background: transparent; cursor: pointer; }
button.ov-badge:hover { background: var(--box); }
.info-steps .n { white-space: nowrap; }
/* ---- QA round 9, 1 December 2026 ---- */
/* Big screens, as on anthonyis.uk: past 2560px the page margin grows so the content stops at
   2512px and centres, while bands, the bars and the shop floor picture keep running to the edges. */
@media (min-width: 2560px) {
  body.site { --pm: calc((100vw - 2560px) / 2 + 24px); }
  body.site :is(.bar, .sheet > .tabs-row, .sheet > .sub-tabs, .ov-band, .ov-hero:not(.with-phone), .summary) { padding-left: var(--pm); padding-right: var(--pm); }
  body.site .sheet > :is(.ov-sec, .sec, .ga-more, .tools, .ov-stats, h1, h2, .mast, .doc-tabs, p, .runs-client, .run-strip, .ov-edit) { margin-left: var(--pm); margin-right: var(--pm); }
  body.site .sheet > :not(.mast):not(.doc-tabs):not(.tabs-row):not(.sub-tabs):not(.menu-sheet):not(.ov-hero):not(.ov-band):not(.ov-floor):not(.ov-sec):not(.ov-edit):not(.summary):not(.tools):not(.run-strip) { margin-left: var(--pm); margin-right: var(--pm); }
  .ov-floor > .ov-copy { padding-right: var(--pm); }
  .ov-floor > .ov-copy:only-child { padding-left: var(--pm); }
  .ov-hero.with-phone > .ov-copy { padding-left: var(--pm); }
}
/* A headline number's note (the question list changed) on its own line under the caption. */
.ov-cap-note { order: 4; margin: 8px 0 0; font: 400 13px/1.45 var(--serif); color: var(--muted); }
/* The shop floor: a caption at the foot of the picture, saying which page it is and why. */
.ov-floor > .ov-copy:has(> .ov-floor-cap) { align-self: stretch; display: flex; flex-direction: column; justify-content: center; padding-bottom: 0; }
.ov-floor > .ov-copy:has(> .ov-floor-cap) > :first-child { margin-top: auto; }
.ov-floor-cap { margin: auto 0 0; padding: 16px 0 24px; border-top: 1px solid var(--line); font: 400 14px/1.45 var(--serif); color: var(--muted); }
@media (max-width: 1023px) { .ov-floor-cap { margin-top: 40px; } .ov-floor > .ov-copy:has(> .ov-floor-cap) { padding-bottom: 40px; } }
/* GA4: the period, big and plain. */
.ga-period { margin: 0; font: 400 14px/1.5 var(--serif); color: var(--muted); }
.ga-period b { display: block; margin-bottom: 8px; font: 500 40px/1 var(--display); text-transform: uppercase; color: var(--ink); }
/* Where you win: a readable line length. */
body.site .steps.wins .win { max-width: 676px; }
`;
