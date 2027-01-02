// Client documents on docs.anthonyis.uk: quotes, contracts and invoices, each at an unguessable link.
//
//   /quote/<token>/                 the quote
//   /quote/<token>/contract/        its contract (signing panel until signed)
//   /quote/<token>/quote.pdf        PDFs of the same pages (also contract.pdf)
//   /quote/<token>/sign/code        POST: email a one-time code to the signer
//   /quote/<token>/sign/confirm     POST: check the code and record the signature
//   /quote/<token>/sign/finalise    POST: signed PDFs to Drive, email both sides, draft the deposit invoice
//   /invoice/<token>/               the invoice (and invoice.pdf)
//   /admin/                         Anthony's list of documents and actions
//   /admin/samples/                 made-up sample documents and emails, for checking the design
//   /                               redirects to anthonyis.uk
//
// Document data lives as JSON files in Anthony's Google Drive, read and written through the Drive
// bridge (bridge.js). How it all fits together: worker/docs/README.md.
//
// Settings (Cloudflare dashboard > Worker > Settings > Variables and secrets). Add them as secrets:
// plain-text variables set in the dashboard are wiped by the next deploy.
//   DOCS_SECRET     any long random string; signs the code and login cookies
//   BRIDGE_URL      the Drive bridge web app URL
//   BRIDGE_KEY      shared with the Drive bridge
//   RESEND_API_KEY  already set for the enquiry form; sends codes and notices
//   ADMIN_EMAIL     optional, defaults to hello@anthonyis.uk
//
// Security (README "Security"): unguessable links, a strict CSP on every page (security.js), rate
// limits per IP, POSTs only from this site, signing only from the client's own email domain with a
// one-time code, admin login by emailed code with a notice on every login, and a Withdraw switch.

import { esc, money, fmtDate, fmtDateTime, today, addDays, shell, masthead, eyebrow, COMPANY, PAYMENT_DAYS, plusVat } from './shared.js';
import { renderQuote, quoteTotals, stageAmounts, stageLabel } from './quote.js';
import { renderContract, signedContractPage, fingerprintSource } from './contract.js';
import { renderInvoice, invoiceTotals } from './invoice.js';
import { renderAdmin, renderLogin } from './admin.js';
import { renderLeads, leadAction, newLead, leadFileName, isLead, expired, replyDefaults } from './leads.js';
import { queueSnapshot, dropSnapshot, muteSnapshot, snapshotsByLead, snapshotImage } from '../insights/snapshot.js';
import { checkRejectLink, rejectLead, restoreLead, rejectPage } from './reject.js';
import { linkSigned, clientFor } from '../insights/pictures.js';
import { projectOf, packNotice, claimPackNotice } from '../insights/pack.js';
import { ensureSchema as ensureInsights } from '../insights/db.js';
import { getDoc, putDoc, createDoc, listDocs, removeLead, getSettings, savePdf, sendEmail, nextInvoiceSeq, BridgeError } from './bridge.js';
import { renderPdfs, toBase64 } from './pdf.js';
import { sendReminder, reminderDate } from './reminders.js';
import { resend } from './mail.js';
import { seal, unseal, hmac, sha256Hex, newCode, newToken, getCookie, cookie, same } from './auth.js';
import { page as html, headers, allowed, codeAllowed, cachedPdf } from './security.js';
import { quoteEmail, signedEmail, invoiceEmail, signCodeEmail, loginCodeEmail, loginNotice, signedNotice, signatureTest, leadReplyEmail } from './emails.js';
import { samplePage, samplePdfHtml, samplePdfView, samplesIndex, signaturePage, SAMPLE_QUOTE } from './samples.js';

