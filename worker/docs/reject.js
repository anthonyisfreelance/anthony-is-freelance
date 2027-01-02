// Rejecting an enquiry from the email about it, without logging in (Anthony, 2 January 2027: "add a
// button to the email so I can reject the enquiry straight away").
//
// The enquiry email and the store snapshot email to Anthony each carry a "Reject this enquiry" button.
// It opens a small page here with one button; pressing that moves the lead to "Not a fit", the same
// as the button on the Leads page, and the page then offers Undo.
//
// How it is kept safe with no login:
//   - the link is signed with DOCS_SECRET for that one lead, so knowing a lead's id is not enough and
//     a link for one lead does nothing to another;
//   - opening the link changes nothing. Mail apps and spam scanners open the links in an email by
//     themselves, so a link that rejected on opening would reject real enquiries. Only the button on
//     the page (a POST from this site) does it;
//   - the link stops working after 30 days, and all it can ever do is reject or put back that lead;
//   - the page shows the sender's name and the date, nothing else from the enquiry.

import { hmac, same } from './auth.js';
import { esc, eyebrow, masthead, shell, fmtDate, ARROW } from './shared.js';
import { LEAD_STATUSES } from './leads.js';

export const REJECT_DAYS = 30;
const DAY = 86400000;
// Read when used, not when this file loads: leads.js, the snapshot code and this file import each other in a ring.
const labels = () => Object.fromEntries(LEAD_STATUSES);
const sign = (env, token, until) => hmac(env.DOCS_SECRET, `lead-link:${token}:${until}`);

// The address of the reject page for one lead, or '' when it can't be signed (then no button shows).
export async function rejectLink(env, token, now = Date.now()) {
  if (!env?.DOCS_SECRET || !/^[A-Za-z0-9_-]{10,64}$/.test(String(token || ''))) return '';
  const until = Math.floor(now / DAY) + REJECT_DAYS;
  return `https://docs.anthonyis.uk/lead/${token}/reject/?u=${until}&k=${await sign(env, token, until)}`;
}

// 'ok', 'expired' or 'bad' for the u and k a link came with.
export async function checkRejectLink(env, token, u, k, now = Date.now()) {
  const until = Number(u);
  if (!env?.DOCS_SECRET || !/^[A-Za-z0-9_-]{10,64}$/.test(String(token || '')) || !/^\d{4,6}$/.test(String(u || '')) || !k) return 'bad';
  if (!same(await sign(env, token, until), String(k))) return 'bad';
  return Math.floor(now / DAY) > until ? 'expired' : 'ok';
}

const statusOf = (lead) => (labels()[lead?.status] ? lead.status : 'new');

// The lead as rejected, remembering where it was so Undo can put it back. null when there is
// nothing to do (already Not a fit) or it must not be done here (Won).
export function rejectLead(lead, now = new Date().toISOString()) {
  const status = statusOf(lead);
  if (status === 'lost' || status === 'won') return null;
  return { ...lead, status: 'lost', statusAt: now, rejected: { at: now, from: status } };
}

// The lead put back where it was before it was rejected. null unless it is Not a fit now.
export function restoreLead(lead, now = new Date().toISOString()) {
  if (statusOf(lead) !== 'lost') return null;
  const back = labels()[lead.rejected?.from] && lead.rejected.from !== 'lost' ? lead.rejected.from : 'new';
  const { rejected, ...rest } = lead;
  return { ...rest, status: back, statusAt: now };
}

const REJECT_CSS = `
.reject .ghost { font-size: 14px; padding: 14px 16px; }
.reject .quiet { color: var(--muted); }
`;

// The page behind the button. `view` is confirm, done, undone, won, gone or expired.
export function rejectPage({ base, lead, view, query = '' }) {
  const name = lead?.name || 'This enquiry';
  const leads = '<p><a href="/admin/leads/">Open your leads page</a></p>';
  const post = (action, button) => `<form method="post" action="/lead/${esc(lead.token)}/${action}/${esc(query)}">${button}</form>`;
  const views = {
    confirm: () => ['Reject this enquiry?', `<p>From ${esc(name)}, sent ${esc(fmtDate(lead.created, 'long'))}.</p>
<p class="quiet">It moves to Not a fit on your leads page. Nobody is emailed.</p>
${post('reject', `<button class="btn" type="submit">Reject this enquiry${ARROW}</button>`)}`],
    done: () => ['Enquiry rejected.', `<p>${esc(name)} is under Not a fit on your leads page. Nobody was emailed.</p>
${post('restore', '<button class="ghost" type="submit">Undo</button>')}
${leads}`],
    undone: () => ['Enquiry put back.', `<p>${esc(name)} is back under ${esc(labels()[statusOf(lead)])} on your leads page.</p>
${leads}`],
    won: () => ['This lead is won.', `<p>${esc(name)} is marked Won, so it can’t be rejected from an email. Change it on your leads page.</p>
${leads}`],
    gone: () => ['Enquiry not found.', `<p>This link doesn’t match an enquiry on your leads page. It may have been deleted.</p>
${leads}`],
    expired: () => ['This link has expired.', `<p>The reject button in an enquiry email works for ${REJECT_DAYS} days. After that, change the lead on your leads page.</p>
${leads}`],
  };
  const [title, html] = (views[view] || views.gone)();
  const body = `${masthead('Lead', '')}<h1>${eyebrow('Enquiry')}${esc(title)}</h1>${html}`;
  return shell({ title, base, body, css: REJECT_CSS, bodyClass: 'reject' });
}
