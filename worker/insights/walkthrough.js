// The site walkthrough: a dated checklist Anthony fills in by walking the client's site, as a
// customer would, on a phone. Each check is working, to fix, or doesn't apply, with a short note of
// what he saw. No scores: the comparison is what's been fixed since the last walkthrough, and what
// has newly broken. A shop and a service get different lists.
import { esc, fmtDate } from '../docs/shared.js';
import { db, now } from './db.js';
import { tabHero } from './hero.js';

export const CHECKS = {
  shop: [
    ['first-screen', 'The first screen says what you sell and who for'],
    ['add-to-basket', 'Add to basket is in view on a phone product page'],
    ['price-stock', 'Price, stock and delivery are clear on the product page'],
    ['reviews', 'Reviews show on product pages'],
    ['delivery', 'Delivery costs and times are clear before checkout'],
    ['threshold', 'The free delivery threshold is the same everywhere'],
    ['returns', 'Returns are clear and easy to find'],
    ['express', 'Express checkout (Apple Pay, Shop Pay, PayPal)'],
    ['pay-later', 'Pay later (Klarna or similar) shown where it helps'],
    ['search', 'Search finds products by name and by type'],
    ['currency', 'Currency and country are easy to change, for overseas buyers'],
    ['duties', 'Customs and duties explained for overseas buyers'],
    ['contact', 'Contact: email, phone or chat is easy to find'],
    ['speed', 'Pages load quickly on a phone'],
  ],
  service: [
    ['first-screen', 'The first screen says what you do and who for'],
    ['enquire', 'The enquiry button is in view on every page'],
    ['form', 'The enquiry form is short and works on a phone'],
    ['reply', 'It says how soon you reply'],
    ['contact', 'Phone and email are easy to find'],
    ['proof', 'Reviews, case studies or client logos sit near the enquiry'],
    ['prices', 'Prices, or a starting price, are shown'],
    ['area', 'Where you work, or who you work with, is clear'],
    ['process', 'What happens after an enquiry is explained'],
    ['speed', 'Pages load quickly on a phone'],
  ],
};
export const STATUS = { working: 'Working', fix: 'To fix', na: "Doesn't apply" };

const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const parse = (t, d) => {
  try {
    return JSON.parse(t);
  } catch {
    return d;
  }
};

export async function walkthroughs(env, brandId) {
  const { results } = await db(env).prepare(`SELECT * FROM walkthroughs WHERE brand_id = ? ORDER BY done_on DESC, id DESC LIMIT 24`).bind(brandId).all();
  return results.map((w) => ({ ...w, items: parse(w.items, []) }));
}

// The list for this client: shop or service, plus any extra checks saved before.
function listFor(shop, last) {
  const base = CHECKS[shop ? 'shop' : 'service'].map(([key, label]) => ({ key, label }));
  const extra = (last?.items || []).filter((i) => i.extra && !base.some((b) => b.key === i.key)).map((i) => ({ key: i.key, label: i.label, extra: true }));
  return [...base, ...extra];
}

// Save from the form: fields s_<key> (status), n_<key> (note), done_on, extra (one per line, to fix).
export async function saveWalkthrough(env, brand, f, shop) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(f.done_on || '')) ? f.done_on : now().slice(0, 10);
  const all = await walkthroughs(env, brand.id);
  const id = Number(f.id) || 0;
  const editing = id ? all.find((w) => w.id === id) : null;
  const list = listFor(shop, editing || all[0]);
  const items = list
    .map((c) => ({ key: c.key, label: c.label, status: STATUS[f[`s_${c.key}`]] ? f[`s_${c.key}`] : 'na', note: clip(f[`n_${c.key}`], 300), ...(c.extra ? { extra: true } : {}) }));
  for (const line of String(f.extra || '').split(/\r?\n/).map((l) => clip(l, 120)).filter(Boolean).slice(0, 12)) {
    const key = `x-${line.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)}`;
    if (!items.some((i) => i.key === key)) items.push({ key, label: line, status: 'fix', note: '', extra: true });
  }
  const at = now();
  if (editing) {
    await db(env).prepare(`UPDATE walkthroughs SET done_on = ?, items = ?, updated_at = ? WHERE id = ?`).bind(day, JSON.stringify(items), at, editing.id).run();
    return editing.id;
  }
  const row = await db(env).prepare(`INSERT INTO walkthroughs (brand_id, done_on, items, created_at, updated_at) VALUES (?, ?, ?, ?, ?) RETURNING id`).bind(brand.id, day, JSON.stringify(items), at, at).first();
  return row.id;
}