function json(data, status = 200, extra = {}) {
  const h = new Headers({ 'content-type': 'application/json', ...headers() });
  for (const [k, v] of Object.entries(extra)) for (const one of [].concat(v)) h.append(k, one);
  return new Response(JSON.stringify(data), { status, headers: h });
}
const pdfResponse = (bytes, name) =>
  new Response(bytes, { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="${name}"`, ...headers() } });
const tooMany = (request) =>
  request.method === 'GET'
    ? message('', 'Too many requests', 'Please wait a minute and try again.', 429)
    : json({ ok: false, error: 'Too many tries in a short time. Please wait a minute and try again.' }, 429);

// One PDF, from the cache when the same page was rendered before. Fresh renders are rate limited.
async function pdfOf(request, env, ctx, origin, page, name) {
  const render = async (h) => (await renderPdfs(env, [h]))[0];
  const bytes = await cachedPdf(env, ctx, origin, page, render, () => allowed(env, 'DOCS_RL_PDF', request));
  return bytes ? pdfResponse(bytes, name) : tooMany(request);
}

const CODE_MINUTES = 10;
const ADMIN_DAYS = 14;

const pad = (n) => String(n).padStart(2, '0');
const fileBase = (d, kind) => `Anthonyis_${d.key}_${kind}_${pad(d.seq || 1)}`;
const adminEmail = (env) => env.ADMIN_EMAIL || COMPANY.email;

// Is this request from a logged-in admin? Also used by the comment tool on the sample pages.
export async function adminSession(request, env) {
  return Boolean(await unseal(env.DOCS_SECRET, getCookie(request, 'doc_admin')));
}

// POSTs must come from a page on this site (browsers always send Origin with a POST).
const fromHere = (request, url) => request.headers.get('origin') === url.origin;

function message(base, title, text, status = 404) {
  const body = `${masthead('Document', '')}<h1>${eyebrow('Anthony is Freelance')}${esc(title)}</h1><p>${esc(text)}</p>`;
  return html(shell({ title, base, body }), status);
}

// The reject button in Anthony's own enquiry emails (reject.js): /lead/<token>/reject/ shows one
// button, and only pressing it (a POST from this page) moves the lead to Not a fit. /restore/ is its
// Undo. No login: the link is signed for that lead and runs out after 30 days.
async function leadLink(request, env, url, [token, action, ...more]) {
  const base = url.origin;
  // These pages post a plain form back to this site, so the browser must say where the post came
  // from: the docs-wide "no-referrer" makes it send "Origin: null" on a form post.
  const show = (view, lead, status = 200) => html(rejectPage({ base, lead, view, query: url.search }), status, { 'referrer-policy': 'same-origin' });
  if (more.length || (action !== 'reject' && action !== 'restore')) return show('gone', null, 404);
  const post = request.method === 'POST';
  if (!post && request.method !== 'GET') return json({ ok: false, error: 'Not found' }, 404);
  if (!post && !url.pathname.endsWith('/')) return Response.redirect(`${base}${url.pathname}/${url.search}`, 301);
  if (post && !fromHere(request, url)) return json({ ok: false, error: 'Not allowed.' }, 403);
  if (!(await allowed(env, post ? 'DOCS_RL_POST' : 'DOCS_RL_READ', request))) return tooMany(request);

  const link = await checkRejectLink(env, token, url.searchParams.get('u'), url.searchParams.get('k'));
  if (link === 'bad') return show('gone', null, 404);
  if (link === 'expired') return show('expired', null, 410);
  // Always the latest from Drive: the page says what the lead is now, and a press changes it.
  const lead = await getDoc(env, token, { fresh: true });
  if (!isLead(lead)) return show('gone', null, 404);
  const page = `${base}/lead/${token}/reject/${url.search.replace(/&was=undone$/, '')}`;

  if (post) {
    const next = action === 'reject' ? rejectLead(lead) : restoreLead(lead);
    if (next) {
      await putDoc(env, next);
      // Rejected before its store snapshot email went: that email is not sent. The snapshot stays on the lead.
      if (action === 'reject') await muteSnapshot(env, token).catch((e) => console.error('[docs] snapshot email not stopped:', e.message));
    }
    return Response.redirect(`${page}${action === 'restore' && next ? '&was=undone' : ''}`, 303);
  }
  if (action === 'restore') return Response.redirect(page, 302);
  if (lead.status === 'lost') return show('done', lead);
  if (lead.status === 'won') return show('won', lead);
  return show(url.searchParams.get('was') === 'undone' ? 'undone' : 'confirm', lead);
}

// Returns null for paths that aren't documents, so the site handles them.
export async function docs(request, env, ctx) {
  const url = new URL(request.url);
  const base = url.origin;
  const parts = url.pathname.split('/').filter(Boolean);

  try {
    if (!parts.length) return Response.redirect('https://anthonyis.uk/', 302);
    if (parts[0] === 'admin') return await admin(request, env, url, parts.slice(1), ctx);
    if (parts[0] === 'lead') return await leadLink(request, env, url, parts.slice(1));
    const kind = parts[0];
    if (kind !== 'quote' && kind !== 'invoice') return null;
    const token = parts[1];
    if (!token) return message(base, 'Not found', 'This link is not a document.');
    const rest = parts.slice(2).join('/');

    // Pages always end in a slash (site rule); PDFs and POST routes don't.
    if (request.method === 'GET' && !url.pathname.endsWith('/') && !rest.endsWith('.pdf')) {
      return Response.redirect(`${base}${url.pathname}/`, 301);
    }

    if (request.method === 'POST' && kind === 'quote' && rest.startsWith('sign/')) {
      if (!fromHere(request, url)) return json({ ok: false, error: 'Not allowed.' }, 403);
      if (!(await allowed(env, 'DOCS_RL_POST', request))) return tooMany(request);
      if (token === SAMPLE_QUOTE) return sampleSign(rest.slice(5));
      return await sign(request, env, url, token, rest.slice(5), ctx);
    }
    if (request.method !== 'GET') return json({ ok: false, error: 'Not found' }, 404);

    if (!(await allowed(env, 'DOCS_RL_READ', request))) return tooMany(request);

    // Page views read the short-lived copy (bridge.js), so they don't wait on Drive each time.
    const [doc, isAdmin] = await Promise.all([getDoc(env, token), adminSession(request, env)]);
    if (!doc || doc.deleted || doc.type !== kind) return message(base, 'Document not found', `This link doesn't match a document. Check the link, or email ${COMPANY.email}.`);
    if (doc.state?.withdrawnAt && !isAdmin) {
      return message(base, 'Document withdrawn', `This ${kind} is no longer available. Please email ${COMPANY.email} if you need a copy.`, 410);
    }
    // Only the contract and the invoice need the settings (signature, bank details).
    const settings = doc.type === 'invoice' || rest.startsWith('contract') ? await getSettings(env) : {};

    // First view by the client moves a sent document to "viewed".
    if (!isAdmin && doc.state?.sentAt && !doc.state.viewedAt && !rest) {
      doc.state.viewedAt = new Date().toISOString();
      ctx?.waitUntil(stamp(env, token, 'viewedAt').catch(() => {}));
    }

    if (doc.type === 'quote') {
      // A quote sent for review (doc.forReview) has no contract to open until accepting is switched on.
      if (doc.forReview && !doc.state?.signedAt && rest.startsWith('contract')) return Response.redirect(`${base}/quote/${token}/`, 302);
      // Pressing Accept on the quote opens the contract: the first time the client does, note it.
      if (rest === 'contract' && !isAdmin && doc.state?.sentAt && !doc.state.acceptedAt && !doc.state.signedAt) {
        doc.state.acceptedAt = new Date().toISOString();
        ctx?.waitUntil(stamp(env, token, 'acceptedAt').catch(() => {}));
      }
      if (!rest) return html(renderQuote(doc, { base, depositInvoice: await depositInvoiceOf(env, doc) }));
      if (rest === 'contract') return html(contractPage(doc, { base, settings, depositInvoice: await depositInvoiceOf(env, doc) }));
      if (rest === 'quote.pdf') {
        return pdfOf(request, env, ctx, base, renderQuote(doc, { base, pdf: true }), `${fileBase(doc, 'Quote')}.pdf`);
      }
      if (rest === 'contract.pdf') {
        const page = doc.state?.contractHtml || renderContract(doc, { base, settings, pdf: true });
        return pdfOf(request, env, ctx, base, page, `${fileBase(doc, 'Contract')}.pdf`);
      }
    }
    if (doc.type === 'invoice') {
      if (!rest) return html(renderInvoice(doc, { base, settings }));
      if (rest === 'invoice.pdf') {
        return pdfOf(request, env, ctx, base, renderInvoice(doc, { base, settings, pdf: true }), `${fileBase(doc, 'Invoice')}.pdf`);
      }
    }
    return message(base, 'Not found', 'This page is not part of the document.');
  } catch (e) {
    console.error('[docs]', e);
    const text = e instanceof BridgeError
      ? `The document store didn't answer just now. Please try again in a minute, or email ${COMPANY.email}.`
      : `Something went wrong. Please try again in a minute, or email ${COMPANY.email}.`;
    if (request.method === 'POST') return json({ ok: false, error: text }, 500);
    return message(base, 'Something went wrong', text, 500);
  }
}

