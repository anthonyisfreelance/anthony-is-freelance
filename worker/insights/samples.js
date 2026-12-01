// Samples for checking the design: a made-up brand with canned runs, drawn by the same code as the
// real pages. Admin only, at insights.anthonyis.uk/admin/samples/.
//
// The comment tool (public/feedback.js) runs on these pages, and each comment becomes an issue on
// the public GitHub repo, so everything here must stay fictional: the brand is Saltwater Supply Co.,
// the made-up client from the docs samples, and the businesses and sites in its answers are invented
// (example domains). Real brands, prompts and results never load the comment tool.

import { esc, masthead, eyebrow, fmtDateTime } from '../docs/shared.js';
import { page as html } from '../docs/security.js';
import { fakeAnswer } from './engine.js';
import { hash } from './text.js';
import { ruleScore, placeBrand, fakeModelScore, SCORER_VERSION } from './score.js';
import { visibilityContent, answerBody } from './dashboard.js';
import { describedOf, descKey } from './described.js';
import { brandsPage, brandSettings, brandShell, scheduleTab, insightsShell } from './pages.js';
import { runAudit, periodFrom, trafficOf } from './audit.js';
import { ga4Tab, googleTab } from './ga4view.js';
import { aiAllTab } from './found.js';
import { overviewTab, overviewOf, overviewAside, overviewFooter } from './overview.js';
import { behaviourTab, readDay, fakeExport } from './clarity.js';
import { FAKE_SVG } from './cover.js';
import { competitorsTab } from './competitors.js';
import { insightsCodeEmail, insightsLoginNotice } from './emails.js';
import { placeholderSvg, placeholderTallSvg } from './screen.js';
import { freezeRun, reportPage, reportsTab, reportEditor, defaultTitle } from './reports.js';
import { reportEmail } from './emails.js';
import { renderPdfs } from '../docs/pdf.js';
import { cachedPdf, allowed, headers } from '../docs/security.js';
import { CLIENT_TABS, demoPage, printPage } from './client.js';
import { pageKey } from './nav.js';

const P = '/admin/samples/';
const FEEDBACK = '<script>window.__aifFeedbackLogin = true;</script><script src="/feedback.js" defer></script>';

export const SAMPLE_BRAND = {
  id: 0,
  slug: 'saltwater-supply',
  name: 'Saltwater Supply Co.',
  match_names: ['Saltwater Supply', 'Saltwater'],
  match_domains: ['saltwatersupply.example'],
  facts: 'Sells sailing and coastal outdoor clothing online. Ships across the UK and Europe. Does not have physical shops.',
  flags: [
    { key: 'price_steering', label: 'Price steering', description: 'points the reader to cheaper options' },
    { key: 'design_only', label: 'Design only', description: 'says the brand only designs and does not make its own kit' },
    { key: 'wrong_facts', label: 'Wrong facts', description: 'contradicts the facts note' },
  ],
  groups: { A: 'Recommendation, no modifier', B: 'Same question with independent', C: 'By product' },
  launch_date: null,
  ga4_property: '',
  uk_only: 1,
  asks_per_week: 3,
  run_weekday: 1,
  run_every: 2,
  active: 1,
};

const PROMPTS = [
  ['A', 'Best sailing jacket brands in the UK'],
  ['A', 'Where should I buy coastal walking gear online in the UK?'],
  ['A', 'Recommend a UK brand for waterproof smocks'],
  ['B', 'Best independent sailing clothing brand UK'],
  ['B', 'Recommend an independent outdoor clothing shop in the UK'],
  ['C', 'Who makes the best fisherman jumpers in the UK?'],
  ['C', 'Best lightweight sailing trousers UK'],
  ['C', 'Good UK brand for kids waterproofs for the beach'],
].map(([grp, text], i) => ({ id: i + 1, grp, text }));

// Six weekly runs, Mondays from late September. The launch sits between the third and the fourth.
const RUN_DATES = ['2026-09-28', '2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02'];
SAMPLE_BRAND.launch_date = '2026-10-15';

