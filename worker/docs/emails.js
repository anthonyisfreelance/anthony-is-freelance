// Every email the site sends, in one place so the wording is easy to change.
//
// Client emails (quote, signed contract, invoice) go from Anthony's Gmail through the Drive bridge;
// codes, notices and the enquiry emails go through Resend. Each email has a plain-text version and
// an HTML version built from the same copy.
//
// The design follows Figma (.docs page > Email flows): the logo and a document label across the
// top, serif body text, key facts in quiet rows, numbered boxes for "what happens next", a
// full-width blue button, then the signature (no logo, as the header carries it) and legal footer.
//
// Email clients are fussy, so the HTML is tables and inline styles only. Mint Grotesk loads in Apple
// Mail and iOS; Gmail and Outlook fall back to Arial Narrow / Arial, which keeps the same shape.
// Images and fonts come from the main site (public/email/, public/fonts/).

import { esc, money, fmtDate, COMPANY, PAYMENT_DAYS, inclVat } from './shared.js';

const SITE = 'https://anthonyis.uk';
const BLUE = '#0059FF';
const INK = '#111111';
const MUTED = '#393939';
const LINE = '#D8D8D8';
const BOX = '#F6F6F6';
export const DISPLAY = "'Mint Grotesk Display', 'Arial Narrow', Arial, Helvetica, sans-serif";
const SERIF = "'Source Serif Pro', Georgia, 'Times New Roman', serif";

export const PERSON = {
  name: 'Anthony Bliss',
  role: 'Freelance Shopify designer',
  award: '2× winner, UK eCommerce Awards 2026',
  phone: '01326 702184',
  phoneHref: '+441326702184',
  email: COMPANY.email,
  site: 'anthonyis.uk',
};

export const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || 'there';

// The greeting on client emails. A shared mailbox has no person behind it, so "Accounts",
// "Accounts Payable" or accounts@… gets "Hello," rather than "Hi Accounts," (Anthony,
// 19 December 2026: there isn't anyone called Accounts).
const ROLE = /^(accounts?|accounts? payable|ap|finance|billing|invoices?|admin|info|hello|team|office|enquiries|sales|support|payments?|purchasing|bookkeeping)$/i;
export function greeting(c = {}) {
  const name = String(c.name || '').trim();
  if (!name || ROLE.test(name) || ROLE.test(firstName(name))) return 'Hello,';
  return `Hi ${firstName(name)},`;
}

/* ---------- Building blocks ---------- */

// layout, p, note, facts, codeBlock, button, signOff, firstName, textSig and DISPLAY are also used by
// the insights emails (worker/insights/emails.js).

const mint = (size, colour, extra = '') => `font-family:${DISPLAY};font-size:${size}px;font-weight:500;color:${colour};${extra}`;
// The arrows as text, never emoji (the trailing selector asks for the text form).
const ARROW_UP = '&#8599;&#xFE0E;';
const ARROW_RIGHT = '&rarr;';

export const p = (html) => `<p style="margin:0 0 24px;font-family:${SERIF};font-size:16px;line-height:1.5;color:${INK}">${html}</p>`;
export const note = (html) => `<p style="margin:0 0 24px;font-family:${SERIF};font-size:16px;line-height:1.5;color:${MUTED}">${html}</p>`;
const label = (text) => `<p style="margin:0 0 8px;${mint(14, MUTED, 'line-height:1.3')}">${esc(text)}</p>`;

// The bulletproof button: table cells with the colour, so it shows even with images off. Full
// width, label on the left and arrow on the right, both linked.
// tight: a second button follows straight under it, so the gap below is 8px, not 24.
export function button(href, text, { tight = false } = {}) {
  const a = `display:block;${mint(16, '#FFFFFF', 'line-height:1;text-transform:uppercase;text-decoration:none')}`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 ${tight ? 8 : 24}px"><tr>
<td bgcolor="${BLUE}" style="background:${BLUE}"><a href="${esc(href)}" target="_blank" style="${a};padding:15px 8px 15px 16px">${esc(text)}</a></td>
<td bgcolor="${BLUE}" width="46" align="right" style="background:${BLUE};width:46px;text-align:right"><a href="${esc(href)}" target="_blank" style="${a};padding:15px 16px 15px 0" aria-hidden="true" tabindex="-1">${ARROW_RIGHT}</a></td>
</tr></table>`;
}

// The second, quieter button for an action that isn't the main one: the same shape, outlined.
export function ghostButton(href, text) {
  const a = `display:block;${mint(16, INK, 'line-height:1;text-transform:uppercase;text-decoration:none')}`;
  const edge = `border-top:1px solid ${INK};border-bottom:1px solid ${INK}`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px"><tr>
<td style="${edge};border-left:1px solid ${INK}"><a href="${esc(href)}" target="_blank" style="${a};padding:14px 8px 14px 15px">${esc(text)}</a></td>
<td width="46" align="right" style="${edge};border-right:1px solid ${INK};width:46px;text-align:right"><a href="${esc(href)}" target="_blank" style="${a};padding:14px 15px 14px 0" aria-hidden="true" tabindex="-1">${ARROW_RIGHT}</a></td>
</tr></table>`;
}