// Notes the first time a client opens a document, or opens the contract from the quote. It reads
// the latest from Drive first, so a page shown from the short-lived copy never writes old data back.
async function stamp(env, token, field) {
  const doc = await getDoc(env, token, { fresh: true });
  if (!doc?.state?.sentAt || doc.state[field] || (field === 'acceptedAt' && doc.state.signedAt)) return;
  doc.state[field] = new Date().toISOString();
  await putDoc(env, doc);
}

// After signing, the contract page is the snapshot taken at the moment of signing, with the
// "what's next" panel above it on screen (signedContractPage in contract.js).
function contractPage(doc, { base, settings, depositInvoice }) {
  if (doc.state?.contractHtml) return signedContractPage(doc.state.contractHtml, doc, { depositInvoice });
  return renderContract(doc, { base, settings });
}

// The deposit invoice of a signed quote, once it has been sent to the client. Until then the
// client is told it will follow by email, and never sees a draft.
async function depositInvoiceOf(env, doc) {
  const ref = (doc.state?.invoices || []).find((i) => Number(i.stage) === 0);
  if (!doc.state?.signedAt || !ref?.token) return null;
  try {
    const inv = await getDoc(env, ref.token);
    if (!inv || inv.type !== 'invoice' || inv.state?.withdrawnAt || !inv.state?.sentAt) return null;
    return { token: inv.token, number: inv.number, paid: inv.state.status === 'paid', paidAt: inv.state.paidAt };
  } catch {
    return null;
  }
}

/* ---------- Signing ---------- */

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const clip = (v, n) => String(v || '').trim().slice(0, n);

// Who may sign: the person the quote was sent to, anyone at the same company email domain, or
// anyone listed in contract.signers (addresses, or domains as "@example.com"). Shared webmail
// domains only allow the exact address, since anyone can have a Gmail account.
const WEBMAIL = new Set(('gmail.com googlemail.com outlook.com hotmail.com hotmail.co.uk live.com live.co.uk msn.com yahoo.com '
  + 'yahoo.co.uk ymail.com icloud.com me.com mac.com aol.com protonmail.com proton.me pm.me gmx.com gmx.co.uk btinternet.com '
  + 'sky.com virginmedia.com talktalk.net zoho.com mail.com').split(' '));
function maySign(doc, email) {
  const domain = email.split('@')[1];
  const listed = (doc.contract?.signers || []).map((s) => String(s).trim().toLowerCase());
  const contact = String(doc.client?.contact?.email || '').toLowerCase();
  if (email === contact || listed.includes(email) || listed.includes(`@${domain}`)) return { ok: true };
  const home = contact.split('@')[1];
  if (home && domain === home && !WEBMAIL.has(home)) return { ok: true };
  return {
    ok: false,
    error: home && !WEBMAIL.has(home)
      ? `Please use your @${home} email address. If someone else is signing, email ${COMPANY.email} and I'll add them.`
      : `Please use the email address the quote was sent to. If someone else is signing, email ${COMPANY.email} and I'll add them.`,
  };
}

// The sample contract: sending a code works, so the panel can be checked; signing is switched off.
function sampleSign(step) {
  if (step === 'code') return json({ ok: true, devCode: '123456' });
  return json({ ok: false, error: 'This is a sample, so signing is switched off here. For a real contract, this is where it would be signed.' }, 400);
}

