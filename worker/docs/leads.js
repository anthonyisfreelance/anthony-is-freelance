// Leads: every enquiry in one list at docs.anthonyis.uk/admin/leads/, so nothing slips.
//
// A lead is made when someone sends the contact form (worker/enquiry.js), or by hand here for
// enquiries that arrive by email, LinkedIn or a referral. Each is one JSON file in the Drive data
// folder (type "lead"), like the documents. The page tracks where each lead has got to (New,
// Replied, Call booked, Quoted, Won, Not a fit), holds a note, and can send the reply: it goes from
// Anthony's Gmail through the Drive bridge, like the quotes, so it lands in Sent and replies come
// back to his inbox whatever mail app his phone or laptop would otherwise open.
//
// A lead with a website also carries a store snapshot (worker/insights/snapshot.js): what the site
// runs on and how its homepage looks on a phone, taken by itself a few minutes after an enquiry
// and from the button here for leads added by hand. The Leads page is handed what to show (snaps,
// by lead token); it is deleted with the lead.
//
// Privacy: the notice on anthonyis.uk says enquiries that don't become projects are deleted after
// two years, so they are (expired() below, run each time the page opens). Deleting a lead here
// removes its details straight away. The "news list" is simply the leads who ticked the box on the
// form; the wording they agreed to and when is kept with the lead as the record of consent.

import { esc, fmtDate, eyebrow, masthead, shell, COPY_SCRIPT } from './shared.js';
import { ADMIN_CSS, ADMIN_SCRIPT, adminNav, adminTools } from './admin.js';
import { safeSite } from '../insights/snapshot.js';

// Keep in step with the label beside the box in src/components/ProjectForm.astro.
export const NEWS_WORDING = 'Send me occasional news, a few emails a year.';

export const LEAD_STATUSES = [
  ['new', 'New'],
  ['replied', 'Replied'],
  ['call', 'Call booked'],
  ['quoted', 'Quoted'],
  ['won', 'Won'],
  ['lost', 'Not a fit'],
];
const LABEL = Object.fromEntries(LEAD_STATUSES);
// The one next step for each status (the blue button), in the order a lead usually moves.
const NEXT = { new: ['replied', 'Mark replied'], replied: ['call', 'Call booked'], call: ['quoted', 'Quoted'], quoted: ['won', 'Won'] };
// Same colour logic as the documents: red needs you, blue is in progress, black is complete, grey is closed.
const PILL = { new: 'overdue', replied: 'sent', call: 'sent', quoted: 'sent', won: 'signed', lost: 'withdrawn' };
export const SOURCES = ['Email', 'LinkedIn', 'Referral', 'Phone', 'Other'];

const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || 'there';
const host = (w) => String(w || '').replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '');

// What the reply box starts with. The subject names their site when they gave one, so it stands
// out in their inbox; their own message is added under the reply when it is sent.
export function replyDefaults(l) {
  const site = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(host(l.website)) ? host(l.website) : '';
  return {
    subject: site ? `Your enquiry about ${site}` : 'Your enquiry to Anthony is Freelance',
    body: `Hi ${firstName(l.name)},\n\n\n\nThanks,\nAnthony`,
  };
}

// A new message in Gmail's own compose page, addressed and with the subject filled in, for when
// Anthony would rather write it there (attachments, formatting). The message itself is left empty
// on purpose: Gmail leaves out the signature whenever a link fills the message in.
function gmailDraft(l) {
  const q = new URLSearchParams({ view: 'cm', fs: '1', to: l.email || '', su: replyDefaults(l).subject });
  return `https://mail.google.com/mail/?${q}`;
}

export function newLead({ token, source = 'Website form', name, email, website, budget, message, found, page, news }) {
  const now = new Date().toISOString();
  return {
    type: 'lead',
    token,
    created: now,
    source: clip(source, 40),
    name: clip(name, 120),
    email: clip(email, 200),
    website: clip(website, 300),
    budget: clip(budget, 60),
    message: clip(message, 5000),
    found: clip(found, 80),
    page: clip(page, 300),
    status: 'new',
    statusAt: now,
    news: news ? { at: now, wording: NEWS_WORDING } : null,
    note: '',
  };
}