// What changed since the walkthrough before: fixed, newly to fix.
export function compareWalks(w, before) {
  const was = new Map((before?.items || []).map((i) => [i.key, i.status]));
  return {
    working: w.items.filter((i) => i.status === 'working'),
    fix: w.items.filter((i) => i.status === 'fix'),
    fixed: before ? w.items.filter((i) => i.status === 'working' && was.get(i.key) === 'fix') : [],
    broke: before ? w.items.filter((i) => i.status === 'fix' && was.get(i.key) === 'working') : [],
  };
}

// The summary, in the What changed shape: one line that says it, then rows.
export function walkthroughSummary(w, before) {
  if (!w) return '';
  const c = compareWalks(w, before);
  const line = `${c.fix.length} to fix, ${c.working.length} working${before ? `, ${c.fixed.length} fixed since ${fmtDate(before.done_on)}` : ''}.`;
  const row = (i, tag) => `<li><span class="nm">${esc(i.label)}${i.note ? `<small>${esc(i.note)}</small>` : ''}</span><span class="vl">${esc(tag)}</span></li>`;
  return `<section class="sec full ga-changed wt" id="checks"><h2>Site checks</h2>
    <div class="changed-2">
      <div><p class="ch-total">${esc(line)}</p>
        ${c.fix.length ? `<ul class="movers-src wt-list">${c.fix.map((i) => row(i, c.broke.includes(i) ? 'To fix, new' : 'To fix')).join('')}</ul>` : '<p class="sec-note">Nothing to fix.</p>'}
        <p class="sec-note">Walked through on a phone on ${esc(fmtDate(w.done_on, 'long'))}, as a customer would. Each check is working or to fix; nothing is scored.</p></div>
      <div>${c.fixed.length ? `<p class="ch-total">Fixed since last time</p><ul class="movers-src wt-list">${c.fixed.map((i) => row(i, 'Fixed')).join('')}</ul>` : ''}
        <p class="ch-total">Working</p><ul class="movers-src wt-list">${c.working.filter((i) => !c.fixed.includes(i)).map((i) => row(i, 'Working')).join('') || '<li><span class="nm">None yet</span></li>'}</ul></div>
    </div></section>`;
}

// The tab: the latest walkthrough's summary, then the form (admin only; the client view drops
// forms) and the earlier walkthroughs.
// The page the client sees: the latest walkthrough (as of the date shown) and what changed.
export function walkthroughTab({ brand, list, shop, pick = null, today }) {
  const current = pick ? list.find((w) => w.id === pick) || list[0] : list[0];
  const before = current ? list[list.indexOf(current) + 1] || null : null;
  const cur = current ? compareWalks(current, before) : null;
  const hero = cur ? tabHero({ eyebrow: 'Walking your site as a customer', title: cur.fix.length ? `${cur.fix.length} to fix, ${cur.working.length} working` : 'Everything checked is working', copy: esc(`Walked through on a phone on ${fmtDate(current.done_on, 'long')}, as a customer would.${before && cur.fixed.length ? ` ${cur.fixed.length} fixed since ${fmtDate(before.done_on)}.` : ''}`) }) : '';
  return `${hero}${current ? walkthroughSummary(current, before) : '<p class="empty">No site checks yet.</p>'}`;
}