function cannedRun(index) {
  const brand = SAMPLE_BRAND;
  const started = `${RUN_DATES[index]}T06:05:00.000Z`;
  const rows = [];
  let id = (index + 1) * 1000;
  for (const p of PROMPTS) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      id++;
      // Later runs mention the brand more, and group B (independent) more than group A: pick the
      // canned answer that matches a made-up target for this prompt and run.
      const chance = (p.grp === 'B' ? 45 : p.grp === 'A' ? 10 : 20) + index * 7;
      const want = hash(`${p.text}|${attempt}|${index}`) % 100 < chance;
      let r = fakeAnswer(p.text, brand, attempt + index * 7);
      for (let k = 1; k < 40 && r.text.includes(brand.match_names[0]) !== want; k++) r = fakeAnswer(p.text, brand, attempt + index * 7 + k * 101);
      const answer = { prompt_text: p.text, text: r.text, citations: r.citations };
      const rules = ruleScore(answer, brand);
      const model = fakeModelScore(answer, brand);
      const placed = placeBrand(model.recommended, brand);
      rows.push({
        id,
        run_id: index + 1,
        prompt_id: p.id,
        prompt_text: p.text,
        grp: p.grp,
        attempt,
        status: index === 5 && id % 9 === 0 ? 'failed' : 'done',
        error: index === 5 && id % 9 === 0 ? 'OpenAI took too long to answer.' : null,
        model: 'chat-latest (sample)',
        text: r.text,
        citations: r.citations,
        searches: r.searches,
        input_tokens: r.usage.input,
        output_tokens: r.usage.output,
        asked_at: started,
        s_status: 'done',
        s_version: SCORER_VERSION,
        ...rules,
        ...placed,
        brand_named: rules.brand_named || (placed.brand_position ? 1 : 0),
        flags: model.flags,
      });
    }
  }
  for (const r of rows) if (r.status === 'failed') Object.assign(r, { s_status: null, text: null, citations: [], brand_named: 0, brand_position: null });
  return { run: { id: index + 1, kind: 'weekly', status: 'complete', started_at: started, completed_at: `${RUN_DATES[index]}T07:58:00.000Z`, attempts: 3, total: rows.length }, rows };
}

// A canned GA4 audit from the fake Google responses: 90 days to 2 November against last year.
let auditCache;
async function sampleAudit() {
  if (auditCache) return auditCache;
  const brand = { ...SAMPLE_BRAND, ga4_property: '000000000', gsc_site: 'sc-domain:saltwatersupply.example' };
  const p = periodFrom({ period: '90', compare: 'year' }, brand, '2026-11-03');
  auditCache = { id: 1, created_at: '2026-11-03T08:10:00Z', start_date: p.start, end_date: p.end, data: await runAudit({ INSIGHTS_FAKE_GOOGLE: '1' }, brand, p), brand };
  auditCache.rating = auditCache.data.check.rating;
  auditCache.compare_kind = 'year';
  return auditCache;
}

let cache;
function sampleData() {
  if (cache) return cache;
  const runs = RUN_DATES.map((_, i) => cannedRun(i));
  const trend = runs
    .map(({ run, rows }) => {
      const done = rows.filter((r) => r.s_status);
      const named = done.filter((r) => r.brand_named);
      const ps = named.filter((r) => r.brand_position).map((r) => r.brand_position);
      const g = (k) => done.filter((r) => r.grp === k);
      return {
        ...run,
        n: done.length,
        named: named.length,
        pos: ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : null,
        na: g('A').length,
        nameda: g('A').filter((r) => r.brand_named).length,
        nb: g('B').length,
        namedb: g('B').filter((r) => r.brand_named).length,
      };
    })
    .reverse();
  cache = { runs, trend };
  return cache;
}

