// /api/enquiry: the start-a-project form. Two emails go out through Resend (resend.com), both
// designed in worker/docs/emails.js:
//   - the enquiry to Anthony, with a button that opens the lead on his Leads page ready to reply
//     from Gmail (and the sender's address as Reply-To, so the mail app's own Reply works too);
//   - "Thanks for getting in touch" to the sender, so they meet the brand and know what happens next.
//
// Each enquiry is also saved as a lead in the documents admin (docs.anthonyis.uk/admin/leads/,
// worker/docs/leads.js), with whether they ticked the box for occasional news. If saving fails the
// enquiry still counts as sent: the email to Anthony is the record that matters.
//
// The email to Anthony goes the moment the form is sent, always. When they gave a website, a snapshot
// of it is queued after that (worker/insights/snapshot.js): it lands on the lead and follows in its own
// short email a few minutes later. For a few hours on 29 December 2026 the enquiry email waited for the
// snapshot so the two came as one; two live tests brought no email at all, so it went back to this
// until the combined email has been seen to arrive from the live site.
//
// The second one goes to an address nobody has checked, so it is fenced in: it carries none of the
// text they typed (only a plain first name), each address gets at most one a day, and the whole form
// is limited to a few sends a minute per visitor (ENQUIRY_RL in wrangler.jsonc). If it fails, the
// enquiry itself still counts as sent.
//
// Works with and without JavaScript:
//   - the form's script posts with Accept: application/json and shows the result in place;
//   - a plain form post gets a 303 to /contact/thanks/ (or back to the form with ?enquiry=error).
//
// Spam: two hidden honeypot fields ("company", the one bots fill, and "hp_empty") and a minimum fill
// time ("t", set by the form's script). Bots that fill a honeypot or submit in under three seconds get a
// quiet success and no email.
// automated() below catches the junk that gets past both. One rule sits over all three (29 December
// 2026): an enquiry that passes Cloudflare's check is never dropped. If it trips a junk rule it still
// reaches Anthony, marked as possible spam, because a person can trip one (a phone’s autofill can fill
// the "company" honeypot, and testing the form with this site's own address is a junk rule).
// The form also carries a Cloudflare Turnstile check (sitekey in src/data/site.ts), which the worker confirms with Cloudflare:
//   - passed: a normal enquiry;
//   - sent without one (no JavaScript, or the check was blocked): it still reaches Anthony, marked
//     as possible spam, but nobody is emailed a thank-you and no news tick is kept;
//   - a forged, reused or expired one: refused, and the form asks them to try again.
// Without TURNSTILE_SECRET the check is simply off.
//
// Settings (Cloudflare dashboard > Worker > Settings > Variables and secrets):
//   RESEND_API_KEY  secret, from resend.com (a domain verified there, e.g. mail.anthonyis.uk)
//   ENQUIRY_FROM    e.g. "Anthony Bliss <hello@mail.anthonyis.uk>" (set in wrangler.jsonc)
//   ENQUIRY_TO      where enquiries land; defaults to hello@anthonyis.uk
//   TURNSTILE_SECRET  secret, the Turnstile widget's secret key (Cloudflare dashboard > Turnstile)

import { enquiryNotice, enquiryReceivedEmail } from './docs/emails.js';
import { createDoc } from './docs/bridge.js';
import { newLead, leadFileName } from './docs/leads.js';
import { newToken } from './docs/auth.js';
import { rejectLink } from './docs/reject.js';
import { queueSnapshot, safeSite } from './insights/snapshot.js';

const TO = 'hello@anthonyis.uk';
const MIN_FILL_MS = 3000;
const LIMITS = { name: 120, email: 200, website: 300, budget: 60, message: 5000, found: 80, page: 300 };
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;

// A few sends a minute per visitor. Without the binding (local testing) nothing is limited.
async function underLimit(env, request) {
  if (!env.ENQUIRY_RL) return true;
  try {
    const { success } = await env.ENQUIRY_RL.limit({ key: request.headers.get('cf-connecting-ip') || 'unknown' });
    return success;
  } catch {
    return true;
  }
}

