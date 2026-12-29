// The case study pack: one private page per client, put together from what docs and insights already hold
// (link-up step 4, claude/link-up-build-spec.md, 29 December 2026). For Anthony only.
//
// Built on demand from saved data, so nothing new is stored but two things on the client: whether the
// client's written approval is needed before publishing (needs_approval, on by default) and when the
// "pack is ready" notice went (pack_told_at). From docs: the signed quote's title, what was designed
// (the scope lines), the pages, the dates, and the invoices. From insights: the launch date and the
// before, launch and now pictures. Check-in numbers join it when the check-ins are built.
//
// It never writes to the site's repo, never opens a pull request and never emails a client. The site's
// code is public, so a client's facts stay here until he builds the page in chat from Copy the brief.

import { db, now } from './db.js';
import { STAGES, picturesOf } from './pictures.js';
import { esc, fmtDate, masthead, eyebrow, topBar, backLink } from '../docs/shared.js';

const day = (iso) => (iso ? String(iso).slice(0, 10) : '');

// What docs holds for a project key: { quote, quotes, invoices, stages, paid, allPaid }.
export function projectOf(docs, key) {
  const mine = (docs || []).filter((d) => d && !d.deleted && String(d.key || '') === String(key || ''));
  const quotes = mine.filter((d) => d.type === 'quote').sort((a, b) => String(b.state?.signedAt || b.issued || '').localeCompare(String(a.state?.signedAt || a.issued || '')));
  const signed = quotes.filter((q) => q.state?.signedAt);
  const quote = signed[0] || null;
  const invoices = mine.filter((d) => d.type === 'invoice').sort((a, b) => String(a.issued || '').localeCompare(String(b.issued || '')));
  const stageInvoices = quote ? invoices.filter((i) => i.quoteToken === quote.token) : [];
  const stages = quote ? (quote.stages || []).length : 0;
  const paid = stageInvoices.filter((i) => i.state?.status === 'paid');
  const allPaid = Boolean(quote && stages > 0 && new Set(paid.map((i) => Number(i.stageIndex))).size >= stages);
  return { quote, quotes, invoices, stages, paid, allPaid };
}

// The facts of the pack, as plain data: used by the page and by the brief.
export function packFacts(brand, project, pictures = []) {
  const q = project.quote;
  const paidDates = project.paid.map((i) => day(i.state?.paidAt)).filter(Boolean).sort();
  const stagesTaken = STAGES.filter(([k]) => pictures.some((p) => p.stage === k && p.has)).map(([k, label]) => {
    const dates = pictures.filter((p) => p.stage === k && p.taken_at).map((p) => day(p.taken_at)).sort();
    return { key: k, label, date: dates[0] || '', count: pictures.filter((p) => p.stage === k && p.has).length };
  });
  return {
    client: brand.name,
    title: q?.title || '',
    number: q?.number || '',
    scope: (q?.scope?.items || []).map((i) => String(i.title || '')).filter(Boolean),
    pages: (q?.pages?.items || []).map((p) => String(p.name || '')).filter(Boolean),
    signed: day(q?.state?.signedAt),
    firstInvoice: day(project.invoices[0]?.issued),
    lastPaid: project.allPaid ? paidDates[paidDates.length - 1] || '' : '',
    launch: day(brand.launch_date),
    stages: project.stages,
    paidStages: new Set(project.paid.map((i) => Number(i.stageIndex))).size,
    allPaid: project.allPaid,
    pictures: stagesTaken,
    needsApproval: Number(brand.needs_approval) !== 0,
  };
}