async function readJson(request) {
  if (!(request.headers.get('content-type') || '').includes('application/json')) return null;
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function sign(request, env, url, token, step, ctx) {
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: 'The request could not be read.' }, 400);
  if (!env.DOCS_SECRET) return json({ ok: false, error: `Online signing isn't switched on yet. Please email ${COMPANY.email}.` }, 503);

  // Signing changes the document, so it always works from the latest in Drive.
  const doc = await getDoc(env, token, { fresh: true });
  if (!doc || doc.type !== 'quote') return json({ ok: false, error: 'This contract was not found.' }, 404);
  if (doc.state?.withdrawnAt) return json({ ok: false, error: `This quote has been withdrawn. Please email ${COMPANY.email}.` }, 410);
  const signed = Boolean(doc.state?.signedAt);

  if (step === 'finalise') {
    if (!signed) return json({ ok: false, error: 'This contract has not been signed yet.' }, 400);
    const result = await finalise(env, doc, url.origin, ctx);
    return json({ ok: true, ...result });
  }

  if (signed) return json({ ok: false, error: 'This contract is already signed.' }, 409);
  if (doc.forReview) return json({ ok: false, error: `This quote is for review and can't be accepted yet. Please email ${COMPANY.email}.` }, 409);
  if (doc.validUntil && doc.validUntil < today()) return json({ ok: false, error: `This quote has expired. Please email ${COMPANY.email}.` }, 410);

  if (step === 'code') {
    const email = clip(body.email, 200).toLowerCase();
    if (!EMAIL_RE.test(email)) return json({ ok: false, error: 'Please add a valid email address.' }, 400);
    const who = maySign(doc, email);
    if (!who.ok) return json({ ok: false, error: who.error }, 403);
    const code = newCode();
    const sealed = await seal(env.DOCS_SECRET, { t: token, e: email, n: newToken(8), h: await hmac(env.DOCS_SECRET, `${code}|${token}|${email}`), a: 0 }, CODE_MINUTES * 60);
    await resend(env, { to: email, ...signCodeEmail({ code, name: body.name, doc }) });
    return json({ ok: true, ...(env.DOCS_DEV === '1' ? { devCode: code } : {}) }, 200, { 'set-cookie': cookie('doc_code', sealed, CODE_MINUTES * 60) });
  }

  if (step === 'confirm') {
    const pending = await unseal(env.DOCS_SECRET, getCookie(request, 'doc_code'));
    const email = clip(body.email, 200).toLowerCase();
    if (!pending || pending.t !== token) return json({ ok: false, error: 'That code has expired. Please send a new one.' }, 400);
    if (pending.a >= 5) return json({ ok: false, error: 'Too many tries. Please send a new code.' }, 429);
    if (pending.e !== email) return json({ ok: false, error: 'The email address changed since the code was sent. Please send a new code.' }, 400);
    if (!(await codeAllowed(env, pending.n))) return json({ ok: false, error: 'Too many tries. Please wait a minute, or send a new code.' }, 429);
    const expect = await hmac(env.DOCS_SECRET, `${clip(body.code, 6)}|${token}|${email}`);
    if (!same(expect, pending.h)) {
      const retry = await seal(env.DOCS_SECRET, { ...pending, exp: undefined, a: (pending.a || 0) + 1 }, Math.max(1, Math.round((pending.exp - Date.now()) / 1000)));
      return json({ ok: false, error: "That code isn't right. Please check the email and try again." }, 400, { 'set-cookie': cookie('doc_code', retry, CODE_MINUTES * 60) });
    }

    const f = {
      legalName: clip(body.legalName, 160),
      companyNumber: clip(body.companyNumber, 20),
      vatNumber: clip(body.vatNumber, 24),
      address: clip(body.address, 300),
      name: clip(body.name, 120),
      position: clip(body.position, 120),
      email,
    };
    if (!f.legalName || !f.address || !f.name || !f.position) return json({ ok: false, error: 'Please complete your company and personal details.' }, 400);
    if (doc.client?.vatRequired && !f.vatNumber) return json({ ok: false, error: 'Please add your VAT number. It goes on your invoices.' }, 400);
    const image = String(body.image || '');
    if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(image) || image.length > 1_500_000) {
      return json({ ok: false, error: 'The signature could not be read. Please clear it and sign again.' }, 400);
    }

    const settings = await getSettings(env);
    const signedAt = new Date().toISOString();
    doc.state = {
      ...(doc.state || {}),
      status: 'signed',
      signedAt,
      signature: {
        ...f,
        method: ['draw', 'type', 'upload'].includes(body.method) ? body.method : 'draw',
        image,
        signedAt,
        ip: request.headers.get('cf-connecting-ip') || '',
        userAgent: clip(request.headers.get('user-agent'), 300),
        fingerprint: await sha256Hex(fingerprintSource(doc)),
      },
    };
    // The record of what was signed: the contract exactly as it stood, kept with the data.
    doc.state.contractHtml = renderContract(doc, { base: url.origin, settings, pdf: true });
    await putDoc(env, doc);
    return json({ ok: true }, 200, { 'set-cookie': cookie('doc_code', '', 0) });
  }

  return json({ ok: false, error: 'Not found' }, 404);
}

// Everything that follows a signature. Safe to run again: each step is skipped once done.
async function finalise(env, doc, base, ctx) {
  const s = doc.state;
  if (s.finalisedAt) return { already: true };
  if (s.finalisingAt && Date.now() - Date.parse(s.finalisingAt) < 2 * 60 * 1000) return { busy: true };
  s.finalisingAt = new Date().toISOString();
  await putDoc(env, doc);

  const settings = await getSettings(env);
  const [contractPdf, quotePdf] = await renderPdfs(env, [s.contractHtml, renderQuote(doc, { base, pdf: true })]);
  const contractFile = await savePdf(env, { kind: 'contract', name: `${fileBase(doc, 'Contract')}.pdf`, base64: toBase64(contractPdf) });
  const quoteFile = await savePdf(env, { kind: 'quote', name: `${fileBase(doc, 'Quote')}.pdf`, base64: toBase64(quotePdf) });
  s.contractFileId = contractFile.id;
  s.quoteFileId = quoteFile.id;

  const sig = s.signature;
  const to = [...new Set([sig.email, doc.client?.contact?.email].filter(Boolean).map((e) => e.toLowerCase()))];
  const deposit = stageAmounts(doc)[0];
  await sendEmail(env, {
    to,
    ...signedEmail({ base, doc, sig, deposit }),
    attachments: [{ fileId: contractFile.id }, { fileId: quoteFile.id }],
  });

  let invoice = null;
  if (deposit && !(s.invoices || []).some((i) => Number(i.stage) === 0)) invoice = await createStageInvoice(env, doc, 0);

  s.finalisedAt = new Date().toISOString();
  delete s.finalisingAt;
  await putDoc(env, doc);

  await resend(env, { to: adminEmail(env), ...signedNotice({ base, doc, sig, to, invoice, deposit }) })
    .catch((e) => console.error('[docs] notice', e));

  // The link-up (claude/link-up-build-spec.md): the client is tied to insights and its "before" pictures
  // are queued, and the quote's lead moves to Won. After the response, and never a reason for the signing
  // to fail: afterSigned() catches everything.
  const after = afterSigned(env, doc);
  if (ctx?.waitUntil) ctx.waitUntil(after);
  else await after;

  return { invoice: invoice?.number || null };
}