// One thank-you email per address per day. Kept in this data centre's cache, keyed by a hash of the
// address, so it is approximate (a visitor routed elsewhere could get a second one) but needs no
// database and stores no addresses.
async function firstToday(request, email) {
  if (typeof caches === 'undefined') return true;
  try {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.toLowerCase()));
    const hash = [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
    const key = new Request(new URL(`/__enquiry-replied/${hash}`, request.url));
    if (await caches.default.match(key)) return false;
    await caches.default.put(key, new Response('1', { headers: { 'cache-control': 'max-age=86400' } }));
    return true;
  } catch {
    return true;
  }
}

async function send(env, message) {
  // Local testing only: no key, so the email is logged instead of sent.
  if (!env.RESEND_API_KEY && env.DOCS_DEV === '1') {
    console.log(`[enquiry] email to ${message.to}: ${message.subject}`);
    return true;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.ENQUIRY_FROM, ...message }),
  }).catch(() => null);
  return Boolean(res && res.ok);
}

// Asks Cloudflare whether the form's spam check was really passed. Returns:
//   off (no secret set), passed, missing (nothing sent with the form), failed (forged, reused or
//   expired), broken (Cloudflare refused the secret key), unknown (Cloudflare couldn't be reached).
const VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
async function spamCheck(env, request, token) {
  if (!env.TURNSTILE_SECRET) return 'off';
  if (!token) return 'missing';
  // Local testing only: a stand-in for Cloudflare.
  const url = env.DOCS_DEV === '1' && env.TURNSTILE_VERIFY_URL ? env.TURNSTILE_VERIFY_URL : VERIFY;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token.slice(0, 2048), remoteip: request.headers.get('cf-connecting-ip') || undefined }),
    });
    const data = await res.json();
    if (data.success) return 'passed';
    const codes = data['error-codes'] || [];
    if (codes.some((c) => /input-secret/.test(c))) {
      console.error('[enquiry] Turnstile refused TURNSTILE_SECRET');
      return 'broken';
    }
    return codes.includes('internal-error') ? 'unknown' : 'failed';
  } catch {
    return 'unknown';
  }
}

// Junk that gets past the honeypot. A form-filling bot puts the same thing in every box, or pastes
// this site's own address as "their" website: nobody real does either, so those get the quiet
// "sent" and nothing happens. A message that is only a link is less certain, so it still reaches
// Anthony, marked as possible spam, but nobody is emailed a thank-you and no news tick is kept.
const squash = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
function automated(d, { script, started }) {
  // The form's own script always says when the form was opened; a scripted send without it isn't the form.
  if (script && !started) return 'junk';
  if (/:\/\/|www\./i.test(d.name)) return 'junk';
  if (/(^|[^a-z0-9-])anthonyis\.uk/i.test(d.website)) return 'junk';
  if (d.message && d.website && squash(d.message) === squash(d.website)) return 'junk';
  if (/^\W*(https?:\/\/|www\.)\S+\W*$/i.test(d.message)) return 'suspect';
  return '';
}