// Plain text for a Claude chat: everything needed to build the case study as an unlisted page.
export function packBrief(brand, f, base) {
  const line = (label, value) => (value ? `${label}: ${value}` : '');
  const list = (label, items) => (items.length ? `${label}:\n${items.map((i) => `- ${i}`).join('\n')}` : '');
  return [
    `Case study pack: ${f.client}`,
    '',
    'Build this as an unlisted case study page on anthonyis.uk. Do not publish or link it until Anthony says so.',
    '',
    line('Project', f.title),
    line('Quote', f.number),
    line('Contract signed', f.signed ? fmtDate(f.signed, 'long') : ''),
    line('Launched', f.launch ? fmtDate(f.launch, 'long') : 'not recorded in insights yet (ask Anthony)'),
    line('Final invoice paid', f.lastPaid ? fmtDate(f.lastPaid, 'long') : ''),
    '',
    list('What was designed (the quote’s scope lines)', f.scope),
    '',
    list('Pages and sections', f.pages),
    '',
    f.pictures.length
      ? `Pictures in the insights admin (Anthony can open these; a chat cannot):\n${f.pictures.map((p) => `- ${p.label}${p.date ? `, ${fmtDate(p.date, 'long')}` : ''}: ${p.count} pictures`).join('\n')}\n${base}/admin/brands/${brand.slug}/pictures/`
      : 'Pictures: none taken yet.',
    '',
    'Results: no check-in numbers are held yet. Ask Anthony for the figure, with the months it covers and where it came from.',
    '',
    f.needsApproval
      ? 'Approval: this client’s written approval is needed before anything is published. Ask Anthony whether he has it.'
      : 'Approval: Anthony has marked this client as not needing written approval before publishing.',
    '',
    'Rules for the page:',
    '- Follow the case study format in the project docs (the page-copy case study doc is the model). One H1, no H3s.',
    '- A result is a percentage with its window and its source beside it, compared with the same period a year earlier. No revenue figures in pounds.',
    '- Never invent a figure, a quote or a result. Mark a gap and ask.',
    '- The scope lines above come from the quote. They say what was designed, not what changed for customers: the page leads with what changed.',
    '- British English, short paragraphs, first person, no dashes as punctuation.',
    '- The site’s code is public: no client facts in commits, comments or sample pages beyond what the page itself shows.',
  ]
    .filter((l, i, a) => !(l === '' && a[i - 1] === ''))
    .join('\n');
}

export const PACK_CSS = `
.pack-facts { display: grid; grid-template-columns: max-content 1fr; gap: 8px 24px; margin: 0; }
.pack-facts dt { font: 500 14px/1.4 var(--display); letter-spacing: 0.02em; color: var(--muted); }
.pack-facts dd { margin: 0; }
.pack-list { margin: 0 0 16px; padding-left: 20px; }
.pack-brief { white-space: pre-wrap; font: 400 13px/1.5 ui-monospace, Menlo, monospace; border: 1px solid var(--line); padding: 16px; max-height: 320px; overflow: auto; }
`;

const btn = (action, slug, label, wait, kind = 'ghost', value = '') => `<button type="button" class="${kind}" data-action="${action}" data-token="${esc(slug)}" data-value="${esc(value)}" data-label="${esc(label)}" data-wait="${esc(wait)}">${esc(label)}</button>`;