// A quote made from an enquiry carries that lead's token (quote.lead). The lead moves forward with the
// quote, to Quoted when it is sent and Won when it is signed, and never backwards: a lead he has already
// moved further on, or marked as not a fit, is left as it is.
const LEAD_ORDER = ['new', 'replied', 'call', 'quoted', 'won'];
async function moveLead(env, token, to) {
  if (!token) return false;
  const lead = await getDoc(env, String(token), { fresh: true }).catch(() => null);
  if (!lead || lead.deleted || !isLead(lead)) return false;
  const from = LEAD_ORDER.indexOf(lead.status || 'new');
  if (from < 0 || from >= LEAD_ORDER.indexOf(to)) return false;
  await putDoc(env, { ...lead, status: to, statusAt: new Date().toISOString() });
  return true;
}

async function afterSigned(env, doc) {
  try {
    let website = String(doc.client?.website || '');
    if (!website && doc.lead) {
      const lead = await getDoc(env, String(doc.lead)).catch(() => null);
      if (lead && isLead(lead)) website = String(lead.website || '');
    }
    const linked = await linkSigned(env, { key: doc.key, name: doc.client?.name, website });
    if (!linked.ok) console.error('[docs] link-up at signing:', linked.error);
    await moveLead(env, doc.lead, 'won');
  } catch (e) {
    console.error('[docs] link-up at signing failed:', e.message);
  }
}

// When an invoice is marked paid and it completes the project (every stage of its signed quote is paid),
// Anthony gets one notice that the case study pack is ready. Sent once per client. Never throws.
async function afterPaid(env, invoice, base) {
  try {
    if (!invoice.key || !env.INSIGHTS_DB) return;
    const docs = await listDocs(env);
    // The list may be a moment behind this change, so this invoice counts as paid whatever it says.
    const project = projectOf(docs.map((d) => (d.token === invoice.token ? { ...d, state: { ...(d.state || {}), status: 'paid', paidAt: invoice.state?.paidAt } } : d)), invoice.key);
    if (!project.allPaid) return;
    await ensureInsights(env);
    const brand = await clientFor(env, { key: invoice.key, name: project.quote?.client?.name || invoice.client?.name, website: project.quote?.client?.website || '' });
    if (!brand || !(await claimPackNotice(env, brand.id))) return;
    await resend(env, { to: adminEmail(env), ...packNotice({ brand, title: project.quote?.title || '', base: base.replace('//docs.', '//insights.') }) });
  } catch (e) {
    console.error('[docs] case study pack notice failed:', e.message);
  }
}

async function createStageInvoice(env, quote, index) {
  const stage = stageAmounts(quote)[index];
  if (!stage) throw new Error('That payment stage does not exist.');
  const seq = await nextInvoiceSeq(env, quote.key);
  const sig = quote.state?.signature || {};
  const issued = today();
  const invoice = {
    type: 'invoice',
    token: newToken(),
    key: quote.key,
    seq,
    number: `${quote.key}_${pad(seq)}`,
    issued,
    due: addDays(issued, PAYMENT_DAYS),
    title: quote.title,
    project: quote.title,
    kind: 'stage',
    ...(quote.noVat ? { noVat: true } : {}),
    rate: quote.pricing?.rate || 8000,
    quoteToken: quote.token,
    quoteNumber: quote.number,
    stageIndex: index,
    client: {
      name: quote.client?.name,
      legalName: sig.legalName || quote.client?.legalName || '',
      companyNumber: sig.companyNumber || quote.client?.companyNumber || '',
      address: sig.address || quote.client?.address || '',
      vatNumber: sig.vatNumber || quote.client?.vatNumber || '',
      contact: { name: sig.name || quote.client?.contact?.name, email: sig.email || quote.client?.contact?.email },
    },
    lines: [{
      description: stageLabel(stage),
      detail: `${stage.percent}% of the ${money(quoteTotals(quote).subtotal)}${plusVat(quote)} project total, ${stage.due.charAt(0).toLowerCase()}${stage.due.slice(1)}. Quote ${quote.number}.`,
      amount: stage.net,
    }],
    state: { status: 'draft', createdAt: new Date().toISOString() },
  };
  await createDoc(env, invoice, `Anthonyis_${invoice.key}_Invoice_${pad(seq)}`);
  quote.state.invoices = [...(quote.state.invoices || []), { stage: index, token: invoice.token, number: invoice.number }];
  return invoice;
}

/* ---------- Admin ---------- */