// Anthony's side, on the Edit page: the form (today's walkthrough, the one picked, or a new one
// started from the last) and the earlier ones. href(id): the Edit page with that walkthrough open.
export function walkthroughAdmin({ brand, list, shop, pick = null, today, href = (id) => `/admin/brands/${brand.slug}/edit/?w=${id}#site-checks` }) {
  const current = pick ? list.find((w) => w.id === pick) || list[0] : list[0];
  const before = current ? list[list.indexOf(current) + 1] || null : null;
  // Edit the one asked for, or today's; otherwise start a new one from the latest.
  const editing = Boolean(current) && (Boolean(pick) || current.done_on === today);
  const base = current || null;
  const checks = listFor(shop, base);
  const statusOf = (k) => base?.items.find((i) => i.key === k)?.status || 'working';
  const noteOf = (k) => base?.items.find((i) => i.key === k)?.note || '';
  const form = (editing) => `<section class="sec full" data-admin><h2>${editing ? `Edit the walkthrough of ${esc(fmtDate(current.done_on, 'long'))}` : 'New walkthrough'}</h2>
    <p class="sec-note">Walk the site on a phone, as a customer would. ${editing ? '' : base ? 'Starts from the last walkthrough, so only change what is different.' : ''} ${shop ? 'The shop list.' : 'The service list.'}</p>
    <form class="form wt-form" data-save="walkthrough-save" data-token="${esc(brand.slug)}">
      ${editing ? `<input type="hidden" name="id" value="${current.id}">` : ''}
      <label><span>Date</span><input type="date" name="done_on" value="${esc(editing ? current.done_on : today)}"></label>
      ${checks
        .map((c) => `<div class="wt-row wide"><span class="wt-label">${esc(c.label)}</span>
          <select name="s_${esc(c.key)}" aria-label="${esc(c.label)}">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}"${statusOf(c.key) === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
          <input name="n_${esc(c.key)}" maxlength="300" placeholder="What you saw (optional)" value="${esc(noteOf(c.key))}" aria-label="Note on ${esc(c.label)}"></div>`)
        .join('')}
      <label class="wide"><span>Anything else to fix</span><textarea name="extra" maxlength="2000" placeholder="One per line"></textarea><small>Each line becomes its own check, kept for next time.</small></label>
      <div class="wide"><button type="submit" class="btn">Save walkthrough</button></div>
      <p class="status wide" role="status" hidden></p>
    </form></section>`;
  const history = list.length > 1
    ? `<section class="sec full" data-admin><h2>Earlier walkthroughs</h2><div class="adm brand-list"><div>${list
        .map((w) => {
          const c = compareWalks(w, list[list.indexOf(w) + 1]);
          return `<div class="adm-row${w === current ? ' here' : ''}"><div class="c-name"><a href="${esc(href(w.id))}"><b>${esc(fmtDate(w.done_on, 'long'))}</b></a></div><div class="c-meta">${c.fix.length} to fix, ${c.working.length} working</div><div class="c-act"><a class="ghost small" href="/admin/brands/${esc(brand.slug)}/walkthrough/?w=${w.id}">View</a></div></div>`;
        })
        .join('')}</div></div></section>`
    : '';
  return `${form(editing)}${history}`;
}

export const WALK_CSS = `
.wt-list .nm small { display: block; margin-top: 4px; font: 400 14px/1.45 var(--serif); color: var(--muted); }
.wt-list li { align-items: flex-start; }
.wt ul + .ch-total { margin-top: 40px; }
.wt-form .wt-row { display: grid; grid-template-columns: minmax(0, 2fr) 160px minmax(0, 2fr); gap: 16px; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--line); }
.wt-form .wt-label { font: 500 15px/1.35 var(--display); }
@media (max-width: 900px) { .wt-form .wt-row { grid-template-columns: 1fr; gap: 8px; } }
`;
