// The quote page, in the order it reads: what is being designed, what it costs, the proof pages for
// a new client, then the closing page (next steps, small print, company details).
// Costs and payment are full width and kept whole in the PDF. They share a page with what comes
// before when they fit there, and start a new one when they don't (Anthony, 1 January 2027; before
// that they always started a new page).
// Pricing types: "scoped" (hours per item), "fixed" (one price, no hours shown) and "hourly"
// (rate, with optional estimated hours).

import {
  esc, money, vatOf, plusVat, inclVat, vatRow, fmtDate, today, eyebrow, masthead, legalFooter, shell, topBar, downloadLink, stageBlocks,
  ARROW, ICON_TICK, COMPANY, PAYMENT_DAYS,
} from './shared.js';

export function quoteTotals(q) {
  const rate = q.pricing?.rate || 8000;
  const hours = (q.scope?.items || []).reduce((n, i) => n + (Number(i.hours) || 0), 0);
  let subtotal;
  if (q.pricing?.type === 'fixed') subtotal = Number(q.pricing.fixed) || 0;
  else subtotal = hours * rate;
  const vat = vatOf(subtotal, q);
  return { rate, hours, subtotal, vat, total: subtotal + vat };
}

export function stageAmounts(q) {
  const { subtotal } = quoteTotals(q);
  const stages = q.stages || [];
  let given = 0;
  return stages.map((s, i) => {
    // The last stage takes any rounding remainder, so the stages always add up to the subtotal.
    const net = i === stages.length - 1 ? subtotal - given : Math.round((subtotal * s.percent) / 100);
    given += net;
    const vat = vatOf(net, q);
    return { ...s, net, vat, gross: net + vat };
  });
}

export const stageLabel = (s) => `${s.label}, ${s.percent}%`;

// The proof pages (q.proof), for a new client: the work, then the team, on the quote itself so they
// travel with the price to whoever signs it off. They look like the site's homepage: black, with its
// case study cards, blue numbers, client quotes and logos (Anthony, 1 January 2027: "match the
// homepage design", a grid not a list, and two pages not one).
// They are pages of a document, not of the site, so they carry no links, no calls to action and no
// keyword line over a heading unless the quote gives one (Anthony, 1 January 2027: "this is not a
// page of the website").
// Every word is the quote's own data, copied from the site so a claim reads the same everywhere
// (README, "Proof pages"). Only plain file names become pictures: the tiles and the portrait in
// public/track-record/ (scripts/track-record-tiles.py) and the logos in public/logos/.
const FILE = /^[a-z0-9-]{1,60}$/;
const fileName = (name) => (FILE.test(String(name || '')) ? String(name) : '');

// A case study, as its card on the work page: the tile (lifestyle photo beside the store on a phone,
// with the award badge in the corner for a winner), the client and sector, the claim and how it was
// measured, then who built it.
function caseCard(it) {
  const img = fileName(it.image);
  const badge = img && fileName(it.badge);
  const media = img ? `<div class="card-media"><img src="/track-record/${img}.jpg" alt="${esc(it.alt || `${it.client}: a photo from the brand beside its store on a phone.`)}" width="1004" height="625">${
    badge ? `<img class="card-badge" src="/track-record/${badge}.png" alt="${esc(it.badgeAlt || 'Award winner')}" width="384" height="227">` : ''
  }</div>` : '';
  return `<li class="card">${media}
        <p class="card-id"><span>${esc(it.client)}</span>${it.meta ? `<span>${esc(it.meta)}</span>` : ''}</p>
        <div class="card-text">${it.claim ? `<h3>${esc(it.claim)}</h3>` : ''}${it.proof ? `<p>${esc(it.proof)}</p>` : ''}</div>
        ${it.builtBy ? `<p class="card-foot">Built by ${esc(it.builtBy)}</p>` : ''}
      </li>`;
}

// The work: a heading, then the case studies two across. Four fill an A4 page, so a fifth starts another.
const CARDS_PER_PAGE = 4;
function workPages(w) {
  const items = (w?.items || []).filter((it) => it?.client);
  if (!items.length) return '';
  const heading = w.heading || 'Recent work';
  const pages = [];
  for (let i = 0; i < items.length; i += CARDS_PER_PAGE) pages.push(items.slice(i, i + CARDS_PER_PAGE));
  return pages.map((group, n) => `
  <section class="dark" ${n ? `aria-label="${esc(heading)}, continued"` : 'aria-labelledby="h-work"'}>
    ${n ? '' : `<h2 id="h-work">${w.eyebrow ? eyebrow(w.eyebrow) : ''}${esc(heading)}</h2>`}
    <ul class="cards">${group.map(caseCard).join('')}</ul>
  </section>`).join('');
}