async function admin(request, env, url, parts, ctx) {
  const base = url.origin;
  const session = await adminSession(request, env);
  const action = parts[0] || '';

  if (request.method === 'GET') {
    if (!(await allowed(env, 'DOCS_RL_READ', request))) return tooMany(request);
    if (action === 'samples' && session) return await samples(request, env, url, parts.slice(1), ctx);
    // The Leads page keeps its address while logged out (the login shows there), so a link from an
    // enquiry email lands on that lead once the code is entered.
    const leads = action === 'leads' && parts.length === 1;
    // A lead's snapshot picture (worker/insights/snapshot.js): /admin/leads/snapshot/<token>/phone.jpg or tall.jpg.
    if (action === 'leads' && parts[1] === 'snapshot' && parts.length === 4 && /^(phone|tall)\.jpg$/.test(parts[3])) {
      if (!session) return new Response('Not found', { status: 404 });
      const img = await snapshotImage(env, parts[2], parts[3].slice(0, -4)).catch(() => null);
      if (!img) return new Response('Not found', { status: 404 });
      return new Response(img.bytes, { headers: headers({ 'content-type': img.type, 'cache-control': 'private, max-age=300', 'content-security-policy': "default-src 'none'; sandbox" }) });
    }
    if ((action && !leads) || !url.pathname.endsWith('/')) return Response.redirect(`${base}/admin/${leads ? `leads/${url.search}` : ''}`, 302);
    if (!session) return html(renderLogin({ base, to: adminEmail(env) }));
    let docs = [];
    let error = '';
    try {
      docs = await listDocs(env);
    } catch (e) {
      error = e.message;
    }
    if (leads) {
      // Leads past their keep-by date (two years, or six for clients) are deleted as the page opens.
      const old = docs.filter((d) => isLead(d) && expired(d));
      if (old.length) {
        docs = docs.filter((d) => !old.includes(d));
        ctx?.waitUntil(Promise.all(old.map((l) => removeLead(env, l).then(() => dropSnapshot(env, l.token)).catch((e) => console.error('[docs] lead clean-up', e.message)))));
      }
      return html(renderLeads({ base, docs, error, snaps: await snapshotsByLead(env) }));
    }
    return html(renderAdmin({ base, docs, error, year: url.searchParams.get('year'), view: url.searchParams.get('view') }));
  }

  // POSTs: JSON from a page on this site only.
  if (!fromHere(request, url)) return json({ ok: false, error: 'Not allowed.' }, 403);
  if (!(await allowed(env, 'DOCS_RL_POST', request))) return tooMany(request);
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: 'The request could not be read.' }, 400);
  if (!env.DOCS_SECRET) return json({ ok: false, error: 'DOCS_SECRET is not set yet.' }, 503);

  const ip = request.headers.get('cf-connecting-ip') || '';
  const place = [request.cf?.city, request.cf?.country].filter(Boolean).join(', ');

  if (action === 'code') {
    const code = newCode();
    const sealed = await seal(env.DOCS_SECRET, { n: newToken(8), h: await hmac(env.DOCS_SECRET, `admin|${code}`), a: 0 }, CODE_MINUTES * 60);
    await resend(env, { to: adminEmail(env), ...loginCodeEmail({ code, ip, place }) });
    return json({ ok: true, to: adminEmail(env), ...(env.DOCS_DEV === '1' ? { devCode: code } : {}) }, 200, { 'set-cookie': cookie('doc_admin_code', sealed, CODE_MINUTES * 60) });
  }
  if (action === 'verify') {
    const pending = await unseal(env.DOCS_SECRET, getCookie(request, 'doc_admin_code'));
    if (!pending) return json({ ok: false, error: 'That code has expired. Please send a new one.' }, 400);
    if (pending.a >= 5) return json({ ok: false, error: 'Too many tries. Please send a new code.' }, 429);
    if (!(await codeAllowed(env, pending.n))) return json({ ok: false, error: 'Too many tries. Please wait a minute, or send a new code.' }, 429);
    if (!same(await hmac(env.DOCS_SECRET, `admin|${clip(body.code, 6)}`), pending.h)) {
      const retry = await seal(env.DOCS_SECRET, { n: pending.n, h: pending.h, a: (pending.a || 0) + 1 }, Math.max(1, Math.round((pending.exp - Date.now()) / 1000)));
      return json({ ok: false, error: "That code isn't right." }, 400, { 'set-cookie': cookie('doc_admin_code', retry, CODE_MINUTES * 60) });
    }
    const sessionCookie = await seal(env.DOCS_SECRET, { admin: 1 }, ADMIN_DAYS * 24 * 3600);
    // A notice on every login, so a login that wasn't Anthony is spotted straight away.
    const notice = resend(env, {
      to: adminEmail(env),
      ...loginNotice({ when: fmtDateTime(new Date().toISOString()), ip, place, ua: clip(request.headers.get('user-agent'), 200) }),
    }).catch((e) => console.error('[docs] login notice', e));
    if (ctx?.waitUntil) ctx.waitUntil(notice);
    return json({ ok: true }, 200, {
      'set-cookie': [cookie('doc_admin', sessionCookie, ADMIN_DAYS * 24 * 3600), cookie('doc_admin_code', '', 0)],
    });
  }
  if (action === 'logout') {
    return json({ ok: true }, 200, { 'set-cookie': cookie('doc_admin', '', 0) });
  }

  if (!session) return json({ ok: false, error: 'Please log in again.' }, 401);
  // A test of the Gmail signature, to Anthony only, from his Gmail.
  if (action === 'test-signatures') {
    await sendEmail(env, { to: [adminEmail(env)], ...signatureTest() });
    return json({ ok: true, message: `Test email sent to ${adminEmail(env)}.` });
  }
  if (action !== 'action') return json({ ok: false, error: 'Not found' }, 404);

  if (String(body.token || '').startsWith('SAMPLE')) return json({ ok: false, error: 'This is the sample admin page, so the buttons do nothing here.' }, 400);

  // A lead added by hand, for enquiries that didn't come through the form.
  if (body.action === 'lead-add') {
    const l = body.lead || {};
    if (!clip(l.name, 120)) return json({ ok: false, error: 'Please add a name.' }, 400);
    const lead = newLead({ token: newToken(), source: clip(l.source, 40) || 'Other', name: l.name, email: l.email, website: l.website, budget: l.budget, message: l.message });
    await createDoc(env, lead, leadFileName(lead));
    // Its store snapshot is queued by itself (no email: he is on the page). Never throws.
    const snap = lead.website ? await queueSnapshot(env, lead, { src: 'hand' }) : null;
    return json({ ok: true, message: snap?.ok ? `${lead.name} added. A snapshot of ${snap.host} is on its way.` : `${lead.name} added.` });
  }

  // Actions change the document, so they always work from the latest in Drive.
  const doc = await getDoc(env, String(body.token || ''), { fresh: true });
  if (!doc || doc.deleted) return json({ ok: false, error: 'Document not found.' }, 404);
  if (doc.type === 'lead') {
    // A reply written on the Leads page: sent from Anthony's Gmail, to the address on the lead only.
    if (body.action === 'lead-reply') {
      if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(doc.email || '')) return json({ ok: false, error: 'This lead has no email address to reply to.' }, 400);
      const text = clip(body.value, 5000);
      if (text.replace(/\s+/g, ' ') === replyDefaults(doc).body.replace(/\s+/g, ' ') || text.length < 20) return json({ ok: false, error: 'Write your reply first.' }, 400);
      const subject = clip(String(body.subject || '').replace(/[\r\n]+/g, ' '), 150) || replyDefaults(doc).subject;
      await sendEmail(env, { to: [doc.email], ...leadReplyEmail({ lead: doc, subject, text }) });
      // The email has gone, so a problem saving the record must not look like a failed send
      // (pressing Send again would email them twice).
      const now = new Date().toISOString();
      try {
        await putDoc(env, { ...doc, replies: [...(doc.replies || []), { at: now, subject }].slice(-20), ...(doc.status === 'new' || !doc.status ? { status: 'replied', statusAt: now } : {}) });
      } catch (e) {
        console.error('[docs] reply sent, lead not updated:', e.message);
        return json({ ok: true, message: `Reply sent to ${doc.email} from your Gmail, but the lead didn't update. Mark it replied by hand.` });
      }
      return json({ ok: true, message: `Reply sent to ${doc.email} from your Gmail.` });
    }
    // A snapshot of their store, asked for here: queued for the cron, no email, no daily cap.
    if (body.action === 'lead-snapshot') {
      const q = await queueSnapshot(env, doc, { src: 'hand' });
      return q.ok ? json({ ok: true, message: `Snapshot of ${q.host} queued. It takes a few minutes: reload the page to see it.` }) : json({ ok: false, error: q.error }, 400);
    }
    const r = leadAction(doc, body.action, body.value);
    if (r.error) return json({ ok: false, error: r.error }, 400);
    if (r.remove) {
      await removeLead(env, doc);
      // Its snapshot goes with it.
      await dropSnapshot(env, doc.token).catch((e) => console.error('[docs] snapshot not deleted:', e.message));
    } else await putDoc(env, r.lead);
    return json({ ok: true, message: r.message });
  }
  const settings = await getSettings(env);
  const now = new Date().toISOString();
  if (doc.state?.withdrawnAt && body.action !== 'restore') return json({ ok: false, error: 'Restore this document before sending it.' }, 400);

  switch (body.action) {
    case 'send-quote': {
      if (doc.type !== 'quote') break;
      const c = doc.client?.contact || {};
      if (!c.email) return json({ ok: false, error: 'This quote has no client email (client.contact.email).' }, 400);
      if (doc.sendVia) return json({ ok: false, error: `This quote goes out in the same email as ${doc.sendVia}. Send that one.` }, 400);
      // Quotes that go out together (doc.sendWith lists the other quotes' tokens): one email, with
      // every PDF attached. Each must be an open quote for the same contact.
      const others = [];
      for (const t of doc.sendWith || []) {
        const o = await getDoc(env, String(t), { fresh: true });
        if (!o || o.deleted || o.type !== 'quote') return json({ ok: false, error: 'A quote listed in sendWith was not found.' }, 400);
        if (o.state?.withdrawnAt || o.state?.signedAt) return json({ ok: false, error: `${o.number} is withdrawn or signed, so it can't go out with this quote.` }, 400);
        if (String(o.client?.contact?.email || '').toLowerCase() !== String(c.email).toLowerCase()) return json({ ok: false, error: `${o.number} is for a different contact, so it can't go out with this quote.` }, 400);
        others.push(o);
      }
      const all = [doc, ...others];
      for (const q of all) q.state = { ...(q.state || {}), status: 'sent', sentAt: q.state?.sentAt || now };
      const pdfs = await renderPdfs(env, all.map((q) => renderQuote(q, { base, pdf: true })));
      const files = [];
      for (let n = 0; n < all.length; n++) {
        files.push(await savePdf(env, { kind: 'quote', name: `${fileBase(all[n], 'Quote')}.pdf`, base64: toBase64(pdfs[n]) }));
      }
      await sendEmail(env, {
        to: [c.email],
        ...quoteEmail({ base, doc, total: quoteTotals(doc).total, others: others.map((q) => ({ doc: q, total: quoteTotals(q).total })) }),
        attachments: files.map((f) => ({ fileId: f.id })),
      });
      for (let n = 0; n < all.length; n++) {
        all[n].state.quoteFileId = files[n].id;
        await putDoc(env, all[n]);
      }
      // The link-up: a quote made from an enquiry moves that lead to Quoted.
      const quoted = Promise.all(all.map((q) => moveLead(env, q.lead, 'quoted').catch((e) => console.error('[docs] lead not moved to Quoted:', e.message))));
      if (ctx?.waitUntil) ctx.waitUntil(quoted);
      else await quoted;
      if (others.length) return json({ ok: true, message: `${all.map((q) => q.number).join(' and ')} sent to ${c.email} in one email and saved to Drive.` });
      return json({ ok: true, message: `Quote sent to ${c.email} and saved to Drive.` });
    }
    case 'finalise': {
      if (doc.type !== 'quote' || !doc.state?.signedAt) break;
      if (doc.state.finalisingAt) delete doc.state.finalisingAt;
      const r = await finalise(env, doc, base, ctx);
      return json({ ok: true, message: r.invoice ? `Done. Deposit invoice ${r.invoice} drafted.` : 'Done.' });
    }
    case 'create-invoice': {
      if (doc.type !== 'quote' || !doc.state?.signedAt) break;
      const i = Number(body.stage);
      if ((doc.state.invoices || []).some((x) => Number(x.stage) === i)) return json({ ok: false, error: 'That stage already has an invoice.' }, 409);
      const inv = await createStageInvoice(env, doc, i);
      await putDoc(env, doc);
      return json({ ok: true, message: `Invoice ${inv.number} drafted. Check it, then send it.` });
    }
    case 'send-invoice': {
      if (doc.type !== 'invoice') break;
      const c = doc.client?.contact || {};
      if (!c.email) return json({ ok: false, error: 'This invoice has no client email (client.contact.email).' }, 400);
      if (!doc.state?.sentAt) {
        doc.issued = today();
        doc.due = addDays(doc.issued, PAYMENT_DAYS);
      }
      doc.state = { ...(doc.state || {}), status: 'sent', sentAt: doc.state?.sentAt || now };
      const [bytes] = await renderPdfs(env, [renderInvoice(doc, { base, settings, pdf: true })]);
      const file = await savePdf(env, { kind: 'invoice', name: `${fileBase(doc, 'Invoice')}.pdf`, base64: toBase64(bytes), date: doc.issued });
      // client.invoiceCc: extra addresses copied in on invoices only, such as an accounts team.
      const cc = [...new Set((doc.client?.invoiceCc || []).map((e) => String(e).trim().toLowerCase()).filter((e) => e && e !== c.email.toLowerCase()))];
      await sendEmail(env, {
        to: [c.email],
        ...(cc.length ? { cc } : {}),
        ...invoiceEmail({ base, doc, total: invoiceTotals(doc).total }),
        attachments: [{ fileId: file.id }],
      });
      doc.state.fileId = file.id;
      await putDoc(env, doc);
      return json({ ok: true, message: `Invoice sent to ${[c.email, ...cc].join(' and ')} and saved to Drive.` });
    }
    case 'withdraw': {
      // The link stops working for the client (admin can still open it). Signed contracts stay.
      if (doc.type === 'quote' && doc.state?.signedAt) return json({ ok: false, error: 'A signed contract can\'t be withdrawn.' }, 400);
      doc.state = { ...(doc.state || {}), withdrawnAt: now };
      await putDoc(env, doc);
      return json({ ok: true, message: `${doc.number} withdrawn. Its link no longer works for the client.` });
    }
    case 'restore': {
      if (doc.state) delete doc.state.withdrawnAt;
      await putDoc(env, doc);
      return json({ ok: true, message: `${doc.number} restored. Its link works again.` });
    }
    case 'no-reminder':
    case 'allow-reminder': {
      if (doc.type !== 'invoice') break;
      const off = body.action === 'no-reminder';
      doc.state = { ...(doc.state || {}), noReminder: off };
      if (!off) delete doc.state.noReminder;
      await putDoc(env, doc);
      return json({ ok: true, message: off ? `No reminder will be sent for ${doc.number}.` : `${doc.number} will get its reminder on ${fmtDate(reminderDate(doc.due), 'long')}, or the next morning if that has passed.` });
    }
    case 'send-reminder': {
      if (doc.type !== 'invoice' || !doc.state?.sentAt || doc.state.status === 'paid') break;
      if (doc.state.reminderSentAt) return json({ ok: false, error: `The reminder for ${doc.number} has already gone.` }, 409);
      if (!doc.client?.contact?.email) return json({ ok: false, error: 'This invoice has no client email (client.contact.email).' }, 400);
      await sendReminder(env, doc, { base });
      return json({ ok: true, message: `Reminder for ${doc.number} sent from your Gmail.` });
    }
    case 'mark-paid': {
      if (doc.type !== 'invoice') break;
      doc.state = { ...(doc.state || {}), status: 'paid', paidAt: today() };
      await putDoc(env, doc);
      const paid = afterPaid(env, doc, base);
      if (ctx?.waitUntil) ctx.waitUntil(paid);
      else await paid;
      return json({ ok: true, message: `${doc.number} marked as paid.` });
    }
  }
  return json({ ok: false, error: 'That action does not apply to this document.' }, 400);
}