// Key facts: label on the left, value beside it, a hairline above each row.
export function facts(rows) {
  const tr = rows
    .filter(Boolean)
    .map(
      ([k, v]) => `<tr>
<td width="150" style="width:150px;padding:8px 8px 8px 0;border-top:1px solid ${LINE};${mint(14, MUTED, 'line-height:1.3;letter-spacing:0.02em;vertical-align:top')}">${esc(k)}</td>
<td style="padding:8px 0;border-top:1px solid ${LINE};${mint(14, INK, 'line-height:1.3;vertical-align:top')}">${esc(v)}</td>
</tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px">${tr}</table>`;
}

// Numbered boxes, for "what happens next": a blue number, a short title and one line under it.
function numbered(heading, items) {
  const boxes = items
    .map(
      ([title, text], i) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BOX}" style="margin:0 0 ${i === items.length - 1 ? 24 : 8}px;background:${BOX}"><tr>
<td width="39" style="width:39px;padding:12px 0 12px 12px;vertical-align:top;${mint(26, BLUE, 'line-height:1.1')}">${String(i + 1).padStart(2, '0')}</td>
<td style="padding:12px;vertical-align:top"><div style="${mint(14, INK, 'line-height:1.3')}">${esc(title)}</div><div style="margin-top:2px;font-family:${SERIF};font-size:14px;line-height:1.5;color:${INK}">${esc(text)}</div></td>
</tr></table>`,
    )
    .join('\n');
  return `${label(heading)}\n${boxes}`;
}
const numberedText = (heading, items) => `${heading}:\n${items.map(([t, d], i) => `${i + 1}. ${t}. ${d}`).join('\n')}`;

// A one-time code, big and easy to read.
export const codeBlock = (code) => `<p class="code" style="margin:0 0 24px;${mint(80, BLUE, 'line-height:1')}">${esc(code)}</p>`;

// The logo in dark mode. Gmail's apps turn the white page dark but leave pictures alone, so a dark
// logo on a white picture shows as a white box. In the emails (adaptive), Gmail gets a second copy
// of the logo, white on black, blended with whatever is behind it ("difference"): on a white page it
// comes out as the dark logo, on a dark page as the light logo, with no box either way. Only Gmail
// sees it (the "u + .body" rules in layout's <style>); every other mail app keeps the plain picture.
// The signature pasted into Gmail's settings keeps the plain picture too, as Gmail strips the styling.
function logoLink(adaptive, w = 172, h = 44) {
  const img = (file, extra = '') =>
    `<img src="${SITE}/email/${file}" width="${w}" height="${h}" alt="Anthony is Freelance" ${extra}>`;
  const plain = img('logo.png', `${adaptive ? 'class="logo-plain" ' : ''}style="display:block;width:${w}px;height:${h}px;border:0"`);
  const blend = adaptive
    ? `<!--[if !mso]><!-->${img('logo-blend.png', `class="logo-blend" style="display:none;width:${w}px;height:${h}px;border:0"`)}<!--<![endif]-->`
    : '';
  return `<a href="${SITE}/" target="_blank" style="text-decoration:none">${plain}${blend}</a>`;
}

// The top of every email: the logo, and what the email is about on the right (as on the documents).
function mastheadRow([kind, value]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px"><tr>
<td width="172" class="mast-logo" bgcolor="#FFFFFF" style="width:172px;padding:0 0 8px;background:#FFFFFF;vertical-align:middle">${logoLink(true)}</td>
<td align="right" style="padding:0 0 8px 12px;text-align:right;vertical-align:middle"><div style="${mint(14, MUTED, 'line-height:1.3')}">${esc(kind)}</div><div style="${mint(16, INK, 'line-height:1;text-transform:uppercase')}">${esc(value)}</div></td>
</tr></table>`;
}

// The signature's parts in the site's emails (quotes, invoices, codes): the heading, award line
// and link, with no logo as the header has it. The Gmail signature (signatureHtml) is separate.
// `small` is the size of the supporting lines (14px, or 12px in the compact Gmail signature).
const sigHeading = (size = 22, lh = 1.3, gap = 4, small = 14) => `<div style="${mint(small, MUTED, 'line-height:1.3')}">+ ${esc(PERSON.role)} +</div>
<div style="padding:${gap}px 0 0;${mint(size, INK, `line-height:${lh};text-transform:uppercase`)}">${esc(PERSON.name)}</div>`;
const sigLink = (small = 14) => `<a href="${SITE}/" target="_blank" style="${mint(small, INK, 'line-height:1.3;text-transform:uppercase;text-decoration:none;white-space:nowrap')}">${esc(PERSON.site)}&nbsp;${ARROW_UP}</a>`;
const sigAward = (small = 14) => `<span style="${mint(small, MUTED, 'line-height:1.3;letter-spacing:0.02em')}">${esc(PERSON.award).replace('UK eCommerce Awards 2026', '<span style="white-space:nowrap">UK eCommerce Awards 2026</span>')}</span>`;

// In the site's emails (Figma: Email signature, Logo=Off).
function emailSignature() {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;border-top:1px solid ${LINE}">
<tr><td style="padding:24px 0 0">${sigHeading(26, 1.1, 8)}</td></tr>
<tr><td style="padding:16px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:top">${sigAward()}</td>
<td align="right" style="padding:0 0 0 12px;text-align:right;vertical-align:top;white-space:nowrap">${sigLink()}</td>
</tr></table></td></tr>
</table>`;
}

export function signOff(greeting = 'Thanks,') {
  return `${p(`${esc(greeting)}<br>Anthony`)}\n${emailSignature()}`;
}

const legal = `<p style="margin:0;padding:16px 0 0;border-top:1px solid ${LINE};font-family:${SERIF};font-size:14px;line-height:1.5;color:${MUTED}">${esc(COMPANY.name)} · Company number ${esc(COMPANY.number)} · VAT number ${esc(COMPANY.vat)}<br>Registered office: ${esc(COMPANY.office)}</p>`;

export function layout({ preheader, title, head, body, footer = true }) {
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(title)}</title>
<style>
@font-face { font-family: "Mint Grotesk Display"; src: url(${SITE}/fonts/mint-grotesk-display-narrow-500.woff2) format("woff2"); font-weight: 500; }
@font-face { font-family: "Source Serif Pro"; src: url(${SITE}/fonts/source-serif-pro-400.woff2) format("woff2"); font-weight: 400; }
a { color: ${BLUE}; }
@media (max-width: 600px) { .wrap { padding: 24px 20px !important; } .mast-logo { width: 141px !important; } .mast-logo img { width: 141px !important; height: 36px !important; } .sig-logo { width: 124px !important; } .sig-logo img { width: 124px !important; height: 32px !important; } .code { font-size: 64px !important; } }
u + .body .logo-plain { display: none !important; }
u + .body .logo-blend { display: block !important; mix-blend-mode: difference; }
</style>
</head>
<body class="body" style="margin:0;padding:0;background:#FFFFFF">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#FFFFFF">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="background:#FFFFFF">
<tr><td align="left">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">
<tr><td class="wrap" style="padding:40px">
${head ? mastheadRow(head) : ''}
${body}
${footer ? legal : ''}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

// Plain text: the same copy, with the button as a link on its own line.
export const textSig = `Anthony\n\n${PERSON.name}\n${PERSON.role}\n${PERSON.award}\n${PERSON.site}`;

/* ---------- Enquiry emails (sent by Resend from the contact form, worker/enquiry.js) ---------- */

// Only a plain first name goes into the reply: letters, hyphens and apostrophes. Anything else
// ("Visit example.com") becomes "there", so the form can't be used to send someone else's words.
function safeFirstName(n) {
  const w = firstName(n);
  return /^[\p{L}][\p{L}'’-]{0,29}$/u.test(w) ? w : 'there';
}

const ENQUIRY_STEPS = [
  ['A reply from me', 'Within two working days.'],
  ['A short call', '30 minutes about your business and the project.'],
  ['Your quote', 'With a project timeline.'],
];

// To the person who sent the form, straight away. It goes to an address nobody has checked, so it
// carries nothing they typed except a first name (see safeFirstName).
export function enquiryReceivedEmail({ name }) {
  const hi = safeFirstName(name);
  const link = `${SITE}/work/`;
  return {
    subject: 'Thanks for getting in touch',
    text: `Hi ${hi},

Thanks for getting in touch. Your message has come straight to me, and I'll reply within two working days.

${numberedText('What happens next', ENQUIRY_STEPS)}

While you wait, have a look at some of the stores I have designed:
${link}

Thanks,
${textSig}`,
    html: layout({
      title: 'Thanks for getting in touch',
      preheader: "Your message has come straight to me. I'll reply within two working days.",
      head: ['Enquiry', 'Received'],
      body: `${p(`Hi ${esc(hi)},`)}
${p("Thanks for getting in touch. Your message has come straight to me, and I'll reply within two working days.")}
${numbered('What happens next', ENQUIRY_STEPS)}
${p('While you wait, have a look at some of the stores I have designed.')}
${button(link, 'See my work')}
${signOff()}`,
    }),
  };
}

// How the form's spam check went (worker/enquiry.js), in the email to Anthony.
const SPAM_CHECK = {
  passed: 'Passed',
  missing: 'Not done (sent without it)',
  unknown: "Couldn't be checked just now",
  broken: 'Not working: Cloudflare refused the secret key (TURNSTILE_SECRET)',
};

// To Anthony: everything they sent, with a button that starts the reply and, when d.reject holds the
// signed address of the lead's reject page (reject.js), a second button that rejects it without logging in.
// snap (optional): the store snapshot for their website, shown under the message. { host, rows: [label, value][],
// image: an <img> address (cid: for a picture attached to the email), late: a line when it wasn't ready }.
export function enquiryNotice(d, snap = null) {
  const rows = [
    ['Name', d.name],
    ['Email', d.email],
    ['Website', d.website],
    ['Budget', d.budget],
    ['Found me through', d.found],
    ['Sent from', d.page],
    ['News list', d.news ? 'Yes, they ticked the box' : ''],
    ['Spam check', SPAM_CHECK[d.check] || ''],
  ].filter(([, v]) => v);
  const message = d.message || '(No message)';
  const why = d.suspect === 'check'
    ? "This came in without passing the form's spam check, so it may be automated. No thank-you email went to them. It is in your leads in case it is real: a few browsers block the check."
    : d.suspect === 'rule'
    ? "This tripped one of the form's junk rules (for example this site's own address in the website box) but passed Cloudflare's check, so it is here in case it is a person. No thank-you email went to them."
    : 'This looks automated (the message is only a link), so no thank-you email went to them. It is in your leads if it turns out to be real.';
  // The button opens this lead on the Leads page with the reply box ready, so the reply goes from
  // Gmail whatever mail app the phone would open for an email link.
  const leads = `https://docs.anthonyis.uk/admin/leads/${d.token ? `?reply=${encodeURIComponent(d.token)}` : ''}`;
  return {
    subject: `${d.suspect ? '[Possible spam] ' : ''}Project enquiry: ${d.name}${d.budget ? ` (${d.budget})` : ''}`,
    text: `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${message}\n\n${snap ? `Store snapshot: ${snap.host}\n${(snap.rows || []).map(([k, v]) => `${k}: ${v}`).join('\n')}${snap.late ? `\n${snap.late}` : ''}\n\n` : ''}Reply from your leads page: ${leads}\n${d.reject ? `Reject this enquiry without logging in: ${d.reject}\n` : ''}`,
    html: layout({
      title: `Enquiry from ${d.name}`,
      footer: false,
      preheader: message.slice(0, 120),
      head: ['Enquiry', d.name],
      body: `${d.suspect ? note(why) : ''}${facts(rows)}
<p style="margin:0 0 24px;font-family:${SERIF};font-size:16px;line-height:1.5;color:${INK};white-space:pre-wrap">${esc(message)}</p>
${snap ? `${label(`Store snapshot: ${snap.host}`)}${snap.rows?.length ? facts(snap.rows) : ''}${snap.image ? `<p style="margin:0 0 24px"><img src="${esc(snap.image)}" width="260" alt="${esc(snap.host)} on a phone" style="display:block;width:260px;max-width:100%;height:auto;border:1px solid ${LINE}"></p>` : ''}${snap.late ? note(esc(snap.late)) : ''}` : ''}
${button(leads, d.suspect ? 'Open this lead' : `Reply to ${firstName(d.name)}`, { tight: Boolean(d.reject) })}
${d.reject ? ghostButton(d.reject, 'Reject this enquiry') : ''}
${note(`The blue button opens this lead on your leads page with a reply ready to edit. It sends from your Gmail.${d.reject ? ' Reject moves it to Not a fit without logging in. Nobody is emailed.' : ''}`)}`,
    }),
  };
}

// Anthony's reply to a lead, written on the Leads page and sent from his Gmail. It reads as a
// normal email: his words, his Gmail signature, then what they sent, quoted underneath.
export function leadReplyEmail({ lead, subject, text }) {
  const when = fmtDate(lead.created, 'long');
  const extra = [lead.website && `Website: ${lead.website}`, lead.budget && `Budget: ${lead.budget}`].filter(Boolean);
  const paragraphs = String(text).replace(/\r/g, '').trim().split(/\n{2,}/).map((para) => p(esc(para).replace(/\n/g, '<br>'))).join('\n');
  const quoted = lead.message || extra.length
    ? `<div style="margin:40px 0 0;padding:0 0 0 16px;border-left:2px solid ${LINE};font-family:${SERIF};font-size:14px;line-height:1.5;color:${MUTED}">
<div style="margin:0 0 8px">On ${esc(when)} you wrote:</div>
${lead.message ? `<div style="margin:0 0 8px;white-space:pre-wrap">${esc(lead.message)}</div>` : ''}
${extra.map((line) => `<div>${esc(line)}</div>`).join('')}
</div>`
    : '';
  return {
    subject,
    text: `${String(text).trim()}\n\n${PERSON.name}\n${PERSON.role}\n${PERSON.site}${lead.message || extra.length ? `\n\n---\nOn ${when} you wrote:\n${lead.message || ''}\n${extra.join('\n')}` : ''}\n`,
    html: layout({
      title: subject,
      preheader: String(text).replace(/\s+/g, ' ').trim().slice(0, 110),
      footer: false,
      body: `${paragraphs}
<div style="margin:28px 0 0">${signatureHtml({ adaptive: true })}</div>
${quoted}`,
    }),
  };
}

/* ---------- Client emails (sent from Anthony's Gmail) ---------- */

export function quoteEmail({ base, doc, total, others = [] }) {
  const c = doc.client?.contact || {};
  const link = `${base}/quote/${doc.token}/`;
  const valid = fmtDate(doc.validUntil, 'long');
  // Optional wording for this quote only (doc.emailNote), shown under the key facts. A blank line
  // starts a new paragraph.
  const notes = String(doc.emailNote || '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  if (others.length) return quotesEmail({ base, doc, total, others, notes });
  // A quote sent to look over (doc.forReview) has no Accept button yet, so the email doesn't ask for one.
  const review = Boolean(doc.forReview);
  const close = review
    ? 'This quote is for review, so there is nothing to accept or sign yet.'
    : "When you're happy with it, press Accept. The contract opens straight after, and you can sign it online in a couple of minutes. No printing or scanning.";
  return {
    subject: `Your quote: ${doc.title}`,
    text: `${greeting(c)}

Here's the quote for ${doc.title}.

${review ? 'Review the quote online' : 'Review and accept the quote online'}:
${link}
${notes.length ? `\n${notes.join('\n\n')}\n` : ''}
${close}

The quote is valid until ${valid}, and there's a PDF copy attached for your records. Any questions, just reply to this email.

Thanks,
${textSig}`,
    html: layout({
      title: `Quote: ${doc.title}`,
      preheader: review ? `A quote to look over. Valid until ${valid}.` : `Review the quote and sign the contract online. Valid until ${valid}.`,
      head: ['Quote', doc.number],
      body: `${p(esc(greeting(c)))}
${p(`Here's the quote for ${esc(doc.title)}.`)}
${facts([
  ['Quote', doc.number],
  ['Valid until', valid],
  total ? [`Total${inclVat(doc, true)}`, money(total)] : null,
])}
${notes.map((n) => p(esc(n))).join('\n')}
${button(link, review ? 'Review the quote' : 'Review and accept the quote')}
${p(esc(close))}
${p('There’s a PDF copy attached for your records. Any questions, just reply to this email.')}
${signOff()}`,
    }),
  };
}

// Two or more quotes in one email (the lead quote's sendWith), for a client who asked for options.
// Each quote gets its own facts and button, and every PDF is attached. `option` on a quote is its
// short name and what it covers: { name: 'Price A', covers: 'All templates' }.
function quotesEmail({ base, doc, total, others, notes }) {
  const c = doc.client?.contact || {};
  const all = [{ doc, total }, ...others];
  const valid = fmtDate(doc.validUntil, 'long');
  const title = doc.emailTitle || doc.title;
  const review = all.every((x) => x.doc.forReview);
  const two = all.length === 2;
  const name = (q) => q.option?.name || q.number;
  const covers = (q) => q.option?.covers || q.title;
  const linkOf = (q) => `${base}/quote/${q.token}/`;
  const intro = `Here are the ${two ? 'two ' : ''}quotes for ${title}.`;
  const close = review
    ? `${two ? 'Both quotes are' : 'These quotes are'} for review, so there is nothing to accept or sign yet.`
    : "When you're happy with one, press Accept on it. The contract opens straight after, and you can sign it online in a couple of minutes. No printing or scanning.";
  const pdfs = `There's a PDF copy of each attached for your records. Any questions, just reply to this email.`;
  return {
    subject: `Your quotes: ${title}`,
    text: `${greeting(c)}

${intro}
${notes.length ? `\n${notes.join('\n\n')}\n` : ''}
${all.map((x) => `${name(x.doc)}, ${covers(x.doc)}${x.total ? `: ${money(x.total)}${inclVat(x.doc)}` : ''}\n${linkOf(x.doc)}`).join('\n\n')}

${close}

The quotes are valid until ${valid}. ${pdfs}

Thanks,
${textSig}`,
    html: layout({
      title: `Quotes: ${title}`,
      preheader: `${all.length} quotes to look over. Valid until ${valid}.`,
      head: ['Quotes', `${all.length} options`],
      body: `${p(esc(greeting(c)))}
${p(esc(intro))}
${notes.map((n) => p(esc(n))).join('\n')}
${all.map((x) => `${facts([
  [name(x.doc), covers(x.doc)],
  ['Quote', x.doc.number],
  x.total ? [`Total${inclVat(x.doc, true)}`, money(x.total)] : null,
])}
${button(linkOf(x.doc), `${review ? 'Review' : 'Review and accept'} ${name(x.doc)}`)}`).join('\n')}
${p(esc(close))}
${p(esc(`The quotes are valid until ${valid}. ${pdfs}`))}
${signOff()}`,
    }),
  };
}

export function signedEmail({ base, doc, sig, deposit }) {
  const link = `${base}/quote/${doc.token}/contract/`;
  const steps = deposit
    ? [
        [`${deposit.label} invoice`, `${money(deposit.gross)}${inclVat(doc)}, sent shortly. Payable within ${PAYMENT_DAYS} days.`],
        ['Kick-off call', `Booked once the ${deposit.label.toLowerCase()} is paid.`],
        ['Work begins', 'On the dates in the project schedule.'],
      ]
    : [
        ['Kick-off call', "I'll be in touch shortly to book it."],
        ['Work begins', 'On the dates we agree at the kick-off.'],
        ['Invoices', 'Monthly, after the work is done, with hours by task.'],
      ];
  return {
    subject: `Signed contract: ${doc.title}`,
    text: `${greeting(sig)}

Thanks for signing, I'm really looking forward to getting started. The signed contract and the quote are attached for your records.

${numberedText('What happens next', steps)}

View the signed contract online:
${link}

Thanks,
${textSig}`,
    html: layout({
      title: `Signed contract: ${doc.title}`,
      preheader: 'The signed contract and quote are attached for your records.',
      head: ['Contract', 'Signed'],
      body: `${p(esc(greeting(sig)))}
${p("Thanks for signing, I'm really looking forward to getting started. The signed contract and the quote are attached for your records.")}
${facts([
  ['Contract', `${doc.number}, ${doc.title}`],
  ['Signed', `${fmtDate(sig.signedAt, 'long')} by ${sig.name}`],
  deposit ? [`${deposit.label}${inclVat(doc, true)}`, money(deposit.gross)] : null,
])}
${numbered('What happens next', steps)}
${button(link, 'View the signed contract')}
${signOff()}`,
    }),
  };
}

export function invoiceEmail({ base, doc, total }) {
  const c = doc.client?.contact || {};
  const link = `${base}/invoice/${doc.token}/`;
  const due = fmtDate(doc.due, 'long');
  const amount = money(total, { pennies: true });
  const project = doc.project || doc.title;
  return {
    subject: `Invoice ${doc.number}: ${project}`,
    text: `${greeting(c)}

Invoice ${doc.number} for ${project} is attached: ${amount}${inclVat(doc)}, due by ${due}.

View the invoice online, with the bank details ready to copy:
${link}

Please use ${doc.number} as the payment reference.

Thanks,
${textSig}`,
    html: layout({
      title: `Invoice ${doc.number}`,
      preheader: `${amount}${inclVat(doc)}, due by ${due}.`,
      head: ['Invoice', doc.number],
      body: `${p(esc(greeting(c)))}
${p(`Invoice ${esc(doc.number)} for ${esc(project)} is attached.`)}
${facts([
  ['Invoice', doc.number],
  ['Due by', due],
  ['Reference', doc.number],
  [`Amount due${inclVat(doc, true)}`, amount],
])}
${button(link, 'View the invoice')}
${p(`The online version has the bank details ready to copy. Please use <b style="font-family:${DISPLAY};font-weight:500">${esc(doc.number)}</b> as the payment reference.`)}
${signOff()}`,
    }),
  };
}

// The one reminder for an unpaid invoice, sent on the first working day after it falls due
// (reminders.js). Gentle on purpose: no late-payment wording.
export function reminderEmail({ base, doc, total }) {
  const c = doc.client?.contact || {};
  const link = `${base}/invoice/${doc.token}/`;
  const due = fmtDate(doc.due, 'long');
  const amount = money(total, { pennies: true });
  return {
    subject: `Reminder: invoice ${doc.number} was due on ${due}`,
    text: `${greeting(c)}

Just a gentle reminder that invoice ${doc.number} for ${amount}${inclVat(doc)} was due on ${due}.

View the invoice online, with the bank details ready to copy:
${link}

Please use ${doc.number} as the payment reference. There's a PDF copy attached.

If you've already paid, please ignore this email.

Thanks,
${textSig}`,
    html: layout({
      title: `Reminder: invoice ${doc.number}`,
      preheader: `${amount}${inclVat(doc)}, due on ${due}. If you've already paid, please ignore this email.`,
      head: ['Invoice', doc.number],
      body: `${p(esc(greeting(c)))}
${p(`Just a gentle reminder that invoice ${esc(doc.number)} was due on ${esc(due)}.`)}
${facts([
  ['Invoice', doc.number],
  ['Due', due],
  ['Reference', doc.number],
  [`Amount due${inclVat(doc, true)}`, amount],
])}
${button(link, 'View the invoice')}
${p(`The online version has the bank details ready to copy. Please use <b style="font-family:${DISPLAY};font-weight:500">${esc(doc.number)}</b> as the payment reference.`)}
${p("If you've already paid, please ignore this email.")}
${signOff()}`,
    }),
  };
}

/* ---------- Codes and notices (sent by Resend) ---------- */

export function signCodeEmail({ code, name, doc }) {
  return {
    subject: `${code} is your code to sign the ${doc.client?.name || ''} contract`.replace(/\s+/g, ' '),
    text: `Hi ${firstName(name)},\n\nYour code to sign the contract for ${doc.title} is:\n\n${code}\n\nIt lasts 10 minutes. If you didn't ask for it, you can ignore this email.\n\nAnthony is Freelance`,
    html: layout({
      title: 'Your signing code',
      preheader: `Your code to sign the contract for ${doc.title}.`,
      head: ['Contract', doc.number],
      body: `${p(`Hi ${esc(firstName(name))},`)}
${p(`Your code to sign the contract for ${esc(doc.title)} is:`)}
${codeBlock(code)}
${note("It lasts 10 minutes. If you didn't ask for it, you can ignore this email.")}
${signOff('Thanks,')}`,
    }),
  };
}

export function loginCodeEmail({ code, ip, place }) {
  const where = [ip, place].filter(Boolean).join(', ');
  return {
    subject: `${code} is your documents login code`,
    text: `Your login code for the documents admin is:\n\n${code}\n\nIt lasts 10 minutes.${where ? ` Requested from ${where}.` : ''} If this wasn't you, don't share it: nobody can log in without it.`,
    html: layout({
      title: 'Login code',
      footer: false,
      preheader: 'Your login code for the documents admin.',
      head: ['Documents', 'Login'],
      body: `${p('Your login code for the documents admin is:')}
${codeBlock(code)}
${note(`It lasts 10 minutes.${where ? ` Requested from ${esc(where)}.` : ''} If this wasn't you, don't share it: nobody can log in without it.`)}`,
    }),
  };
}

export function loginNotice({ when, ip, place, ua }) {
  const rows = [['When', when], ['IP address', ip || 'Unknown'], ['Location', place || 'Unknown'], ['Browser', ua || 'Unknown']];
  return {
    subject: 'New login to your documents admin',
    text: `Someone just logged in to docs.anthonyis.uk/admin/.\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nIf this wasn't you, change DOCS_SECRET in Cloudflare (Worker > Settings > Variables and secrets). That logs everyone out straight away.`,
    html: layout({
      title: 'New login',
      footer: false,
      preheader: `Logged in from ${place || ip || 'an unknown place'}.`,
      head: ['Documents', 'New login'],
      body: `${p('Someone just logged in to the documents admin.')}
${facts(rows)}
${note(`If this wasn't you, change <b style="font-family:${DISPLAY};font-weight:500">DOCS_SECRET</b> in Cloudflare (Worker &gt; Settings &gt; Variables and secrets). That logs everyone out straight away.`)}`,
    }),
  };
}

export function signedNotice({ base, doc, sig, to, invoice, deposit }) {
  const lines = [
    `${sig.name} (${sig.position}, ${sig.legalName}) signed the contract for ${doc.title}.`,
    `The signed contract and quote are saved in Drive and emailed to ${to.join(', ')} from your Gmail.`,
    invoice ? `The ${deposit.label.toLowerCase()} invoice ${invoice.number} (${money(deposit.gross, { pennies: true })}${doc.noVat ? ', no VAT' : ' inc. VAT'}) is drafted. Check it and send it from the admin page.` : '',
  ].filter(Boolean);
  return {
    subject: `Signed: ${doc.client?.name} (${doc.number})`,
    text: `${lines.join('\n\n')}\n\n${base}/admin/`,
    html: layout({
      title: 'Contract signed',
      footer: false,
      preheader: lines[0],
      head: ['Signed', doc.number],
      body: `${lines.map((l) => p(esc(l))).join('\n')}
${button(`${base}/admin/`, 'Open the documents admin')}`,
    }),
  };
}

/* ---------- Gmail signature ---------- */

// The signature for emails Anthony writes himself: pasted into Gmail > Settings > Signature, and
// under replies sent from the Leads page. He signs off by hand ("Thanks, Anthony"), so it is kept
// to two things: the logo (which links to the site) and the award line (Figma: Email signature,
// Style=Gmail).
//
// Layout: one plain table, logo cell on the left, award line in a right-aligned cell. Gmail's
// signature box strips most layout CSS (flex and float were tried: one was ignored in the compose
// box, the other in the sent email), so this uses only what a sent Gmail message was seen to keep:
// table cells, widths, padding, borders and text-align. The award line stays on one line wherever
// there is room; on a small phone it breaks once, after "2× winner,".
// `adaptive` is for emails the worker sends, where the Gmail dark-mode logo rules can apply.
// `compact` is the one pasted into Gmail: the same design scaled down to sit under Gmail's own
// 13px text, where the full size looks oversized. Emails the worker sends (16px text) use full.
const SIG_SIZES = {
  // above: clear space over the rule. pad: rule to logo. below: space under the row.
  // side: the least space between the logo and the award line.
  full: { width: 552, above: 0, pad: 32, below: 16, side: 16, small: 14, logo: [149, 38] },
  // 600px is the usual email width: it fills Gmail's compose window, and stops the rule and the
  // award line stretching right across a wide reading pane.
  compact: { width: 600, above: 40, pad: 24, below: 12, side: 12, small: 12, logo: [121, 31] },
};
export function signatureHtml({ adaptive = false, compact = false } = {}) {
  const z = SIG_SIZES[compact ? 'compact' : 'full'];
  const award = esc(PERSON.award).replace(/^(.*?,) (.*)$/, '<span style="white-space:nowrap">$1</span> <span style="white-space:nowrap">$2</span>');
  return `<div style="max-width:${z.width}px;padding:${z.above}px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-top:1px solid ${LINE}"><tr>
<td class="sig-logo" width="${z.logo[0]}" bgcolor="#FFFFFF" style="width:${z.logo[0]}px;padding:${z.pad}px 0 ${z.below}px;background:#FFFFFF;vertical-align:middle">${logoLink(adaptive, z.logo[0], z.logo[1])}</td>
<td align="right" style="padding:${z.pad}px 0 ${z.below}px ${z.side}px;text-align:right;vertical-align:middle;${mint(z.small, INK, 'line-height:1.3')}">${award}</td>
</tr></table></div>`;
}

// A test email for the Gmail signature: some everyday text set the way Gmail sets it (13px sans),
// then the compact signature, so the test shows the same proportions as a real email from Gmail.
export function signatureTest() {
  const lines = [
    'Hi Sam,',
    'Thanks for your time on the call this morning. It was great to hear more about the plans for the store and where you want to take it next year.',
    "I'll pull together the quote and a rough timeline over the next couple of days, and send both across by Thursday.",
    'In the meantime, if you can share access to your analytics, I can start looking at how customers move through the site on mobile.',
  ];
  return {
    subject: 'Signature test',
    text: `${lines.join('\n\n')}\n\nThanks,\nAnthony\n\n(Signature test. The signature shows in the HTML version.)`,
    html: layout({
      title: 'Signature test',
      preheader: 'Signature test: check it in light and dark mode.',
      footer: false,
      body: `${[...lines, 'Thanks,<br>Anthony'].map((l, i) => `<div style="margin:0 0 13px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#222222">${i < lines.length ? esc(l) : l}</div>`).join('\n')}
<div style="margin:20px 0 0">${signatureHtml({ adaptive: true, compact: true })}</div>`,
    }),
  };
}