// The team: the portrait beside a few lines on who the client gets, the numbers behind it, what
// clients say and who else has hired him. Every part is optional.
const STARS = '<span class="stars" aria-hidden="true">★★★★★</span><span class="sr">Five stars</span>';
function teamPage(t) {
  if (!t) return '';
  const paragraphs = (t.paragraphs || []).filter(Boolean);
  const stats = (t.stats || []).filter((s) => s?.figure);
  const quotes = (t.quotes || []).filter((s) => s?.text);
  const brands = (t.brands?.logos || []).filter((l) => l?.name);
  if (!paragraphs.length && !stats.length && !quotes.length && !brands.length) return '';
  const photo = fileName(t.image);
  // A logo is sized to the same visual weight as the others, as on the homepage: a wide wordmark gets
  // more width and less height than a stacked one. `ratio` is its artwork's width over its height.
  const logoSize = (l, area) => {
    const ratio = Math.min(12, Math.max(0.5, Number(l.ratio) || 3));
    const w = Math.round(Math.sqrt(area * ratio));
    return `width="${w}" height="${Math.round(w / ratio)}"`;
  };
  return `
  <section class="dark" aria-labelledby="h-team">
    <div class="about${photo ? '' : ' solo'}">
      <h2 id="h-team">${t.eyebrow ? eyebrow(t.eyebrow) : ''}${esc(t.heading || 'Who you get')}</h2>
      ${photo ? `<div class="about-photo"><img src="/track-record/${photo}.jpg" alt="${esc(t.imageAlt || '')}" width="900" height="1125"></div>` : ''}
      ${paragraphs.length ? `<div class="prose">${paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` : ''}
    </div>
    ${stats.length ? `<ul class="stats">${stats
      .map((s) => `<li class="stat"><span class="fig">${esc(s.figure)}</span><b>${esc(s.label || '')}</b><span class="cap">${s.stars ? STARS : esc(s.note || '')}</span></li>`)
      .join('')}</ul>` : ''}
    ${quotes.length ? `<ul class="quotes">${quotes
      .map((s) => `<li class="quote"><blockquote><p>“${esc(s.text)}”</p></blockquote>${
        fileName(s.logo) ? `<img src="/logos/${fileName(s.logo)}.svg" alt="${esc(s.name || '')}" ${logoSize(s, 2600)}>` : '<span></span>'
      }<p class="cite">${esc(s.cite || '')}</p></li>`)
      .join('')}</ul>` : ''}
    ${brands.length ? `<div class="brands"><h3>${esc(t.brands.heading || 'Clients')}</h3><ul>${brands
      .map((l) => `<li>${fileName(l.logo) ? `<img src="/logos/${fileName(l.logo)}.svg" alt="${esc(l.name)}" ${logoSize(l, 1100)}>` : esc(l.name)}</li>`)
      .join('')}</ul></div>` : ''}
  </section>`;
}

const proofPages = (q) => (q.proof ? `${workPages(q.proof.work)}${teamPage(q.proof.team)}` : '');

export function pricingSummary(q) {
  const t = quoteTotals(q);
  const v = plusVat(q);
  if (q.pricing?.type === 'fixed') return `Fixed price of ${money(t.subtotal)}${v}`;
  if (q.pricing?.type === 'hourly') return `Hourly at ${money(t.rate)} per hour${v}, invoiced monthly after the work is done`;
  return `Scoped at ${t.hours} hours, ${money(t.subtotal)}${v}`;
}

// The three steps of starting a project, and which one the client is on:
//   1 on the quote (accept), 2 on the contract (sign), 3 after signing (pay the deposit).
// `depositInvoice` is the deposit invoice once it has been sent: { token, paid, paidAt }.
export function nextSteps(q, { step, depositInvoice } = {}) {
  const s = q.state || {};
  const deposit = stageAmounts(q)[0];
  const signed = Boolean(s.signedAt);
  const at = signed ? 3 : step || 1;
  const paid = Boolean(depositInvoice?.paid);
  const state = (n) => (n < at ? 'complete' : n === at ? 'current' : 'next');

  const one = at > 1
    ? { state: 'complete', title: 'Quote accepted', text: s.acceptedAt ? `Accepted ${fmtDate(s.acceptedAt, 'long')}.` : 'Accepted online.' }
    : { state: 'current', title: 'Accept the quote', text: 'Accept online, using the button below.' };
  const two = signed
    ? { state: 'complete', title: 'Contract signed', text: `Signed ${fmtDate(s.signedAt, 'long')}${s.signature?.name ? ` by ${s.signature.name}` : ''}.` }
    : { state: state(2), title: 'Sign the contract', text: at === 2 ? 'Sign online, using the button above.' : 'The contract opens straight after accepting, to sign online.' };
  let three;
  if (!deposit) three = { state: state(3), title: 'Book the kick-off', text: 'We agree dates for each phase and get started.' };
  else if (paid) three = { state: 'complete', title: 'Deposit paid', text: `${depositInvoice.paidAt ? `Paid ${fmtDate(depositInvoice.paidAt, 'long')}. ` : ''}Next, we book the kick-off call.` };
  else three = { state: state(3), title: 'Pay the deposit', text: `${money(deposit.gross)}${inclVat(q)}${at === 3 ? ' by bank transfer' : ''}, then we book the kick-off call.` };
  if (at === 1) three.label = 'Then';

  const title = at === 1 ? 'Ready to start' : at === 2 ? 'Sign the contract' : paid ? 'All set' : deposit ? 'Pay the deposit' : 'Signed and ready';
  return { at, eyebrow: `Step ${at} of 3`, title, items: [one, two, three], paid, deposit };
}

// What the client can do at step 3: open the deposit invoice once it has been sent.
export function afterSigningAction(q, { depositInvoice } = {}) {
  const deposit = stageAmounts(q)[0];
  if (depositInvoice?.token && !depositInvoice.paid) return `<a class="btn" href="/invoice/${esc(depositInvoice.token)}/">View deposit invoice ${ARROW}</a>`;
  if (deposit && !depositInvoice) return '<p class="contact">The deposit invoice will arrive by email shortly.</p>';
  return '';
}

export function renderQuote(q, { base, pdf = false, depositInvoice } = {}) {
  const t = quoteTotals(q);
  const type = q.pricing?.type || 'scoped';
  const signed = Boolean(q.state?.signedAt);
  const expired = !signed && q.validUntil && q.validUntil < today();
  // A quote sent to look over (q.forReview): no Accept button until Anthony switches accepting on.
  const review = Boolean(q.forReview) && !signed;
  const stages = stageAmounts(q);
  const contact = q.client?.contact || {};
  const num = (i) => String(i + 1).padStart(2, '0');

  const scopeLabel = { scoped: 'Scoped at', fixed: 'Pricing', hourly: 'Rate' }[type];
  const scopeValue = { scoped: `${t.hours} hours`, fixed: 'Fixed price', hourly: `${money(t.rate)} per hour` }[type];
  const totalLabel = `${type === 'hourly' ? 'Estimate' : 'Total'}${inclVat(q, true)}`;

  const facts = `
  <dl class="facts${t.subtotal ? '' : ' four'}">
    <div><dt>Issued</dt><dd>${esc(fmtDate(q.issued))}</dd></div>
    <div><dt>Valid until</dt><dd>${esc(fmtDate(q.validUntil))}</dd></div>
    <div><dt>Prepared for</dt><dd>${esc([contact.name, q.client?.name].filter(Boolean).join(', '))}</dd></div>
    <div><dt>${scopeLabel}</dt><dd>${esc(scopeValue)}</dd></div>
    ${t.subtotal ? `<div class="money"><dt>${totalLabel}</dt><dd>${money(t.total)}</dd></div>` : ''}
  </dl>`;

  const overview = q.overview?.paragraphs?.length ? `
  <section class="sec" aria-labelledby="h-overview">
    <h2 id="h-overview">${eyebrow('Overview')}${esc(q.overview.heading || 'The project')}</h2>
    <div class="prose">${q.overview.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
  </section>` : '';

  // Scope: one numbered box per item.
  const items = q.scope?.items || [];
  const scope = `
  <section class="sec" aria-labelledby="h-scope">
    <h2 id="h-scope">${eyebrow('Scope of work')}${esc(q.scope?.heading || "What I'll design")}</h2>
    <ol class="boxes">${items
      .map((it, i) => `<li class="box"><span class="n" aria-hidden="true">${num(i)}</span><div><h3>${esc(it.title)}</h3>${it.body ? `<p>${esc(it.body)}</p>` : ''}</div></li>`)
      .join('')}</ol>
  </section>`;

  // Pages: ticked boxes, two across.
  const pages = q.pages?.items?.length ? `
  <section class="sec" aria-labelledby="h-pages">
    <h2 id="h-pages">${eyebrow(q.pages.eyebrow || 'Pages and sections included')}${esc(q.pages.heading || 'Mobile and desktop')}</h2>
    <ul class="ticks">${q.pages.items
      .map((p) => `<li class="tick">${ICON_TICK}<div><b>${esc(p.name)}</b>${p.note ? `<span>${esc(p.note)}</span>` : ''}</div></li>`)
      .join('')}</ul>
  </section>` : '';

  // The proof pages, for a new client. They sit after the costs, so the proof comes between the
  // price and the Accept button, and the next steps close the quote (Anthony, 1 January 2027:
  // "might bookend the pdf nicely").
  const proof = proofPages(q);

  // Costs: fixed-price quotes leave hours and line amounts off.
  const showHours = type !== 'fixed';
  const costRows = items
    .map((it, i) => {
      const h = Number(it.hours) || 0;
      return `<tr><td><span class="n">${num(i)}</span>${esc(it.title)}</td>${
        showHours ? `<td class="r">${h || ''}</td><td class="r">${h ? money(h * t.rate) : ''}</td>` : '<td></td>'
      }</tr>`;
    })
    .join('');
  const costs = `
  <section class="sec full keep" aria-labelledby="h-costs">
    <div class="money-head">
      <h2 id="h-costs">${eyebrow('Costs')}Costs and payment</h2>
      <p>${type === 'fixed' ? 'Fixed price' : `${money(t.rate)} per hour${plusVat(q)}`}</p>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Item</th>${showHours ? `<th class="r w-detail">${type === 'hourly' ? 'Est. hours' : 'Hours'}</th>` : ''}<th class="r w-amt">Amount</th></tr></thead>
        <tbody>${costRows}</tbody>
        ${t.subtotal ? `<tfoot>
          <tr><td>${type === 'hourly' ? 'Estimate' : 'Subtotal'}</td>${showHours ? `<td class="r">${t.hours || ''}</td>` : ''}<td class="r">${money(t.subtotal)}</td></tr>
          <tr><td>${vatRow(q)}</td>${showHours ? '<td></td>' : ''}<td class="r">${money(t.vat)}</td></tr>
          <tr class="grand"><td>Total</td>${showHours ? '<td></td>' : ''}<td class="r amt">${money(t.total)}</td></tr>
        </tfoot>` : ''}
      </table>
    </div>
    ${type === 'hourly' ? '<p class="note">Hours are an estimate to help you plan. Time is tracked and invoiced monthly, after the work is done, with a breakdown by task. I will tell you before an estimate is likely to be exceeded.</p>' : ''}
    ${stages.length ? `
    <h3 class="sub-h">Payment stages</h3>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Stage</th>${q.noVat ? '' : '<th class="r w-detail">Ex. VAT</th>'}<th class="r w-amt">${q.noVat ? 'Amount' : 'Inc. VAT'}</th></tr></thead>
        <tbody>${stages
          .map((s) => `<tr><td>${esc(`${stageLabel(s)}, ${s.due.charAt(0).toLowerCase()}${s.due.slice(1)}`)}</td>${q.noVat ? '' : `<td class="r">${money(s.net)}</td>`}<td class="r">${money(s.gross)}</td></tr>`)
          .join('')}</tbody>
      </table>
    </div>` : ''}
  </section>`;

  // Next steps: the three stage blocks, with the step the client is on picked out.
  const steps = nextSteps(q, { depositInvoice });
  if (expired) steps.items.forEach((it, i) => { it.state = 'next'; it.label = i ? 'Then' : 'Next'; });

  let action;
  if (signed) {
    action = `${afterSigningAction(q, { depositInvoice })}
      <a class="ghost" href="/quote/${esc(q.token)}/contract/">View the signed contract</a>`;
  } else if (expired) {
    action = `<div class="status error">This quote expired on ${esc(fmtDate(q.validUntil, 'long'))}<span>Email <b>${COMPANY.email}</b> for an updated quote.</span></div>`;
  } else {
    action = `<a class="btn" href="/quote/${esc(q.token)}/contract/">Accept quote ${ARROW}</a>
      <p class="contact">Questions? Email <b>${COMPANY.email}</b></p>`;
  }

  const next = review ? `
  <section class="sec full page-start" aria-labelledby="h-next">
    <h2 id="h-next">${eyebrow('Next step')}For review</h2>
    <div class="prose"><p>This quote is for review, so there is nothing to accept or sign yet. When you're ready to go ahead, reply to the email it came with and I'll send the final quote to accept online.</p></div>
    <div class="act">${expired ? `<div class="status error">This quote expired on ${esc(fmtDate(q.validUntil, 'long'))}<span>Email <b>${COMPANY.email}</b> for an updated quote.</span></div>` : `<p class="contact">Questions? Email <b>${COMPANY.email}</b></p>`}</div>
  </section>` : `
  <section class="sec full page-start" aria-labelledby="h-next">
    <h2 id="h-next">${eyebrow(steps.eyebrow)}${esc(steps.title)}</h2>
    ${stageBlocks(steps.items)}
    <div class="act">${action}</div>
  </section>`;

  const hoursNote = {
    scoped: `The work is scoped at ${t.hours} hours. If anything needs more, I'll ask before going over.`,
    fixed: 'The price is fixed for the scope above. Anything outside it is quoted separately first.',
    hourly: 'Time is tracked and invoiced monthly, after the work is done, with hours by task.',
  }[type];
  const fine = [
    q.revisions && ['Revisions', q.revisions],
    ['Hours', hoursNote],
    ['Design only', q.builtBy ? `${q.builtBy} builds the site. Development isn't included.` : "Development isn't included."],
    q.fromClient && ['From you', q.fromClient],
    ['Payment', `Invoices are payable within ${PAYMENT_DAYS} days by bank transfer. ${q.noVat ? 'No VAT is charged, as the work is outside the scope of UK VAT.' : 'Prices exclude VAT, added at 20%.'}`],
    ['Contract', review ? 'When you go ahead, the final quote opens the standard design services contract, signed online.' : 'Accepting this quote opens the standard design services contract, signed online.'],
    q.validUntil && ['Validity', `This quote is valid until ${fmtDate(q.validUntil, 'long')}.`],
    ...(q.smallPrint || []),
  ].filter(Boolean);

  const body = `
  ${masthead('Quote', q.number)}
  <h1>${eyebrow(`Quote for ${q.client?.name || ''}`)}${esc(q.title)}</h1>
  ${facts}
  ${overview}
  ${scope}
  ${pages}
  ${costs}
  ${proof}
  <div class="closing">
  ${next}
  <section class="fine" aria-labelledby="h-fine">
    <h2 id="h-fine">Good to know</h2>
    <div class="cols">${fine.map(([k, v]) => `<p><b>${esc(k)}.</b> ${esc(v)}</p>`).join('')}</div>
  </section>
  ${legalFooter()}
  </div>`;

  // The bar above the sheet stays at the top of the screen: the total, the PDF and, while the quote
  // can be accepted (not for review, expired or signed), a small Accept button. With the proof
  // pages in, the button at the end of the page is nine or ten phone screens down.
  const barTotal = t.subtotal ? `<span class="bar-total">${type === 'hourly' ? '<span class="from-desk">Estimate </span><abbr class="on-phone" title="Estimate">Est. </abbr>' : ''}${money(t.total)}${q.noVat ? '' : ' inc. VAT'}</span>` : '';
  // An estimate's total is the longer line, so its button keeps to "Accept" on every phone.
  const barAccept = signed || expired || review ? '' : `<a class="bar-go" href="/quote/${esc(q.token)}/contract/" aria-label="Accept quote"><span>Accept<span class="${type === 'hourly' ? 'from-desk' : 'from-390'}"> quote</span></span>${ARROW}</a>`;

  return shell({
    title: `Quote ${q.number}`,
    base,
    body,
    // The PDF renderer's page is known, so a proof page can fill it edge to edge and the closing
    // page's small print can sit at its foot (shared.js, ".pdf .dark" and ".pdf .closing").
    bodyClass: pdf ? 'pdf' : '',
    bar: pdf ? '' : topBar(`<span class="bar-id">Quote for ${esc(q.client?.name || '')}</span><span class="bar-end">${barTotal}${downloadLink(`/quote/${q.token}/quote.pdf`, 'Download PDF', { compact: true })}${barAccept}</span>`, 'stick'),
  });
}