// The file's name in Drive, so a lead is recognisable there too.
export const leadFileName = (l) => `Lead_${l.created.slice(0, 10)}_${(l.name || 'Unknown').replace(/[^\p{L}\p{N}]+/gu, '') || 'Unknown'}`.slice(0, 80);

export const isLead = (d) => d && d.type === 'lead' && !d.deleted;

// Past its keep-by date: two years for enquiries that didn't become projects, six for clients
// (the same periods as the privacy notice).
const YEAR = 365.25 * 24 * 3600 * 1000;
export function expired(l, now = Date.now()) {
  const made = Date.parse(l.created || '');
  if (!made) return false;
  return now - made > (l.status === 'won' ? 6 : 2) * YEAR;
}

const LEADS_CSS = `
.leads .c-proj { overflow-wrap: anywhere; }
.c-proj span { display: block; color: var(--muted); }
.leads .c-amt { font-size: 14px; line-height: 1.3; letter-spacing: 0.02em; }
.lead { display: flex; flex-direction: column; }
.lead-more { padding: 0 0 12px; }
.lead-more summary { display: inline-block; cursor: pointer; font: 500 11px/1 var(--display); letter-spacing: 0.02em; color: var(--muted); list-style: none; }
.lead-more summary::-webkit-details-marker { display: none; }
.lead-more summary::before { content: "+ "; }
.lead-more[open] summary::before { content: "- "; }
.lead-more summary:hover { color: var(--ink); }
.lead-body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px 40px; margin-top: 12px; padding: 16px; background: var(--box); }
.lead-msg { white-space: pre-wrap; overflow-wrap: anywhere; }
.lead-body table.kv th { width: 130px; }
.lead-side { display: flex; flex-direction: column; gap: 16px; }
.lead-set { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.lead-set > span, .lead-form label > span { font: 500 14px/1.3 var(--display); letter-spacing: 0.02em; color: var(--muted); }
.lead-form { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px 16px; margin-top: 16px; }
.lead-form label { display: flex; flex-direction: column; gap: 4px; }
.lead-form .wide { grid-column: 1 / -1; }
.lead-form input, .lead-form select, .lead-form textarea, .lead-note textarea { width: 100%; padding: 10px 12px; border: 1px solid var(--line); border-radius: 0; background: var(--paper); color: var(--ink); font: 500 14px/1.3 var(--display); }
.lead-form textarea, .lead-note textarea { min-height: 72px; resize: vertical; }
.lead-form .btn { width: auto; min-width: 200px; }
.lead-note { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
.lead-reply { display: flex; flex-direction: column; gap: 8px; margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--line); }
.lead-reply h3 { font-size: 14px; line-height: 1.3; }
.lead-reply input, .lead-reply textarea { width: 100%; padding: 10px 12px; border: 1px solid var(--line); border-radius: 0; background: var(--paper); color: var(--ink); font: 400 14px/1.5 var(--serif); }
.lead-reply input { font: 500 14px/1.3 var(--display); }
.lead-reply textarea { min-height: 220px; resize: vertical; }
.lead-reply input:focus, .lead-reply textarea:focus { outline: 2px solid var(--blue); outline-offset: -1px; border-color: var(--blue); }
.lead-hint { font: 500 11px/1.4 var(--display); letter-spacing: 0.02em; color: var(--muted); }
.lead-send { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; }
.lead-snap { grid-column: 1 / -1; display: grid; grid-template-columns: 195px minmax(0, 1fr); gap: 12px 40px; padding-top: 16px; border-top: 1px solid var(--line); }
.lead-snap h3 { grid-column: 1 / -1; font-size: 14px; line-height: 1.3; }
.lead-snap.plain { grid-template-columns: 1fr; }
.snap-pic { height: 360px; overflow-y: auto; border: 1px solid var(--line); background: var(--paper); }
.snap-pic:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
.snap-pic img { display: block; width: 100%; height: auto; }
.snap-side { display: flex; flex-direction: column; gap: 12px; align-items: flex-start; min-width: 0; }
.snap-side table.kv { width: 100%; }
.snap-side table.kv td { overflow-wrap: anywhere; }
.lead-add > summary { list-style: none; cursor: pointer; }
.lead-add > summary::-webkit-details-marker { display: none; }
@media (max-width: 900px) {
  .lead-body, .lead-form { grid-template-columns: 1fr; }
  .lead-body { gap: 16px; }
  .lead-snap { grid-template-columns: 1fr; }
  .snap-pic { max-width: 240px; }
  .lead-more { padding-bottom: 16px; }
  .leads .c-amt { font-size: 12px; }
  /* 16px stops iPhones zooming the page in when the box is tapped. */
  .lead-reply input, .lead-reply textarea { font-size: 16px; }
}
`;