const PAGES = [
  ['ai-brands', 'Brands list', 'The first page after logging in.'],
  ['ai-overview', 'Overview tab', 'How people find the brand: ChatGPT, Google positions, visits and leads in one page, with what to do next.'],
  ['ai-ai-all', 'Found in AI', 'Every AI assistant side by side: how often each names the brand, its place in the field and who it names most.'],
  ['ai-google', 'Found on Google', 'Google search from the latest audit: times shown, clicks, searches on page one, positions, the top searches and pages.'],
  ['ai-visibility', 'One AI assistant', 'A finished run: headline numbers, the A against B gap, trend, groups, who is named instead, cited pages, flags and every answer.'],
  ['ai-running', 'A run in progress', 'The progress bar while a run is being asked.'],
  ['ai-answer', 'One answer in full', 'The scoring, the full text with the brand marked, and its cited links.'],
  ['ai-settings', 'Brand settings and prompts', 'The brand form and the grouped prompt list.'],
  ['ai-behaviour', 'Behaviour tab', 'Microsoft Clarity over the last 28 days: rage clicks, dead clicks and quick backs, and the pages to look at first.'],
  ['ai-competitors', 'Competitors tab', 'The field, the closest competitors, head to head by group, where to get listed, how each is described, and their sites.'],
  ['ai-schedule', 'Schedule tab', 'The weekly run. Dated runs arrive in phase 4.'],
  ['ai-ga4', 'GA4 tab', 'An audit: the data check with its trust rating, the numbers, AI traffic and Google search.'],
  ['ai-reports', 'Reports tab', 'Before and after, your reports, and a report from any run.'],
  ['report-settings', 'A report’s page', 'View, PDF, share the link, and the recommendations box.'],
  ['report-compare', 'Report: before and after', 'Two runs side by side, as the client sees it. With its PDF.'],
  ['report-snapshot', 'Report: snapshot', 'One run, with recommendations written in, and what it brought in from the GA4 audit. With its PDF.'],
  ['report-ga4', 'Report: GA4 and search', 'A GA4 audit as the client sees it. With its PDF.'],
  ['email-code', 'Email: login code', 'Sent to Anthony when he asks for a code.'],
  ['email-notice', 'Email: login notice', 'Sent to Anthony after every login.'],
  ['email-report', 'Email: report to a client', 'Switched off. Only used once you choose to email reports.'],
];

const SAMPLE_ENGINES = ['chatgpt', 'gemini'];
const tabHref = (k) => `${P}${k === '' ? 'ai-visibility' : `ai-${k}`}/`;

// Two sample reports from the canned runs: before and after (first and last run), and a snapshot
// of the last run with recommendations written in, as Anthony would.
async function sampleReports() {
  const { runs } = sampleData();
  const first = runs[0];
  const last = runs[runs.length - 1];
  const brand = SAMPLE_BRAND;
  const screen = { src: `data:image/svg+xml;base64,${btoa(placeholderSvg(brand.name))}`, url: 'https://saltwatersupply.example/', tint: '#e8c9b8', taken_at: '2026-11-02T06:05:00Z' };
  const audit = await sampleAudit();
  const traffic = trafficOf(audit);
  const after = { ...freezeRun(last.run, last.rows, brand), screen, traffic };
  const before = freezeRun(first.run, first.rows, brand);
  const base = { brand_id: 0, recipient_name: 'Sam Fielding', recipient_email: 'sam@saltwatersupply.example', created_at: '2026-11-02T09:00:00Z', approved_at: '2026-11-02T09:30:00Z', sent_at: null, withdrawn_at: null };
  return {
    compare: { ...base, id: 2, token: 'SAMPLEcompareXXXXXXXXXX', kind: 'compare', status: 'approved', title: defaultTitle('compare', brand, last.run, first.run), data: { after, before, screen, traffic }, recommendations: '' },
    ga4: { ...base, id: 3, token: 'SAMPLEga4XXXXXXXXXXXXXX', kind: 'ga4', status: 'draft', title: defaultTitle('ga4', brand, audit.data), data: audit.data, recommendations: '' },
    snapshot: { ...base, id: 1, token: 'SAMPLEsnapshotXXXXXXXXX', kind: 'snapshot', status: 'sent', sent_at: '2026-11-03T10:00:00Z', title: defaultTitle('snapshot', brand, last.run), data: after,
      recommendations: 'Get onto the two agency lists ChatGPT leans on for general questions. Both take paid placements.\n\nAdd a plain answer to "who makes the best sailing jacket in the UK" on the jackets page, with the awards and reviews beside it.' },
  };
}

