// Runs: everything that fetches or asks, in one place, away from the client's pages. One list for
// every client (/admin/runs/), and one client on its own (/admin/brands/<slug>/runs/) with the
// method notes and the GA4 data check underneath.
//
// One line for the whole issue with Run everything, then a card per AI assistant whose bar stays
// (filling while it runs, full once finished) with Run one, Stop and Re-score as small links. The
// GA4 audit, Shopify and Clarity sit in a table under Analytics. While runs go, the page asks for
// progress and the cards fill; it reloads once all have finished.
import { esc, fmtDate, fmtDateTime } from '../docs/shared.js';
import { engineName } from './engine.js';
import { auditForm, checkSection } from './ga4view.js';
import { scheduleLine } from './dashboard.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// items: [{ engine, last, done, method }] (last: the newest run, any status; done: the newest
// finished one; method: its method note, on the client's own page). audit: the latest audit.
// clarity: { ready, last, days, secret }. going: progressOf for the runs in progress.
export function runsSection({ brand, items = [], audit = null, ga4 = { ready: false, email: '' }, clarity = { ready: false }, shop = null, going = [], detail = false, promptCount = 0 }) {
  const slug = esc(brand.slug);
  const live = new Map(going.map((g) => [g.id, g]));
  // A card per assistant. The bar stays: full when the newest run finished, filling while one runs,
  // part-full when one failed or was stopped, empty before the first run.
  const engineCard = ({ engine, last, done, trouble }) => {
    const name = esc(engineName(engine));
    const running = last && last.status === 'running';
    const g = running ? live.get(last.id) : null;
    const state = running ? 'running' : !last ? 'none' : last.status === 'complete' ? 'done' : last.status === 'cancelled' ? 'stopped' : 'failed';
    const word = { running: 'Running', none: 'Not run yet', done: 'Finished', stopped: 'Stopped', failed: 'Failed' }[state];
    const named = (r) => (engine === 'google_aio' ? `Named in ${r.named} of ${r.n} AI Overviews` : `Named in ${r.named} of ${r.n} answers`);
    const percent = running ? (g?.percent ?? 0) : state === 'done' ? 100 : last && last.total ? Math.round((last.n / last.total) * 100) : 0;
    const count = running ? esc(g?.count ?? `${last.n} of ${last.total}`) : state === 'done' ? esc(fmtDateTime(done.started_at)) : last ? `${last.n} of ${last.total}` : '';
    const left = running ? esc(g?.left ?? 'Working out how long is left') : state === 'done' ? named(done) : '';
    // The last good run, under a run that's going, failed or was stopped.
    const before = state !== 'done' && done ? `<p class="rc-sub">Last finished ${esc(fmtDateTime(done.started_at))}. ${named(done)}.</p>` : '';
    // What went wrong in the newest run, in words: a run that failed or was stopped short isn't
    // used by any page, and answers scored by rule only wait for Re-score.
    const f = trouble?.failed?.n ? trouble.failed : null;
    const why = (t) => (t.why ? `: ${esc(String(t.why).replace(/\.$/, ''))}.` : '.');
    const notes = [];
    if (last && (last.status === 'failed' || last.status === 'cancelled')) {
      notes.push(`The run of ${esc(fmtDateTime(last.started_at))} ${trouble?.partial?.n && !f && last.n * 2 >= last.total ? `got its answers, but ${trouble.partial.n} could only be scored by rule` : `got ${last.n} of ${last.total} answers`}, so no page uses it.${f ? ` ${f.n} failed${why(f)}` : ''}`);
    } else if (f) notes.push(`${f.n} ${f.n === 1 ? 'answer' : 'answers'} failed${running ? ' so far' : ''}${why(f)}`);
    if (trouble?.partial?.n) notes.push(`${trouble.partial.n} scored by rule only${why(trouble.partial)} Press Re-score once that is fixed.`);
    // Re-score works on the newest finished run, or on a newer one that failed because its answers
    // could only be scored by rule.
    const rescore = last && last.status === 'failed' && trouble?.partial?.n ? last : done;
    const buttons = running
      ? `<button type="button" class="textbtn" data-action="run-stop" data-token="${last.id}" data-label="Stop" data-confirm="Stop this run?">Stop</button>`
      : `<button type="button" class="textbtn" data-action="run-now" data-token="${slug}" data-value="${esc(engine)}" data-label="Run ${name} only" data-confirm="Run ${name} now?" data-wait="Starting ${name}…">Run ${name} only</button>
         ${rescore ? `<button type="button" class="textbtn" data-action="rescore" data-token="${rescore.id}" data-label="Re-score" data-confirm="Score every answer again?" data-wait="Re-scoring…">Re-score</button>` : ''}`;
    return `<article class="run-card is-${state}" data-engine="${esc(engine)}"${running ? ` data-run="${last.id}"` : ''}>
      <div class="rc-top"><h3>${name}</h3><p class="rc-state">${word}</p></div>
      <span class="run-meter" role="progressbar" aria-label="${name}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="width:${percent}%"></span></span>
      <p class="rc-count"><span data-count>${count}</span>${left ? `<span data-left>${left}</span>` : ''}</p>
      ${before}${notes.map((n) => `<p class="run-why">${n}</p>`).join('')}
      <div class="rc-act">${buttons}</div>
    </article>`;
  };
  // One line for the whole issue: how many assistants have finished, and which are going.
  const finished = items.filter((i) => i.last?.status === 'complete').length;
  const runningNames = items.filter((i) => i.last?.status === 'running').map((i) => engineName(i.engine));
  const summary = items.length
    ? `${finished} of ${items.length} assistants finished.${runningNames.length ? ` ${esc(runningNames.join(', ').replace(/, ([^,]*)$/, ' and $1'))} ${runningNames.length === 1 ? 'is' : 'are'} running. They finish on their own, all at once, about 6 to 8 answers a minute each. You can close the page.` : ''}`
    : 'No assistants are set up yet.';
  const ga4Row = (() => {
    if (!brand.ga4_property) return `<tr><th scope="row">GA4 audit</th><td class="when"><span>Add the GA4 property in Settings first.</span></td><td></td><td></td></tr>`;
    if (!ga4.ready) return `<tr><th scope="row">GA4 audit</th><td class="when"><span>The Google login isn't set up: add GOOGLE_SA_KEY in Cloudflare.</span></td><td></td><td></td></tr>`;
    const x = audit?.data;
    const when = x ? `${esc(fmtDate(x.period.start))} to ${esc(fmtDate(x.period.end, 'long'))}<span>Run ${esc(fmtDateTime(audit.created_at))}</span>` : '<span>No audit yet</span>';
    return `<tr><th scope="row">GA4 audit</th><td class="when">${when}</td><td>${x ? esc({ clean: 'Data clean', care: 'Use with care', bad: 'Not reliable' }[x.check?.rating] || 'Ready') : 'Ready'}</td>
      <td class="run-act"><button type="button" class="ghost small primary" data-toggle="audit-${slug}" data-open="Run an audit" data-close="Close" aria-controls="audit-${slug}" aria-expanded="false">Run an audit</button>
      ${audit ? `<button type="button" class="ghost small" data-action="report-ga4" data-token="${slug}" data-value="${audit.id}" data-label="Make a report" data-wait="Making the report…">Make a report</button>` : ''}</td></tr>
      <tr class="form-row"><td colspan="4"><div class="new-audit" id="audit-${slug}" hidden>${auditForm(brand, slug)}<p class="note">Read as ${esc(ga4.email)}, which needs Viewer access in GA4 and Restricted access in Search Console.</p></div></td></tr>`;
  })();
  const clarityRow = clarity.ready
    ? `<tr><th scope="row">Clarity</th><td class="when">${clarity.last ? `${esc(fmtDate(clarity.last, 'long'))}<span>${plural(clarity.days, 'day')} saved; one is saved each morning</span>` : '<span>No snapshots yet</span>'}</td><td>Ready</td>
      <td class="run-act"><button type="button" class="ghost small" data-action="clarity-fetch" data-token="${slug}" data-label="Save today's snapshot" data-wait="Reading Clarity…">Save today's snapshot</button></td></tr>`
    : brand.clarity_project || clarity.secret
      ? `<tr><th scope="row">Clarity</th><td class="when"><span>Add the Clarity token in Cloudflare as ${esc(clarity.secret)}.</span></td><td></td><td></td></tr>`
      : '';
  const shopRow = !shop
    ? ''
    : shop.ready && !shop.connected
      ? `<tr><th scope="row">Shopify</th><td class="when"><span>Not connected yet. Open the app's install link (Dev Dashboard, the app, Distribution) and press Install, or send it to the client to press.</span></td><td></td><td></td></tr>`
    : shop.ready
      ? `<tr><th scope="row">Shopify</th><td class="when">${shop.last ? `${esc(fmtDateTime(shop.last))}<span>Orders are read each morning</span>` : '<span>Not read yet</span>'}</td><td>Ready</td>
      <td class="run-act"><button type="button" class="ghost small" data-action="shopify-sync" data-token="${slug}" data-label="Read orders now" data-wait="Reading Shopify…">Read orders now</button></td></tr>`
      : `<tr><th scope="row">Shopify</th><td class="when"><span>Add the store's app in Cloudflare as ${esc(shop.secrets.id)} and ${esc(shop.secrets.secret)}.</span></td><td></td><td></td></tr>`;
  const method = detail
    ? items.filter((i) => i.method).map((i) => `<details class="runs-more"><summary>How the ${esc(engineName(i.engine))} run of ${esc(fmtDate(i.done.started_at, 'long'))} was made</summary>${i.method}</details>`).join('')
      + (audit?.data?.check ? `<details class="runs-more"><summary>GA4 data check: ${esc(fmtDate(audit.data.period.start))} to ${esc(fmtDate(audit.data.period.end, 'long'))}</summary>${checkSection(audit.data, false)}</details>` : '')
    : '';
  const data = `${ga4Row}${shopRow}${clarityRow}`;
  return `<section class="runs-client${detail ? ' detail' : ''}" id="${slug}">
    <div class="runs-head"><h2>${detail ? 'Runs' : `<a href="/admin/brands/${slug}/runs/">${esc(brand.name)}</a>`}</h2>
      <p>${esc(scheduleLine(brand))}${promptCount ? `, ${plural(promptCount, 'prompt')}` : ', no prompts yet'}.
      <a href="/admin/brands/${slug}/overview/">Open the pages</a></p></div>
    <div class="runs-all">
      <p class="runs-sum" aria-live="polite">${summary}</p>
      ${items.length ? `<button type="button" class="btn run-all" data-action="run-now" data-token="${slug}" data-label="Run everything" data-confirm="Run everything for one issue now? Every assistant, the GA4 audit and Clarity." data-wait="Starting the runs…">Run everything</button>` : ''}
    </div>
    ${items.length ? `<div class="run-cards" data-brand="${slug}">${items.map(engineCard).join('')}</div>` : ''}
    ${data ? `<h3 class="runs-sub">Analytics</h3>
    <div class="table-wrap"><table class="runs-table">
      <thead><tr><th>What</th><th>Latest</th><th>Now</th><th></th></tr></thead>
      <tbody>${data}</tbody></table></div>` : ''}
    ${method}
  </section>`;
}