export async function enquiry(request, env, ctx) {
  const wantsJson = (request.headers.get('accept') || '').includes('application/json');
  const reply = (ok, error, status) =>
    wantsJson
      ? json(ok ? { ok: true } : { ok: false, error }, status || (ok ? 200 : 400))
      : Response.redirect(new URL(ok ? '/contact/thanks/' : '/contact/?enquiry=error#start-a-project', request.url), 303);

  if (request.method !== 'POST') return json({ error: 'Not found' }, 404);

  let form;
  try {
    form = await request.formData();
  } catch {
    return reply(false, 'The form could not be read. Please try again.');
  }
  const get = (k) => String(form.get(k) || '').trim().slice(0, LIMITS[k] || 200);
  const d = {
    name: get('name'),
    email: get('email'),
    website: get('website'),
    budget: get('budget'),
    message: get('message'),
    found: get('found'),
    page: get('page'),
    // The unticked "occasional news" box. Only an explicit tick counts.
    news: String(form.get('news') || '') === 'yes',
  };

  // Honeypot, too fast or a junk rule: it looks automated. Whether it is dropped waits for Cloudflare's
  // check below. The "company" honeypot is kept apart: a phone's autofill can fill it for a real person,
  // so with a passed check it is an ordinary enquiry. Without one it is a bot filling every box it knows,
  // and it is dropped as it always was. (The box was out of the form for a few hours on 29 December 2026
  // and bot spam came straight through, flagged, because those bots do not fill hp_empty.)
  const started = Number(form.get('t'));
  let junk = String(form.get('hp_empty') || '') !== '' || Boolean(started && Date.now() - started < MIN_FILL_MS);
  const oldTrap = String(form.get('company') || '') !== '';

  if (!d.name || !EMAIL.test(d.email)) return junk ? reply(true) : reply(false, 'Please add your name and a valid email address.');

  const bot = automated(d, { script: wantsJson, started });
  if (bot === 'junk') junk = true;
  if (bot === 'suspect') {
    d.suspect = 'link';
    d.news = false;
  }
  // The lead's id, made now so the email to Anthony can link straight to it.
  d.token = newToken();

  if ((!env.RESEND_API_KEY || !env.ENQUIRY_FROM) && env.DOCS_DEV !== '1') {
    return reply(false, `The form isn't connected yet. Please email ${env.ENQUIRY_TO || TO} instead.`, 503);
  }
  if (!(await underLimit(env, request))) {
    return reply(false, `Too many tries in a short time. Please wait a minute, or email ${env.ENQUIRY_TO || TO}.`, 429);
  }

  // The spam check, after the rate limit so the form can't be used to hammer Cloudflare.
  d.check = await spamCheck(env, request, String(form.get('cf-turnstile-response') || ''));
  if (oldTrap && d.check !== 'passed') {
    console.log('[enquiry] dropped as automated (old trap)');
    return reply(true);
  }
  if (junk) {
    // Looks automated and did not pass the check: pretend it worked, send nothing.
    if (d.check !== 'passed') {
      console.log('[enquiry] dropped as automated');
      return reply(true);
    }
    // Looks automated but passed the check: it goes to Anthony, flagged, in case it is a person.
    d.suspect = 'rule';
    d.news = false;
  }
  if (d.check === 'failed') {
    return reply(false, `The spam check didn't pass. Please try again, or email ${env.ENQUIRY_TO || TO}.`);
  }
  if (d.check === 'missing' && !d.suspect) {
    d.suspect = 'check';
    d.news = false;
  }

  // The second button in his email: rejects this lead without logging in (docs/reject.js). Never a
  // reason for the enquiry not to reach him.
  d.reject = await rejectLink(env, d.token).catch(() => '');
  // The email to Anthony goes now. Nothing else decides whether he hears about an enquiry.
  const sent = await send(env, { to: [env.ENQUIRY_TO || TO], reply_to: d.email, ...enquiryNotice(d) });
  if (!sent) {
    return reply(false, `Sorry, that didn't send. Please try again, or email ${env.ENQUIRY_TO || TO}.`, 502);
  }
  // A store snapshot for an enquiry that gave a website: after the response, and never a reason for the
  // form to fail. No email is held for it.
  const snapshot = !d.suspect && d.website && safeSite(d.website)
    ? queueSnapshot(env, { token: d.token, website: d.website }).catch((e) => console.error('[enquiry] snapshot not queued:', e.message))
    : null;

  // The thank-you to the sender: after the response, and never a reason for the form to fail.
  const thanks = (async () => {
    if (d.suspect || !(await firstToday(request, d.email))) return;
    const ok = await send(env, { to: [d.email], reply_to: env.ENQUIRY_TO || TO, ...enquiryReceivedEmail({ name: d.name }) });
    if (!ok) console.error('[enquiry] thank-you email did not send');
  })();
  // The lead for the admin's Leads page, saved to Drive after the response.
  const lead = newLead({ ...d, source: d.suspect ? 'Website form (possible spam)' : undefined });
  const save = createDoc(env, lead, leadFileName(lead)).catch((e) => console.error('[enquiry] lead not saved:', e.message));

  const after = Promise.all([thanks, save, snapshot]);
  if (ctx?.waitUntil) ctx.waitUntil(after);
  else await after;
  return reply(true);
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