const LEADS_SCRIPT = `
(function () {
  var msg = document.getElementById('msg');
  function say(t, err) { if (!msg) return; msg.hidden = false; msg.className = 'status' + (err ? ' error' : ''); msg.textContent = t; window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function post(body) {
    return fetch('/admin/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Something went wrong.' }; }); })
      .then(function (r) { if (!r.ok) return say(r.error, true); say(r.message || 'Done.'); setTimeout(function () { location.reload(); }, 900); });
  }
  document.querySelectorAll('[data-lead-note]').forEach(function (b) {
    b.addEventListener('click', function () {
      b.disabled = true;
      post({ action: 'lead-note', token: b.getAttribute('data-lead-note'), value: b.parentNode.querySelector('textarea').value });
    });
  });
  // Reply: opens that lead's details and puts the cursor in the reply box.
  function openReply(token) {
    var box = document.getElementById('reply-' + token);
    if (!box) return;
    var d = box.closest('details'); if (d) d.open = true;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var t = box.querySelector('textarea'); if (t) { t.focus({ preventScroll: true }); var at = t.value.indexOf('\\n\\n\\n\\n'); if (at > -1) t.setSelectionRange(at + 2, at + 2); }
  }
  document.querySelectorAll('[data-reply-open]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); openReply(a.getAttribute('data-reply-open')); });
  });
  // Snapshot: opens that lead's details and scrolls to its snapshot.
  document.querySelectorAll('[data-snap-open]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var box = document.getElementById('snap-' + a.getAttribute('data-snap-open'));
      if (!box) return;
      var d = box.closest('details'); if (d) d.open = true;
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  var want = new URLSearchParams(location.search).get('reply');
  if (want) openReply(want);
  // Sending takes two presses, so a reply can't go by accident.
  document.querySelectorAll('[data-lead-reply]').forEach(function (b) {
    var armed = false, label = b.textContent;
    b.addEventListener('click', function () {
      var box = b.closest('.lead-reply');
      if (!armed) { armed = true; b.textContent = 'Send now? Press again'; setTimeout(function () { armed = false; b.textContent = label; }, 5000); return; }
      b.disabled = true; b.textContent = 'Sending from your Gmail…';
      post({ action: 'lead-reply', token: b.getAttribute('data-lead-reply'), subject: box.querySelector('input').value, value: box.querySelector('textarea').value })
        .then(function () { b.disabled = false; b.textContent = label; armed = false; });
    });
  });
  var form = document.getElementById('lead-add');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var lead = {}; new FormData(form).forEach(function (v, k) { lead[k] = v; });
    form.querySelector('button').disabled = true;
    post({ action: 'lead-add', token: form.getAttribute('data-token') || '', lead: lead });
  });
})();
`;