export function packPage({ base, brand, project, pictures = [], error = '', shell }) {
  const f = packFacts(brand, project, pictures);
  const back = topBar(backLink(`/admin/brands/${brand.slug}/`, brand.name));
  const head = `<style>${PACK_CSS}</style>
  ${masthead('Insights', 'Admin')}
  <h1>${eyebrow(brand.name)}Case study pack</h1>
  <p class="sec-note">What docs and insights hold for this project, in one place, ready to become a case study. For you only. Nothing here goes to the client or onto the site by itself.</p>`;
  const linkForm = `<section class="sec full" id="link"><h2>Docs project</h2>
    <p class="sec-note">${brand.docs_key ? 'The key the quotes and invoices for this client share in docs.' : 'This client isn’t tied to a docs project yet. Type the key its quotes use in docs: the part before the number, so <b>SaltwaterSupply</b> for SaltwaterSupply_01.'}</p>
    <form class="form" data-save="pack-key" data-token="${esc(brand.slug)}">
      <label><span>Docs key</span><input name="key" value="${esc(brand.docs_key || '')}" maxlength="60" spellcheck="false"></label>
      <div class="wide"><button type="submit" class="btn">Save</button></div>
      <p class="status wide" role="status" hidden></p>
    </form></section>`;
  if (error) return shell({ base, title: `Case study pack: ${brand.name}`, body: `${head}<p class="empty">${esc(error)}</p>${linkForm}`, bar: back });
  if (!project.quote) {
    return shell({ base, title: `Case study pack: ${brand.name}`, body: `${head}<p class="empty">${brand.docs_key ? `No signed quote with the key ${esc(brand.docs_key)} was found in docs.` : 'No docs project yet.'}</p>${linkForm}`, bar: back });
  }
  const brief = packBrief(brand, f, base);
  const fact = (label, value) => (value ? `<dt>${esc(label)}</dt><dd>${value}</dd>` : '');
  const body = `${head}
  <div id="msg" class="status" role="status" hidden></div>
  <section class="sec full"><h2>The project</h2>
    <dl class="pack-facts">
      ${fact('Project', esc(f.title))}
      ${fact('Quote', esc(f.number))}
      ${fact('Contract signed', esc(fmtDate(f.signed, 'long')))}
      ${fact('Launched', f.launch ? esc(fmtDate(f.launch, 'long')) : `Not set. Add the launch date in <a href="/admin/brands/${esc(brand.slug)}/settings/">Settings</a>.`)}
      ${fact('Invoices', esc(`${f.paidStages} of ${f.stages} stages paid${f.lastPaid ? `, the last on ${fmtDate(f.lastPaid, 'long')}` : ''}`))}
    </dl>
  </section>
  ${f.scope.length ? `<section class="sec full"><h2>What was designed</h2><p class="sec-note">The scope lines from the signed quote.</p><ul class="pack-list">${f.scope.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>` : ''}
  ${f.pages.length ? `<section class="sec full"><h2>Pages and sections</h2><ul class="pack-list">${f.pages.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>` : ''}
  <section class="sec full"><h2>Pictures</h2>
    ${f.pictures.length ? `<ul class="pack-list">${f.pictures.map((p) => `<li>${esc(p.label)}${p.date ? `, ${esc(fmtDate(p.date, 'long'))}` : ''}: ${p.count} pictures</li>`).join('')}</ul>` : '<p class="sec-note">None taken yet.</p>'}
    <p class="btn-row"><a class="ghost" href="/admin/brands/${esc(brand.slug)}/pictures/">Open the pictures</a></p>
  </section>
  <section class="sec full"><h2>Results</h2><p class="sec-note">No check-in numbers yet. They join this page when the 30 and 90 day check-ins are built. Until then the figure, its window and its source come from you.</p></section>
  <section class="sec full" id="approval"><h2>Client approval</h2>
    <p class="sec-note">${f.needsApproval ? '<b>Needs the client’s written approval before publishing.</b> The brief below says so.' : 'Marked as not needing written approval before publishing.'}</p>
    <p class="btn-row">${f.needsApproval ? btn('pack-approval', brand.slug, 'Approval isn’t needed for this client', 'Saving…', 'ghost', 'off') : btn('pack-approval', brand.slug, 'Needs the client’s written approval', 'Saving…', 'ghost', 'on')}</p>
  </section>
  <section class="sec full" id="brief"><h2>Copy the brief</h2>
    <p class="sec-note">Everything a Claude chat needs to build the case study as an unlisted page. Paste it into a chat in this project.</p>
    <p class="btn-row"><button type="button" class="ghost primary" data-copy="${esc(brief)}">Copy the brief</button></p>
    <div class="pack-brief">${esc(brief)}</div>
  </section>
  ${linkForm}`;
  return shell({ base, title: `Case study pack: ${brand.name}`, body, bar: back });
}

// To Anthony, once, when a project's last stage is paid: the pack is ready.
export function packNotice({ brand, title, base }) {
  const link = `${base}/admin/brands/${brand.slug}/pack/`;
  return {
    subject: `Case study pack ready: ${brand.name}`,
    text: `${brand.name}${title ? ` (${title})` : ''} is paid in full, so its case study pack is ready.\n\nIt has the project's scope, dates and pictures in one place, with a brief to paste into a chat.\n\nOpen the pack: ${link}\n\nNothing has gone to the client or onto the site.\n`,
  };
}

// Marks the notice as sent. Returns false when it had already gone, so it is only ever sent once.
export async function claimPackNotice(env, brandId) {
  const r = await db(env).prepare(`UPDATE brands SET pack_told_at = ? WHERE id = ? AND pack_told_at IS NULL`).bind(now(), brandId).run();
  return Boolean(r.meta?.changes);
}
