// Runs: everything that fetches or asks, in one place, away from the client's pages. One list for
// every client (/admin/runs/), and one client on its own (/admin/brands/<slug>/runs/) with the
// method notes and the GA4 data check underneath.
//
// A row per AI assistant (when it last finished, what it's doing now, Run, Stop, Re-score), one for
// the GA4 audit (Run an audit, Make a report) and one for Clarity (Save today's snapshot). Runs in
// progress show in the strip above, which keeps them moving while the page is open.
import { esc, fmtDate, fmtDateTime } from '../docs/shared.js';
import { engineName } from './engine.js';
import { auditForm, checkSection } from './ga4view.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// items: [{ engine, last, done, method }] (last: the newest run, any status; done: the newest
// finished one; method: its method note, on the client's own page). audit: the latest audit.
// clarity: { ready, last, days, secret }. strip: the runs in progress (pages.js runStrip).
export function runsSection({ brand, items = [], audit = null, ga4 = { ready: false, email: '' }, clarity = { ready: false }, shop = null, strip = '', detail = false, promptCount = 0 }) {
  const slug = esc(brand.slug);
  const engineRow = ({ engine, last, done, trouble }) => {
    const name = esc(engineName(engine));
    const running = last && last.status === 'running';
    const when = done
      ? `${esc(fmtDateTime(done.started_at))}<span>${engine === 'google_aio' ? `Named in ${done.named} of ${done.n} AI Overviews` : `Named in ${done.named} of ${done.n} answers`}</span>`
      : '<span>Not finished yet</span>';
    const now = running ? 'Running' : last && last.status === 'cancelled' ? 'Stopped' : last && last.status === 'failed' ? 'Failed' : 'Ready';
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
      ? `<button type="button" class="ghost small" data-action="run-stop" data-token="${last.id}" data-label="Stop" data-confirm="Stop this run?">Stop</button>`
      : `<button type="button" class="ghost small primary" data-action="run-now" data-token="${slug}" data-value="${esc(engine)}" data-label="Run" data-confirm="Run ${name} now?" data-wait="Starting ${name}…">Run</button>
         ${rescore ? `<button type="button" class="ghost small" data-action="rescore" data-token="${rescore.id}" data-label="Re-score" data-confirm="Score every answer again?" data-wait="Re-scoring…">Re-score</button>` : ''}`;
    return `<tr${notes.length ? ' class="has-why"' : ''}><th scope="row">${name}</th><td class="when">${when}</td><td>${now}</td><td class="run-act">${buttons}</td></tr>${notes.length ? `<tr class="why-row"><td colspan="4">${notes.map((n) => `<p class="run-why">${n}</p>`).join('')}</td></tr>` : ''}`;
  };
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
  return `<section class="runs-client" id="${slug}">
    <div class="runs-head"><h2>${detail ? 'Runs' : `<a href="/admin/brands/${slug}/runs/">${esc(brand.name)}</a>`}</h2>
      <p>${brand.active === 0 ? 'Weekly run off' : 'Weekly run on'}${promptCount ? `, ${plural(promptCount, 'prompt')}` : ', no prompts yet'}.
      <a href="/admin/brands/${slug}/overview/">Open the pages</a></p>
      ${items.length ? `<button type="button" class="ghost small primary" data-action="run-now" data-token="${slug}" data-label="Run everything" data-confirm="Run everything for one issue now? Every assistant, the GA4 audit and Clarity." data-wait="Starting the runs…">Run everything</button>` : ''}</div>
    ${strip}
    <div class="table-wrap"><table class="runs-table">
      <thead><tr><th>What</th><th>Last finished</th><th>Now</th><th></th></tr></thead>
      <tbody>${items.map(engineRow).join('')}${ga4Row}${shopRow}${clarityRow}</tbody></table></div>
    ${method}
  </section>`;
}

export const RUNS_CSS = `
.runs-client { margin: 0 0 56px; }
.runs-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 24px; margin-bottom: 16px; }
.runs-head h2 { margin: 0; flex: 1 1 auto; }
.runs-head h2 a { color: inherit; }
.runs-head p { margin: 0; font-size: 14px; color: var(--muted); }
.runs-table th[scope=row] { font: 500 15px/1.3 var(--display); white-space: nowrap; }
.runs-table .when span { display: block; margin-top: 2px; font-size: 13px; color: var(--muted); }
.runs-table tr.has-why > * { border-bottom: 0; padding-bottom: 6px; }
.runs-table .why-row td { padding-top: 0; }
.runs-table .run-why { margin: 0 0 4px; max-width: 70ch; font-size: 14px; line-height: 1.4; }
.runs-table .run-act { text-align: right; white-space: nowrap; }
.runs-table .run-act .ghost + .ghost { margin-left: 8px; }
.runs-table .form-row td { padding: 0; border: 0; }
.runs-table .new-audit { margin: 0 0 16px; }
.runs-more { margin-top: 16px; border-top: 1px solid var(--line); padding-top: 12px; }
.runs-more > summary { cursor: pointer; font: 500 14px/1.3 var(--display); text-transform: uppercase; }
.runs-notes p { margin: 0 0 12px; }
@media (max-width: 720px) { .runs-table .run-act { white-space: normal; text-align: left; } }
`;