// The store snapshot on an open lead: the picture, what the site runs on, and the button to take it
// (again). `snap` is snapshotView's shape from worker/insights/snapshot.js, or undefined.
function snapshotBlock(l, snap, btn) {
  const site = host(l.website);
  // Only for an address a snapshot can open: the store's own public site.
  if (!site || (!snap && !safeSite(l.website))) return '';
  const take = (label) => btn('lead-snapshot', label, 'data-wait="Queuing…"');
  if (!snap) return `<div class="lead-snap plain"><h3>Store snapshot</h3><div class="snap-side"><p class="lead-hint">None yet for ${esc(site)}. It shows what the site runs on and how its homepage looks on a phone.</p>${take('Take a snapshot')}</div></div>`;
  if (snap.status === 'queued' || snap.status === 'read') return `<div class="lead-snap plain"><h3>Store snapshot</h3><p class="lead-hint">On its way for ${esc(snap.host || site)}. It takes a few minutes: reload the page to see it.</p></div>`;
  if (snap.status !== 'done') return `<div class="lead-snap plain"><h3>Store snapshot</h3><div class="snap-side"><p class="lead-hint">${esc(snap.error || 'The snapshot did not work.')}</p>${take('Try again')}</div></div>`;
  const src = snap.src || (snap.picture ? `/admin/leads/snapshot/${encodeURIComponent(l.token)}/${snap.picture}.jpg` : '');
  return `<div class="lead-snap${src ? '' : ' plain'}" id="snap-${esc(l.token)}">
    <h3>Store snapshot</h3>
    ${src ? `<div class="snap-pic" tabindex="0" role="group" aria-label="${esc(snap.host || site)} homepage on a phone, scrolls"><img src="${esc(src)}" alt="${esc(snap.host || site)} homepage on a phone" loading="lazy" width="390"></div>` : ''}
    <div class="snap-side">
      <table class="kv"><tbody>${snap.rows.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
      <p class="lead-hint">Taken ${esc(fmtDate(snap.at))} from ${esc(snap.host || site)}. Read from the homepage’s code, so an app that loads later or only sits on other pages can be missed.</p>
      ${take('Take again')}
    </div>
  </div>`;
}