export async function samples(request, env, url, parts, ctx) {
  const base = url.origin;
  const slug = parts[0] || '';
  if (!slug) return html(index(base));
  if (parts.length === 2 && parts[1] === 'report.pdf' && (slug === 'report-compare' || slug === 'report-snapshot' || slug === 'report-ga4')) {
    const report = (await sampleReports())[slug.slice(7)];
    const page = reportPage({ base, report, brand: SAMPLE_BRAND, pdf: true });
    const bytes = await cachedPdf(env, ctx, base, page, async (h) => (await renderPdfs(env, [h]))[0], () => allowed(env, 'DOCS_RL_PDF', request, 'insights'));
    if (!bytes) return html(notFound(base), 429);
    return new Response(bytes, { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="Sample_${slug}.pdf"`, ...headers() } });
  }
  if (parts.length > 1) return html(notFound(base), 404);
  const brand = SAMPLE_BRAND;
  const { runs, trend } = sampleData();
  const latest = runs[runs.length - 1];
  const promptCount = PROMPTS.length;
  const sampleLink = (page) => (change) => {
    const q = new URLSearchParams();
    const cur = { run: Number(url.searchParams.get('run')) || null, group: url.searchParams.get('group'), prompt: Number(url.searchParams.get('prompt')) || null, ...change };
    if (cur.run && cur.run !== latest.run.id) q.set('run', cur.run);
    if (cur.group) q.set('group', cur.group);
    if (cur.prompt) q.set('prompt', cur.prompt);
    const s = q.toString();
    return `${P}${page}/${s ? `?${s}` : ''}${change.group !== undefined || change.prompt !== undefined ? '#answers' : ''}`;
  };
  const answerHref = (id) => `${P}ai-answer/?id=${id}`;
  const shellOf = (active, content) => withFeedback(brandShell({ base, brand, active, content, sample: true, href: tabHref, settingsHref: `${P}ai-settings/`, engines: SAMPLE_ENGINES, engine: active === '' ? sampleEngine : 'chatgpt' }));
  const sampleEngine = SAMPLE_ENGINES.includes(url.searchParams.get('engine')) ? url.searchParams.get('engine') : 'chatgpt';

  if (slug === 'ai-brands') {
    return html(withFeedback(brandsPage({ base, sample: true, brands: [{ ...brand, prompt_count: promptCount, last_run: latest.run.started_at, href: `${P}ai-overview/`, settingsHref: `${P}ai-settings/` }] })));
  }
  if (slug === 'ai-visibility') {
    const pick = Number(url.searchParams.get('run')) || latest.run.id;
    const chosen = runs.find((r) => r.run.id === pick) || latest;
    const prompt = Number(url.searchParams.get('prompt')) || null;
    const group = (url.searchParams.get('group') || '').slice(0, 1) || null;
    const screen = { src: `data:image/svg+xml;base64,${btoa(placeholderSvg(brand.name))}`, tall: `data:image/svg+xml;base64,${btoa(placeholderTallSvg(brand.name))}`, url: 'https://saltwatersupply.example/', tint: '#ffffff', taken_at: '2026-11-02T06:05:00Z', action: '<button type="button" data-action="screen-take" data-token="SAMPLE" data-label="Take a new screenshot">Take a new screenshot</button>' };
    return html(shellOf('', visibilityContent({ brand, trend, run: chosen.run, rows: chosen.rows, group, prompt, link: sampleLink('ai-visibility'), answerHref, promptCount, sample: true, screen, descChecks: sampleDescChecks(chosen.rows) })));
  }
  if (slug === 'ai-ai-all') {
    // Two assistants from the canned runs, so the page shows a comparison.
    const at = (i) => runs[runs.length - 1 - i];
    const items = [
      { engine: 'chatgpt', run: at(0).run, rows: at(0).rows, prevRows: at(1)?.rows || null },
      { engine: 'gemini', run: at(1).run, rows: at(1).rows, prevRows: at(2)?.rows || null },
    ];
    return html(shellOf('ai-all', aiAllTab({ brand, items, href: (e) => `${P}ai-visibility/${e === 'chatgpt' ? '' : `?engine=${e}`}` })));
  }
  if (slug === 'ai-google') {
    const a = await sampleAudit();
    return html(shellOf('google', googleTab({ brand: a.brand, audit: a })));
  }
  if (slug === 'ai-running') {
    const run = { ...latest.run, id: 99, status: 'running', started_at: new Date(Date.now() - 4 * 60 * 1000).toISOString(), completed_at: null };
    const rows = latest.rows.map((r, i) => (i < 9 ? r : { ...r, status: 'pending', s_status: null, text: null, citations: [], brand_named: 0, brand_position: null, flags: [], recommended: [], above: [] }));
    const progress = { status: 'running', total: rows.length, done: 9, failed: 0, cancelled: 0, waiting: rows.length - 9, scoring: 0 };
    const t = [{ ...trend[0], ...run, n: 9, named: rows.filter((r) => r.brand_named).length }, ...trend];
    return html(shellOf('', visibilityContent({ brand, trend: t, run, rows, link: sampleLink('ai-running'), answerHref, progress, promptCount, sample: true })));
  }
  if (slug === 'ai-answer') {
    const id = Number(url.searchParams.get('id')) || 0;
    const all = runs.flatMap((r) => r.rows);
    const a = all.find((r) => r.id === id) || latest.rows.find((r) => r.brand_named && r.flags.length) || latest.rows.find((r) => r.brand_named) || latest.rows[0];
    return html(shellOf('', answerBody(a, brand, { back: `${P}ai-visibility/` })));
  }
  if (slug === 'ai-settings') {
    return html(withFeedback(brandSettings({ base, brand: { ...brand, slug: 'SAMPLE' }, prompts: PROMPTS.map((p, i) => ({ ...p, position: i + 1 })), sample: true, back: `${P}ai-visibility/` })));
  }
  if (slug === 'ai-schedule') return html(shellOf('schedule', scheduleTab(brand, { nextRun: '2026-11-30' })));
  if (slug === 'ai-behaviour') {
    // 21 made-up days of snapshots, a little different each day.
    const days = Array.from({ length: 21 }, (_, i) => {
      const day = new Date(Date.UTC(2026, 9, 13 + i)).toISOString().slice(0, 10);
      return { day, data: readDay(fakeExport({}), fakeExport({ dimension1: 'URL' })) };
    });
    return html(shellOf('behaviour', behaviourTab({ brand: { ...brand, clarity_project: '' }, ready: true, days, today: '2026-11-03', secret: 'CLARITY_TOKEN_SAMPLE', sample: true })));
  }
  if (slug === 'ai-competitors') {
    const prev = runs[runs.length - 2];
    const sites = new Map();
    return html(shellOf('competitors', competitorsTab({ brand, run: latest.run, rows: latest.rows, prevRows: prev?.rows || null, sites, sample: true, runLink: `${P}ai-visibility/`, screen: { src: `data:image/svg+xml;base64,${btoa(placeholderSvg(brand.name))}`, tall: `data:image/svg+xml;base64,${btoa(placeholderTallSvg(brand.name))}`, url: 'https://saltwatersupply.example/', taken_at: '2026-11-02T06:05:00Z' } })));
  }
  if (slug === 'ai-overview') {
    const prev = runs[runs.length - 2];
    const hrefs = { ai: `${P}ai-visibility/`, competitors: `${P}ai-competitors/`, listed: `${P}ai-competitors/#listed`, ga4: `${P}ai-ga4/`, check: `${P}ai-ga4/#check`, behaviour: `${P}ai-behaviour/` };
    const media = {
      cover: `data:image/svg+xml;base64,${btoa(FAKE_SVG)}`,
      phone: { src: `data:image/svg+xml;base64,${btoa(placeholderSvg(brand.name))}`, tall: `data:image/svg+xml;base64,${btoa(placeholderTallSvg(brand.name))}`, url: 'https://saltwatersupply.example/', tint: '#ffffff', taken_at: '2026-11-02T06:05:00Z' },
      page: { src: `data:image/svg+xml;base64,${btoa(placeholderSvg('Waterproof jackets'))}`, tall: `data:image/svg+xml;base64,${btoa(placeholderTallSvg('Waterproof jackets'))}`, url: 'https://saltwatersupply.example/collections/waterproof-jackets', tint: '#ffffff', taken_at: '2026-11-02T06:05:00Z' },
    };
    const days = Array.from({ length: 21 }, (_, i) => ({ day: new Date(Date.UTC(2026, 9, 13 + i)).toISOString().slice(0, 10), data: readDay(fakeExport({}), fakeExport({ dimension1: 'URL' })) }));
    const audit = await sampleAudit();
    const o = overviewOf({ brand, run: latest.run, rows: latest.rows, prevRows: prev?.rows || null, audit, today: '2026-11-03' });
    const footer = overviewFooter(o, hrefs, { next: '2026-11-10', days });
    return html(withFeedback(brandShell({ base, brand, active: 'overview', sample: true, engines: SAMPLE_ENGINES, href: tabHref, settingsHref: `${P}ai-settings/`, theme: 'site', aside: overviewAside(audit), footer, content: overviewTab({ brand: { ...brand, goal_text: 'Be named in two thirds of ChatGPT answers by spring', goal_metric: 'named', goal_target: 67, goal_by: '2027-03-31', goal_start: 48, goal_start_on: '2026-08-05' }, run: latest.run, rows: latest.rows, prevRows: prev?.rows || null, audit, today: '2026-11-03', hrefs, media, days, work: [{ done_on: '2026-10-28', text: 'Rewrote the delivery page so it answers costs and times for the UK and Europe' }, { done_on: '2026-10-15', text: 'New site went live' }, { done_on: '2026-10-09', text: 'Asked two review sites to add the shop to their sailing clothing lists' }] }) })));
  }
  if (slug === 'ai-ga4') {
    const a = await sampleAudit();
    return html(shellOf('ga4', ga4Tab({ brand: a.brand, audits: [a], audit: a, ready: true, email: 'insights-reader@example-project.iam.gserviceaccount.com', sample: true, href: () => `${P}ai-ga4/` })));
  }
  if (slug === 'ai-reports') {
    const r = await sampleReports();
    return html(shellOf('reports', reportsTab({ brand, sample: true, reports: [r.ga4, r.compare, r.snapshot], runs: trend, href: (id) => `${P}${id === 2 ? 'report-settings' : id === 3 ? 'report-ga4' : 'report-snapshot'}/` })));
  }
  if (slug === 'report-settings') {
    return html(shellOf('reports', reportEditor({ brand, base, sample: true, report: (await sampleReports()).compare, preview: `${P}report-compare/` })));
  }
  if (slug === 'report-compare' || slug === 'report-snapshot' || slug === 'report-ga4') {
    const report = (await sampleReports())[slug.slice(7)];
    const page = reportPage({ base, report, brand, admin: false }).replace(`/report/${report.token}/report.pdf`, `${P}${slug}/report.pdf`);
    return html(withFeedback(page));
  }
  if (slug === 'email-report') return html(withFeedback(reportEmail({ base, report: (await sampleReports()).compare, brand }).html));
  if (slug === 'email-code') return html(withFeedback(insightsCodeEmail({ code: '418 207'.replace(' ', ''), ip: '203.0.113.7', place: 'Falmouth, GB' }).html));
  if (slug === 'email-notice') {
    return html(withFeedback(insightsLoginNotice({ host: url.host, when: fmtDateTime('2026-11-27T09:12:00Z'), ip: '203.0.113.7', place: 'Falmouth, GB', ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_6) Safari/605.1.15' }).html));
  }
  return html(notFound(base), 404);
}

// The sample at a link anyone can open, to show a prospective client what they would get: the
// client's pages for the made-up brand, nothing else (no admin pages, no comment tool), and its PDF.
const DEMO = { '': ['ai-overview', 'overview'], ai: ['ai-ai-all', 'ai-all'], assistant: ['ai-visibility', ''], google: ['ai-google', 'google'], competitors: ['ai-competitors', 'competitors'], visits: ['ai-ga4', 'ga4'], behaviour: ['ai-behaviour', 'behaviour'], answers: ['ai-answer', ''] };
export async function demo(request, env, url, parts, ctx) {
  if (request.method !== 'GET') return null;
  const pdf = parts.length === 1 && parts[0] === 'report.pdf';
  const seg = pdf ? '' : parts[0] || '';
  if (parts.length > 1 || !(seg in DEMO)) return html(notFound(url.origin), 404);
  const [slug, adminKey] = DEMO[seg];
  const engine = SAMPLE_ENGINES.includes(url.searchParams.get('engine')) ? url.searchParams.get('engine') : 'chatgpt';
  const tabs = CLIENT_TABS.filter(([k]) => k !== 'checks');
  const page = demoPage(await samples(request, env, url, [slug], ctx), { brand: SAMPLE_BRAND, tabs, current: pageKey(adminKey, engine), engines: SAMPLE_ENGINES });
  if (!pdf) return page;
  const printed = await printPage(page, { brand: SAMPLE_BRAND, origin: url.origin, image: async () => null });
  const bytes = await cachedPdf(env, ctx, url.origin, printed, async (h) => (await renderPdfs(env, [h]))[0], () => allowed(env, 'DOCS_RL_PDF', request, 'insights'));
  if (!bytes) return html(notFound(url.origin), 429);
  return new Response(bytes, { headers: { 'content-type': 'application/pdf', 'content-disposition': 'inline; filename="Sample_search_and_discovery_report.pdf"', ...headers() } });
}

function withFeedback(page) {
  return page.replace('</body>', `${FEEDBACK}\n</body>`);
}

function index(base) {
  const rows = PAGES.map(([slug, label, note]) => `<tr><td><a href="${P}${slug}/">${esc(label)}</a></td><td class="muted">${esc(note)}</td></tr>`).join('');
  const body = `
  ${masthead('Insights', 'Samples')}
  <h1>${eyebrow('Check the design')}Sample pages</h1>
  <div class="prose" style="max-width:560px">
    <p>Every insights page filled in for a made-up brand, Saltwater Supply Co., with six canned weekly runs. Nothing here touches the database or OpenAI.</p>
    <p>The comment tool is on every sample: press <b>C</b> or the comment button, click anything and type. Each comment is filed for me to pick up. Comments are public on GitHub, which is why only these made-up samples have the tool, never real brands or results.</p>
    <p>Reports and their PDFs join this page in phase 2.</p>
  </div>
  <section class="sec full"><div class="table-wrap"><table class="admin-table"><tbody>${rows}</tbody></table></div></section>
  <p><a class="ghost" href="/admin/">Back to brands</a></p>`;
  return withFeedback(insightsShell({ base, title: 'Insights samples', body }));
}

function notFound(base) {
  return insightsShell({ base, title: 'Not found', body: `${masthead('Insights', 'Samples')}<h1>${eyebrow('Samples')}Not found</h1><p>There is no sample with that name. <a href="${P}">All samples</a></p>` });
}

// The sample's description checks: the commonest marked right, the next marked wrong with the truth.
function sampleDescChecks(rows) {
  const [a, b] = describedOf(rows);
  const m = new Map();
  if (a) m.set(descKey(a.text), { status: 'right', note: '', checked_on: '2026-11-02' });
  if (b) m.set(descKey(b.text), { status: 'wrong', note: 'Made-up example: it is a clothing shop that sells online, not an agency, and has no developers.', checked_on: '2026-11-02' });
  return m;
}