export const RUNS_CSS = `
.runs-client { margin: 0 0 56px; }
.runs-client.detail { padding-top: 48px; }
.runs-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 24px; margin-bottom: 16px; }
.runs-head h2 { margin: 0; flex: 1 1 auto; }
.runs-head h2 a { color: inherit; }
.runs-head p { margin: 0; font-size: 14px; color: var(--muted); }
.runs-all { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 32px; padding: 24px 0; border-top: 1px solid currentColor; }
.runs-sum { flex: 1 1 360px; margin: 0; font: 500 20px/1.35 var(--display); }
.runs-all .run-all { width: auto; }
.run-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 24px; margin: 8px 0 64px; }
.run-card { display: flex; flex-direction: column; gap: 16px; padding: 28px; background: var(--box); }
.rc-top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.rc-top h3 { margin: 0; font: 500 18px/1.2 var(--display); }
.rc-state { margin: 0; font: 500 13px/1.2 var(--display); text-transform: uppercase; letter-spacing: .02em; }
.run-card .run-meter { display: block; height: 8px; background: rgba(127,127,127,.25); overflow: hidden; }
.run-card .run-meter > span { display: block; height: 100%; background: #0059ff; transition: width .6s ease; }
.run-card.is-failed .run-meter > span, .run-card.is-stopped .run-meter > span { opacity: .4; }
.run-card.is-none .rc-state, .run-card.is-none .rc-count { color: var(--muted); }
.rc-count { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; margin: 0; font: 500 14px/1.35 var(--display); }
.rc-count [data-left] { color: var(--muted); }
.rc-sub, .run-card .run-why { margin: 0; font: 400 14px/1.5 var(--display); color: var(--muted); }
.run-card .run-why { color: inherit; padding-top: 12px; border-top: 1px solid var(--line); }
.run-card .run-why + .run-why { padding-top: 0; border-top: 0; }
.rc-act { display: flex; flex-wrap: wrap; gap: 8px 24px; margin-top: auto; padding-top: 12px; }
.rc-act .textbtn { font-size: 13px; text-decoration: underline; text-underline-offset: 3px; }
.runs-sub { margin: 0 0 16px; font: 500 14px/1.3 var(--display); text-transform: uppercase; }
.runs-table th[scope=row] { font: 500 15px/1.3 var(--display); white-space: nowrap; }
.runs-table .when span { display: block; margin-top: 2px; font-size: 13px; color: var(--muted); }
.runs-table tr.has-why > * { border-bottom: 0; padding-bottom: 6px; }
.runs-table .why-row td { padding-top: 0; }
.runs-table .run-why { margin: 0 0 4px; max-width: 70ch; font-size: 14px; line-height: 1.4; }
.runs-table th[scope=row], .runs-table td { padding-top: 20px; padding-bottom: 20px; }
.runs-table .run-act { text-align: right; white-space: nowrap; }
.runs-table .run-act .ghost + .ghost { margin-left: 8px; }
.runs-table .form-row td { padding: 0; border: 0; }
.runs-table .new-audit { margin: 0 0 16px; }
.runs-more { margin-top: 16px; border-top: 1px solid var(--line); padding-top: 12px; }
.runs-more > summary { cursor: pointer; font: 500 14px/1.3 var(--display); text-transform: uppercase; }
.runs-notes p { margin: 0 0 12px; }
@media (max-width: 720px) { .runs-table .run-act { white-space: normal; text-align: left; } }
`;