function row(l, quotes, sample, snap) {
  const status = LABEL[l.status] ? l.status : 'new';
  const closed = status === 'won' || status === 'lost';
  const btn = (action, label, extra = '', kind = 'ghost small') =>
    `<button type="button" class="${kind}" data-action="${action}" data-token="${esc(l.token)}" data-label="${esc(label)}" ${extra}>${esc(label)}</button>`;
  const setTo = (value, label, kind) => btn('lead-status', label, `data-value="${value}" data-wait="Saving…"`, kind);

  const a = [];
  const draft = replyDefaults(l);
  // The blue button is the one next step: Reply for a new lead, then the next status.
  const replyFirst = status === 'new' && l.email;
  if (l.email) a.push(`<a class="ghost small${replyFirst ? ' primary' : ''}" href="#reply-${esc(l.token)}" data-reply-open="${esc(l.token)}">Reply</a>`);
  if (NEXT[status]) a.push(setTo(NEXT[status][0], NEXT[status][1], replyFirst ? 'ghost small' : 'ghost small primary'));
  if (closed) a.push(setTo('replied', 'Reopen'));
  // A quote already written for the same person, matched on their email address.
  const quote = l.email && quotes.find((q) => (q.client?.contact?.email || '').toLowerCase() === l.email.toLowerCase());
  if (quote) a.push(`<a class="ghost small" href="/quote/${esc(quote.token)}/" target="_blank" rel="noopener">Open quote</a>`);
  // The store snapshot, on the row itself so it is found without opening the lead (Anthony, 29 December 2026:
  // he couldn't see it). Take one, or jump to the one that's there.
  if (snap?.status === 'done') a.push(`<a class="ghost small" href="#snap-${esc(l.token)}" data-snap-open="${esc(l.token)}">Snapshot</a>`);
  else if (!snap && host(l.website) && safeSite(l.website)) a.push(btn('lead-snapshot', 'Take a snapshot', 'data-wait="Queuing…"'));
  else if (snap?.status === 'failed') a.push(btn('lead-snapshot', 'Retry snapshot', 'data-wait="Queuing…"'));
  if (!closed) a.push(setTo('lost', 'Not a fit', 'textbtn'));
  a.push(btn('lead-delete', 'Delete', 'data-confirm="Sure? Press again" data-wait="Deleting…"', 'textbtn'));

  const facts = [
    ['Email', l.email],
    ['Website', l.website],
    ['Budget', l.budget],
    ['Found me through', l.found],
    ['Sent from', l.page],
    ['Came in by', l.source],
    ['News list', l.news ? `Yes, ticked ${fmtDate(l.news.at)}` : 'No'],
  ].filter(([, v]) => v);

  return `<div class="lead">
    <div class="adm-row${closed ? ' done' : ''}">
      <div class="c-doc"><span>${esc(fmtDate(l.created))}</span>${esc(l.name || 'No name')}</div>
      <div class="c-proj">${esc(host(l.website) || 'No website given')}<span>${esc(l.email)}</span></div>
      <div class="c-status"><span class="pill ${PILL[status]}">${esc(status === 'new' ? 'New' : `${LABEL[status]} ${fmtDate(l.statusAt || l.created)}`)}</span></div>
      <div class="c-amt">${esc(l.budget || '')}</div>
      <div class="c-act">${a.join('')}</div>
    </div>
    <details class="lead-more">
      <summary>${snap?.status === 'done' ? 'Message, details and snapshot' : 'Message and details'}</summary>
      <div class="lead-body">
        <div>
          <p class="lead-msg">${esc(l.message || 'No message.')}</p>
          ${l.email ? `<div class="lead-reply" id="reply-${esc(l.token)}">
            <h3>Reply from your Gmail</h3>
            <input aria-label="Subject" maxlength="150" value="${esc(draft.subject)}">
            <textarea aria-label="Your reply to ${esc(l.name)}" maxlength="5000">${esc(draft.body)}</textarea>
            <p class="lead-hint">Sends to ${esc(l.email)} from your Gmail, like a normal reply: your message, then your signature, then their enquiry quoted below. The lead moves to Replied.</p>
            <div class="lead-send">
              <button type="button" class="ghost small primary" data-lead-reply="${esc(l.token)}">Send reply</button>
              <a class="textbtn" href="${esc(gmailDraft(l))}" target="_blank" rel="noopener">Write it in Gmail instead</a>
            </div>
            ${(l.replies || []).map((r) => `<p class="lead-hint">Replied ${esc(fmtDate(r.at))}: ${esc(r.subject)}</p>`).join('')}
          </div>` : ''}
        </div>
        <div class="lead-side">
          <table class="kv"><tbody>${facts.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
          <div class="lead-set"><span>Set status</span>${LEAD_STATUSES.filter(([k]) => k !== status).map(([k, label]) => setTo(k, label)).join('')}</div>
          <div class="lead-note">
            <textarea aria-label="Note on ${esc(l.name)}" maxlength="1000" placeholder="A note for yourself, for example where this lead went">${esc(l.note || '')}</textarea>
            <button type="button" class="ghost small" data-lead-note="${esc(l.token)}">Save note</button>
          </div>
          ${l.news ? `<div>${btn('lead-news-off', 'Remove from the news list', 'data-confirm="Sure? Press again" data-wait="Removing…"', 'textbtn')}</div>` : ''}
        </div>
        ${snapshotBlock(l, snap, btn)}
      </div>
    </details>
  </div>`;
}