/* ---------- Samples (admin only) ---------- */

async function samples(request, env, url, parts, ctx) {
  const base = url.origin;
  const slug = parts[0] || '';
  let settings = {};
  try {
    settings = await getSettings(env);
  } catch {
    // Samples still show without the bridge; only the designer signature image is missing.
  }
  if (!slug) {
    if (!url.pathname.endsWith('/')) return Response.redirect(`${base}/admin/samples/`, 301);
    return html(samplesIndex({ base }));
  }
  if (slug.endsWith('.pdf')) {
    const page = samplePdfHtml(slug.slice(0, -4), { base, settings });
    if (!page) return message(base, 'Not found', 'There is no PDF for this sample.');
    return pdfOf(request, env, ctx, base, page, `Sample_${slug}`);
  }
  if (!url.pathname.endsWith('/')) return Response.redirect(`${base}${url.pathname}/`, 301);
  if (parts[1] === 'pdf') {
    const view = samplePdfView(slug, { base });
    return view ? html(view) : message(base, 'Not found', 'There is no PDF for this sample.');
  }
  if (parts.length > 1) return message(base, 'Not found', 'There is no sample with that name.');
  if (slug === 'signature') return html(signaturePage({ base }));
  const page = samplePage(slug, { base, settings, year: url.searchParams.get('year'), view: url.searchParams.get('view') });
  return page ? html(page) : message(base, 'Not found', 'There is no sample with that name.');
}