export function renderLeads({ base, docs, error, sample = false, paths, snaps = new Map() }) {
  const leads = docs.filter(isLead).sort((a, b) => (b.created || '').localeCompare(a.created || ''));
  const quotes = docs.filter((d) => d.type === 'quote');
  const of = (...s) => leads.filter((l) => s.includes(LABEL[l.status] ? l.status : 'new'));
  const groups = [
    ['Needs a reply', of('new')],
    ['In progress', of('replied', 'call', 'quoted')],
    ['Closed', of('won', 'lost')],
  ].filter(([, list]) => list.length);
  const news = leads.filter((l) => l.news && l.email);

  const totals = `<dl class="totals">
    <div${of('new').length ? ' class="t-red"' : ''}><dt>Need a reply</dt><dd>${of('new').length}</dd></div>
    <div class="t-blue"><dt>In progress</dt><dd>${of('replied', 'call', 'quoted').length}</dd></div>
    <div><dt>Won</dt><dd>${of('won').length}</dd></div>
    <div><dt>On the news list</dt><dd>${news.length}</dd></div>
  </dl>`;

  const add = `<details class="lead-add">
    <summary><span class="ghost">Add a lead</span></summary>
    <form class="lead-form" id="lead-add" ${sample ? 'data-token="SAMPLEadd"' : ''}>
      <label><span>Name</span><input name="name" required maxlength="120" autocomplete="off"></label>
      <label><span>Email</span><input name="email" type="email" maxlength="200" autocomplete="off"></label>
      <label><span>Website</span><input name="website" maxlength="300" autocomplete="off"></label>
      <label><span>Budget</span><input name="budget" maxlength="60" autocomplete="off"></label>
      <label><span>Came in by</span><select name="source">${SOURCES.map((s) => `<option>${esc(s)}</option>`).join('')}</select></label>
      <label class="wide"><span>What they asked for</span><textarea name="message" maxlength="5000"></textarea></label>
      <div class="wide"><button type="submit" class="btn">Add lead</button></div>
    </form>
  </details>`;

  const list = leads.length
    ? `<div class="adm leads">
        <div class="adm-head"><div class="c-doc">Lead</div><div class="c-proj">From</div><div class="c-status">Status</div><div class="c-amt">Budget</div><div class="c-act">Actions</div></div>
        ${groups.map(([name, items]) => `<section class="adm-client"><h2>${esc(name)}</h2>${items.map((l) => row(l, quotes, sample, snaps.get(l.token))).join('')}</section>`).join('')}
      </div>`
    : '<p class="empty">No leads yet. Enquiries from the contact form appear here, and you can add others by hand.</p>';

  const body = `
  ${masthead('Leads', 'Admin')}
  ${adminNav('leads', docs, paths)}
  <h1>${eyebrow('Anthony is Freelance')}Leads</h1>
  <div id="msg" class="status" role="status" ${error ? '' : 'hidden'}>${esc(error || '')}</div>
  ${totals}
  ${add}
  ${list}
  ${adminTools(news.length ? `<button type="button" class="ghost" data-copy="${esc(news.map((l) => l.email).join(', '))}">Copy news list emails</button>` : '')}
  `;
  return shell({ title: 'Leads', base, body, css: ADMIN_CSS + LEADS_CSS, script: ADMIN_SCRIPT + LEADS_SCRIPT + COPY_SCRIPT });
}

// What the admin page can do to a lead. Returns { message } or { error }, and the changed lead
// to save (or `remove: true`).
export function leadAction(lead, action, value) {
  const now = new Date().toISOString();
  switch (action) {
    case 'lead-status': {
      if (!LABEL[value]) return { error: 'That status is not one of the options.' };
      return { lead: { ...lead, status: value, statusAt: now }, message: `${lead.name || 'Lead'} moved to ${LABEL[value]}.` };
    }
    case 'lead-note':
      return { lead: { ...lead, note: clip(value, 1000) }, message: 'Note saved.' };
    case 'lead-news-off':
      return { lead: { ...lead, news: null }, message: `${lead.name || 'Lead'} removed from the news list.` };
    case 'lead-delete':
      return { remove: true, message: `${lead.name || 'Lead'} deleted.` };
    default:
      return { error: 'That action does not apply to a lead.' };
  }
}
