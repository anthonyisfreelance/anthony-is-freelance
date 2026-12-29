// Insights on insights.anthonyis.uk: how AI engines talk about a brand (phase 1), and later GA4
// audits, before-and-after reports and scheduled dates. How it fits together: worker/insights/README.md.
//
//   /                                    redirects to /admin/
//   /admin/                              login, then the brands list
//   /admin/brands/new/                   add a brand
//   /admin/brands/<slug>/                the brand page: AI visibility tab (?run=, ?group=, ?prompt=)
//   /admin/brands/<slug>/ga4/            GA4 tab: run an audit, saved audits (?audit=) (audit.js)
//   /admin/brands/<slug>/reports/        Reports tab (phase 2)
//   /admin/brands/<slug>/schedule/       Schedule tab
//   /admin/brands/<slug>/settings/       brand settings and the prompt list
//   /admin/brands/<slug>/answers/<id>/   one answer in full
//   /admin/brands/<slug>/screen/         the phone screenshot of its homepage (screen.js)
//   /admin/brands/<slug>/reports/<id>/   a report's settings: approve, send, withdraw (phase 2)
//   /report/<token>/ and report.pdf      a report: the A4 sheet and its PDF (reports.js)
//   /admin/samples/                      a made-up brand with a canned run, for checking the design
//   /admin/gaps/                         content gaps: Anthony's own, never a client's (gaps.js)
//   POST /admin/code, /admin/verify, /admin/logout, /admin/action   (JSON, from this site only)
//
// The cron (worker/index.js `scheduled`) calls `insightsCron` every minute.
//
// Security: the docs rules apply (worker/docs/README.md, Security). Login is a one-time code to
// ADMIN_EMAIL with a notice after every login; cookies are separate from docs and marked for
// insights, so a docs login never opens insights or the other way round.

import { esc, fmtDate, fmtDateTime, masthead, eyebrow, COMPANY } from '../docs/shared.js';
import { seal, unseal, hmac, newCode, newToken, getCookie, cookie, same } from '../docs/auth.js';
import { page as html, headers, allowed, codeAllowed } from '../docs/security.js';
import { resend } from '../docs/mail.js';
import { ensureSchema, db, getBrand, listBrands, getPrompts, now, brandOf, parse, buyersOf, countingOf } from './db.js';
import { parsePromptList, savePromptList } from './prompts.js';
import { ENGINES, engineName, enginesOn } from './engine.js';
import { startRuns, processBatch, runProgress, stopRun, rescoreRun, cron, ukClock, RunError, internalOk, engineBatch } from './runner.js';
import { visibilityContent, progressOf, answerBody, methodNote, summarise } from './dashboard.js';
import { headlineFor, saveHeadline } from './headline.js';
import { loginPage, brandsPage, brandSettings, brandShell, scheduleTab, insightsShell, runsPage, promptListSection } from './pages.js';
import { datePicker } from './dates.js';
import { insightsCodeEmail, insightsLoginNotice } from './emails.js';
import { flagKey } from './score.js';
import { list } from './text.js';
import { samples, demo } from './samples.js';
import { takeScreen, screenInfo, screenImage, homepageOf } from './screen.js';
import { runRows, freezeRun, listReports, getReport, defaultTitle, reportPage, reportsTab, reportEditor, isShared } from './reports.js';
import { reportEmail } from './emails.js';
import { renderPdfs, toBase64 } from '../docs/pdf.js';
import { cachedPdf } from '../docs/security.js';
import { bridge, sendEmail, listDocs, BridgeError } from '../docs/bridge.js';
import { aiAllTab, ownPagesOf, ownPagesSection, citedPageOf, citedPageTab, assistantFacts, siteOf, siteTab, siteFacts, namedFacts, namedOf } from './found.js';
import { runsSection } from './runs.js';
import { tabHero } from './hero.js';
import { pageKey } from './nav.js';
import { periodFrom, runAudit, saveAudit, listAudits, getAudit, latestAudit, trafficOf } from './audit.js';
import { googleReady, serviceEmail, GoogleError } from './google.js';
import { ga4Tab, googleTab, rangeCaps, spanText } from './ga4view.js';
import { competitorsTab, competitorsOf, sitesSection, checkRival, rivalSites, rivalImage } from './competitors.js';
import { overviewTab, overviewOf, overviewFooter, overviewHrefs, editBlock } from './overview.js';
import { fetchCover, coverInfo, coverImage, CoverError } from './cover.js';
import { exportResponse } from './export.js';
import { qaApi, qaNotes, qaPage, qaSet, qaExport, QA_TAG } from './qa.js';
import { clientTabs, adminRest, clientPage, cleanPage, addAs, printPage, SWITCHABLE, IMAGES, hiddenOf } from './client.js';
import { walkthroughs, walkthroughTab, walkthroughAdmin, saveWalkthrough, compareWalks } from './walkthrough.js';
import { ask, askBox, questionsLeft, recentQuestions, MONTHLY } from './chat.js';
import { workLog, addWork, deleteWork, saveGoal } from './work.js';
import { topShots, rivalSweep } from './topshot.js';
import { snapshotTick } from './snapshot.js';
import { picturesTick, picturesOf, picturesPage, pictureImage, queueStage, savePages } from './pictures.js';
import { packPage, projectOf } from './pack.js';
import { sourceMarks, saveSources, sourcesSection, autoSort, sorter, sitesIn } from './sources.js';
import { startFind, stepFind, findsTick, latestFind, ideasOf, applyIdeas, stopFind, discardIdeas, promptsTab, FINDER_CSS, FinderError } from './promptfinder.js';
import { creditBlock } from './credit.js';
import { gapsData, gapsPage, gapsAct, gapsTick, gapsStatus, scoreStep, GAPS_SCRIPT } from './gaps.js';
import { COPY_SCRIPT } from '../docs/shared.js';
import { shopDomain, shopifyReady, shopifyConnected, shopifyConnect, shopifySecrets, syncShopify, shopifyDays, shopifyLast, shopifySweep, shopTotals, ShopifyError } from './shopify.js';
import { descChecks, saveDescCheck, describedOf, describedLine, descKey, describedBlock } from './described.js';
import { goalFor } from './audit.js';
import { behaviourTab, behaviourOf, clarityDays, clarityReady, claritySecret, snapshot, shootPages, pageShots, pageShotImage, ClarityError, floorPage, floorSweep } from './clarity.js';

const CODE_MINUTES = 10;
const ADMIN_DAYS = 14;
const SESSION = 'ins_admin';
const PENDING = 'ins_admin_code';
// Every rate limit is shared with docs' bindings but counted separately (the key carries this).
const RL = 'insights';

const adminEmail = (env) => env.ADMIN_EMAIL || COMPANY.email;
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const fromHere = (request, url) => request.headers.get('origin') === url.origin;

function json(data, status = 200, extra = {}) {
  const h = new Headers({ 'content-type': 'application/json', ...headers() });
  for (const [k, v] of Object.entries(extra)) for (const one of [].concat(v)) h.append(k, one);
  return new Response(JSON.stringify(data), { status, headers: h });
}

function message(base, title, text, status = 404) {
  const body = `${masthead('Insights', '')}<h1>${eyebrow('Anthony is Freelance')}${esc(title)}</h1><p>${esc(text)}</p>`;
  return html(insightsShell({ base, title, body }), status);
}

const tooMany = (request, base) =>
  request.method === 'GET'
    ? message(base, 'Too many requests', 'Please wait a minute and try again.', 429)
    : json({ ok: false, error: 'Too many tries in a short time. Please wait a minute and try again.' }, 429);

// Is this request from a logged-in insights admin? Also used by the comment tool on the samples.
export async function insightsSession(request, env) {
  const s = await unseal(env.DOCS_SECRET, getCookie(request, SESSION));
  return Boolean(s && s.app === 'insights');
}

// QA notes (qa.js) on every page Anthony opens while logged in: the admin, the client view, the
// client's private link and reports, error pages included (not the PDF's HTML). Added on the way out, with the page's
// own nonce, so no page can be missed. Never for anyone else: a client has no session. Samples
// keep their own comment tool.
async function withQa(request, env, res) {
  // The PDF's HTML (?html=1, for checking) is left as it prints.
  if (!res || request.method !== 'GET' || new URL(request.url).pathname.endsWith('.pdf') || !(res.headers.get('content-type') || '').startsWith('text/html')) return res;
  const nonce = (res.headers.get('content-security-policy') || '').match(/'nonce-([^']+)'/)?.[1];
  if (!nonce || !(await insightsSession(request, env))) return res;
  let has = false;
  const tag = QA_TAG.replaceAll('<script', `<script nonce="${nonce}"`);
  return new HTMLRewriter()
    .on('script[data-qa], script[src="/feedback.js"]', { element: () => { has = true; } })
    .on('body', { element: (el) => el.onEndTag((end) => { if (!has) end.before(tag, { html: true }); }) })
    .transform(res);
}

async function readJson(request) {
  if (!(request.headers.get('content-type') || '').includes('application/json')) return null;
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// Returns null for paths that aren't insights pages, so the site's files (fonts, icons) still load.
export async function insights(request, env, ctx) {
  const url = new URL(request.url);
  const base = url.origin;
  const parts = url.pathname.split('/').filter(Boolean);
  try {
    // The bare address opens the admin (the login page until logged in).
    if (!parts.length) return Response.redirect(`${base}/admin/`, 302);
    if (parts[0] === 'admin') return await withQa(request, env, await admin(request, env, url, parts.slice(1), ctx));
    if (parts[0] === 'report') return await withQa(request, env, await reportRoute(request, env, url, parts.slice(1), ctx));
    if (parts[0] === 'c') return await withQa(request, env, await clientLink(request, env, url, parts.slice(1), ctx));
    // One assistant's batch of answers, called by the cron through the worker's own binding (runner.js).
    if (parts[0] === 'internal' && parts[1] === 'batch' && request.method === 'POST') {
      const engine = String(url.searchParams.get('engine') || '').slice(0, 40);
      if (!ENGINES[engine] || !(await internalOk(env, engine, request.headers.get('x-insights-internal')))) return new Response('Not found', { status: 404 });
      await ensureSchema(env);
      return json({ engine, ...(await processBatch(env, { engine, limit: engineBatch(env) })) });
    }
    // One step of a prompt find, called by the cron through the same binding (promptfinder.js).
    if (parts[0] === 'internal' && parts[1] === 'prompts' && request.method === 'POST') {
      const id = Number(url.searchParams.get('find')) || 0;
      if (!id || !(await internalOk(env, `prompts-${id}`, request.headers.get('x-insights-internal')))) return new Response('Not found', { status: 404 });
      await ensureSchema(env);
      return json(await stepFind(env, id, (brandId) => finderCtx(env, brandId)));
    }
    // Step 2 of a content gaps scan, called by the cron through the same binding (gaps.js).
    if (parts[0] === 'internal' && parts[1] === 'gaps' && request.method === 'POST') {
      const id = Number(url.searchParams.get('scan')) || 0;
      if (!id || !(await internalOk(env, `gaps-${id}`, request.headers.get('x-insights-internal')))) return new Response('Not found', { status: 404 });
      await ensureSchema(env);
      return json((await scoreStep(env, id)) || { id, skipped: true });
    }
    // Shopify's install link and approval for a client's store (shopify.js). No login: Shopify signs it.
    if (parts[0] === 'shopify' && request.method === 'GET') {
      const r = await shopifyConnect(env, url, parts.slice(1), request.headers.get('cookie') || '');
      if (r.redirect) return new Response(null, { status: 302, headers: { location: r.redirect, 'set-cookie': r.cookie, 'cache-control': 'no-store' } });
      if (r.brand) ctx.waitUntil(syncShopify(env, r.brand, { today: ukClock().day }).catch((e) => console.error('[insights] first shopify read', r.brand.slug, e.message)));
      const res = message(base, r.page.title, r.page.text, r.page.status);
      if (r.clearCookie) res.headers.append('set-cookie', r.clearCookie);
      return res;
    }
    // The sample, as a client sees it, for anyone with the link (samples.js).
    if (parts[0] === 'demo') return await withQa(request, env, await demo(request, env, url, parts.slice(1), ctx));
    return null;
  } catch (e) {
    if (!(e instanceof RunError)) console.error('[insights]', e);
    const text = 'Something went wrong. Please try again in a minute.';
    if (request.method === 'POST') return json({ ok: false, error: e instanceof RunError ? e.message : text }, e instanceof RunError ? 400 : 500);
    return message(base, 'Something went wrong', text, 500);
  }
}

async function admin(request, env, url, parts, ctx) {
  const base = url.origin;
  const session = await insightsSession(request, env);
  const action = parts[0] || '';

  // QA notes from the comment tool: GET, POST and PATCH, logged in, changes from this site only.
  if (action === 'qa-api') {
    if (!session) return json({ error: 'Log in at /admin/ first.' }, 401);
    if (request.method !== 'GET') {
      if (!fromHere(request, url)) return json({ error: 'Not allowed.' }, 403);
      if (!(await allowed(env, 'DOCS_RL_POST', request, RL))) return json({ error: 'Too many in a short time. Please wait a minute.' }, 429);
    }
    await ensureSchema(env);
    return qaApi(request, env, parts);
  }

  if (request.method === 'GET') {
    if (!(await allowed(env, 'DOCS_RL_READ', request, RL))) return tooMany(request, base);
    if (!url.pathname.endsWith('/') && !url.pathname.endsWith('.pdf')) return Response.redirect(`${base}${url.pathname}/${url.search}`, 301);
    if (!session) {
      // Keep the address, so a bookmarked page opens once the code is entered.
      return html(loginPage({ base, to: adminEmail(env) }));
    }
    if (action === 'samples') return samples(request, env, url, parts.slice(1), ctx);
    await ensureSchema(env);
    if (!action) return html(brandsPage({ base, brands: await listBrands(env), notes: await creditBlock(env) }));
    if (action === 'qa' && parts.length === 1) return html(qaPage({ base, notes: await qaNotes(env), shell: insightsShell }));
    if (action === 'gaps' && parts[1] === 'status' && parts.length === 2) return json(await gapsStatus(env));
    if (action === 'gaps' && parts.length === 1) return html(gapsPage({ base, data: { ...(await gapsData(env)), opened: url.searchParams.has('done') }, shell: (o) => insightsShell({ ...o, script: COPY_SCRIPT + GAPS_SCRIPT }) }));
    if (action === 'runs' && parts.length === 1) {
      const brands = (await Promise.all((await listBrands(env)).map((b) => getBrand(env, b.slug)))).filter(Boolean);
      const blocks = await Promise.all(brands.map((b) => runsOf(env, b)));
      return html(runsPage({ base, notes: (await creditBlock(env, { full: true })) + runsNotes(env), blocks }));
    }
    if (action === 'qa' && parts[1] === 'export' && parts.length === 2) return qaExport(await qaNotes(env), ukClock().day);
    // Download everything: every client, or one (below, under its brand).
    if (action === 'export' && parts.length === 1) {
      const brands = (await Promise.all((await listBrands(env)).map((b) => getBrand(env, b.slug)))).filter(Boolean);
      return download(env, ctx, brands, { all: true });
    }
    if (action === 'brands' && parts[1] === 'new' && parts.length === 2) return html(brandSettings({ base, isNew: true }));
    if (action === 'brands' && parts[1]) {
      const brand = await getBrand(env, parts[1]);
      if (!brand) return message(base, 'Brand not found', 'There is no brand at this address.');
      if (parts[2] === 'export' && parts.length === 3) return download(env, ctx, [brand]);
      // The PDF of the Overview (Download PDF in the top bar). The old "View as client" pages go to
      // the same page here: Anthony's pages are the client's now.
      if (parts[2] === 'client' && parts[3] === 'report.pdf' && parts.length === 4) return clientView(env, url, brand, parts.slice(3), { ctx, request });
      if (parts[2] === 'client') return Response.redirect(`${base}/admin/brands/${brand.slug}/${{ '': 'overview/', ai: 'ai-all/', assistant: '', google: 'google/', competitors: 'competitors/', visits: 'ga4/', behaviour: 'behaviour/', checks: 'walkthrough/' }[parts[3] || ''] ?? ''}${url.search}`, 302);
      return brandPages(env, url, brand, parts.slice(2));
    }
    return message(base, 'Not found', 'There is no page here.');
  }

  // POSTs: JSON from a page on this site only.
  if (request.method !== 'POST') return json({ ok: false, error: 'Not found' }, 404);
  if (!fromHere(request, url)) return json({ ok: false, error: 'Not allowed.' }, 403);
  if (!(await allowed(env, 'DOCS_RL_POST', request, RL))) return tooMany(request, base);
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: 'The request could not be read.' }, 400);
  if (!env.DOCS_SECRET) return json({ ok: false, error: 'DOCS_SECRET is not set yet.' }, 503);

  const ip = request.headers.get('cf-connecting-ip') || '';
  const place = [request.cf?.city, request.cf?.country].filter(Boolean).join(', ');

  if (action === 'code') {
    const code = newCode();
    const sealed = await seal(env.DOCS_SECRET, { app: 'insights', n: newToken(8), h: await hmac(env.DOCS_SECRET, `insights|${code}`), a: 0 }, CODE_MINUTES * 60);
    await resend(env, { to: adminEmail(env), ...insightsCodeEmail({ code, ip, place }) });
    return json({ ok: true, to: adminEmail(env), ...(env.INSIGHTS_DEV === '1' ? { devCode: code } : {}) }, 200, { 'set-cookie': cookie(PENDING, sealed, CODE_MINUTES * 60) });
  }
  if (action === 'verify') {
    const pending = await unseal(env.DOCS_SECRET, getCookie(request, PENDING));
    if (!pending || pending.app !== 'insights') return json({ ok: false, error: 'That code has expired. Please send a new one.' }, 400);
    if (pending.a >= 5) return json({ ok: false, error: 'Too many tries. Please send a new code.' }, 429);
    if (!(await codeAllowed(env, `${RL}|${pending.n}`))) return json({ ok: false, error: 'Too many tries. Please wait a minute, or send a new code.' }, 429);
    if (!same(await hmac(env.DOCS_SECRET, `insights|${clip(body.code, 6)}`), pending.h)) {
      const retry = await seal(env.DOCS_SECRET, { app: 'insights', n: pending.n, h: pending.h, a: (pending.a || 0) + 1 }, Math.max(1, Math.round((pending.exp - Date.now()) / 1000)));
      return json({ ok: false, error: "That code isn't right." }, 400, { 'set-cookie': cookie(PENDING, retry, CODE_MINUTES * 60) });
    }
    const sessionCookie = await seal(env.DOCS_SECRET, { app: 'insights', admin: 1 }, ADMIN_DAYS * 24 * 3600);
    // A notice on every login, so a login that wasn't Anthony is spotted straight away.
    const notice = resend(env, {
      to: adminEmail(env),
      ...insightsLoginNotice({ host: url.host, when: fmtDateTime(new Date().toISOString()), ip, place, ua: clip(request.headers.get('user-agent'), 200) }),
    }).catch((e) => console.error('[insights] login notice', e));
    if (ctx?.waitUntil) ctx.waitUntil(notice);
    return json({ ok: true }, 200, { 'set-cookie': [cookie(SESSION, sessionCookie, ADMIN_DAYS * 24 * 3600), cookie(PENDING, '', 0)] });
  }
  if (action === 'logout') return json({ ok: true }, 200, { 'set-cookie': cookie(SESSION, '', 0) });

  if (!session) return json({ ok: false, error: 'Please log in again.' }, 401);
  if (action !== 'action') return json({ ok: false, error: 'Not found' }, 404);
  await ensureSchema(env);
  return act(env, body, ctx, request, base);
}

/* ---------- Reports at /report/<token>/ ---------- */

// Approved and sent reports open for anyone with the link; drafts and withdrawn links open only for
// Anthony (logged in), so he can check them. A withdrawn link tells the client it was withdrawn.
async function reportRoute(request, env, url, parts, ctx) {
  const base = url.origin;
  const token = parts[0] || '';
  const pdf = parts[1] === 'report.pdf' && parts.length === 2;
  if (request.method !== 'GET' || !/^[A-Za-z0-9_-]{20,40}$/.test(token) || (parts.length > 1 && !pdf)) return message(base, 'Not found', 'This link is not a report.');
  if (!(await allowed(env, 'DOCS_RL_READ', request, RL))) return tooMany(request, base);
  if (!pdf && !url.pathname.endsWith('/')) return Response.redirect(`${base}${url.pathname}/`, 301);
  await ensureSchema(env);
  const report = await getReport(env, 'token', token);
  const admin = await insightsSession(request, env);
  if (!report || (report.status === 'draft' && !admin)) return message(base, 'Not found', 'This link is not a report.');
  if (report.withdrawn_at && !admin) return message(base, 'Report withdrawn', 'This report has been withdrawn. If you need it, please get in touch.', 410);
  const brand = brandOf(await db(env).prepare(`SELECT * FROM brands WHERE id = ?`).bind(report.brand_id).first());
  if (!pdf) return html(reportPage({ base, report, brand, admin }));
  const page = reportPage({ base, report, brand, pdf: true });
  const bytes = await cachedPdf(env, ctx, base, page, async (h) => (await renderPdfs(env, [h]))[0], () => allowed(env, 'DOCS_RL_PDF', request, RL));
  if (!bytes) return tooMany(request, base);
  return new Response(bytes, { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="${reportFile(report, brand)}"`, ...headers() } });
}

export function reportFile(report, brand) {
  const a = report.data.after || report.data;
  const safe = (t) => String(t).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
  if (report.kind === 'ga4') return `${safe(brand.name)}_GA4_and_search_${a.period?.start}_to_${a.period?.end}.pdf`;
  return `${safe(brand.name)}_AI_visibility_${report.kind === 'compare' ? 'before_and_after_' : ''}${String(a.run?.started_at || '').slice(0, 10)}.pdf`;
}

async function freezeReport(env, brand, kind, runId, beforeId) {
  const d = db(env);
  const getRun = (id) => d.prepare(`SELECT * FROM runs WHERE id = ? AND brand_id = ? AND status = 'complete'`).bind(id, brand.id).first();
  let after = await getRun(runId);
  if (!after) return { error: 'Choose a finished run.' };
  // The phone screenshot goes into the report as it is now, so the report keeps it.
  const shot = await d.prepare(`SELECT url, type, image, tint, taken_at FROM shots WHERE brand_id = ?`).bind(brand.id).first();
  const screen = shot?.image ? { src: `data:${shot.type};base64,${Buffer.from(new Uint8Array(shot.image)).toString('base64')}`, url: shot.url, tint: shot.tint, taken_at: shot.taken_at } : null;
  // Visits from AI and Google search, from the latest GA4 audit if there is one.
  const traffic = trafficOf(await latestAudit(env, brand.id));
  if (kind !== 'compare') return { data: { ...freezeRun(after, await runRows(env, after.id), brand), screen, traffic }, after };
  let before = await getRun(beforeId);
  if (!before || before.id === after.id) return { error: 'For before and after, choose two different finished runs.' };
  if (before.started_at > after.started_at) [before, after] = [after, before];
  const [ra, rb] = await Promise.all([runRows(env, after.id), runRows(env, before.id)]);
  return { data: { after: freezeRun(after, ra, brand), before: freezeRun(before, rb, brand), screen, traffic }, after, before };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function reportAction(env, body, base) {
  const d = db(env);
  const f = body.fields && typeof body.fields === 'object' ? body.fields : {};
  if (body.action === 'report-new' || body.action === 'report-quick') {
    const brand = await getBrand(env, clip(body.token, 60));
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    // report-quick: a snapshot of one run, from the button beside it.
    if (body.action === 'report-quick') Object.assign(f, { kind: 'snapshot', run: body.value });
    const kind = f.kind === 'compare' ? 'compare' : 'snapshot';
    const r = await freezeReport(env, brand, kind, Number(f.run) || 0, Number(f.before) || 0);
    if (r.error) return json({ ok: false, error: r.error }, 400);
    const email = clip(f.recipient_email, 200);
    if (email && !EMAIL.test(email)) return json({ ok: false, error: 'That email address doesn\'t look right.' }, 400);
    const at = now();
    const row = await d
      .prepare(`INSERT INTO reports (token, brand_id, kind, title, run_id, before_run_id, data, recipient_name, recipient_email, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?) RETURNING id`)
      .bind(newToken(16), brand.id, kind, defaultTitle(kind, brand, r.after, r.before), r.after.id, r.before?.id || null, JSON.stringify(r.data), clip(f.recipient_name, 120), email, at, at)
      .first();
    return json({ ok: true, message: 'Report made.', go: `/admin/brands/${brand.slug}/reports/${row.id}/` });
  }
  if (body.action === 'report-ga4') {
    const brand = await getBrand(env, clip(body.token, 60));
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    const audit = await getAudit(env, brand.id, Number(body.value) || 0);
    if (!audit) return json({ ok: false, error: 'Audit not found.' }, 404);
    const at = now();
    const row = await d
      .prepare(`INSERT INTO reports (token, brand_id, kind, title, run_id, audit_id, data, status, created_at, updated_at) VALUES (?, ?, 'ga4', ?, 0, ?, ?, 'draft', ?, ?) RETURNING id`)
      .bind(newToken(16), brand.id, defaultTitle('ga4', brand, audit.data), audit.id, JSON.stringify(audit.data), at, at)
      .first();
    return json({ ok: true, message: 'Report made.', go: `/admin/brands/${brand.slug}/reports/${row.id}/` });
  }
  const report = await getReport(env, 'id', Number(body.token) || 0);
  if (!report) return json({ ok: false, error: 'Report not found.' }, 404);
  const brand = brandOf(await d.prepare(`SELECT * FROM brands WHERE id = ?`).bind(report.brand_id).first());
  const set = (sql, ...args) => d.prepare(`UPDATE reports SET ${sql}, updated_at = ? WHERE id = ?`).bind(...args, now(), report.id).run();
  switch (body.action) {
    case 'report-save': {
      const email = clip(f.recipient_email, 200);
      if (email && !EMAIL.test(email)) return json({ ok: false, error: 'That email address doesn\'t look right.' }, 400);
      await set('title = ?, recipient_name = ?, recipient_email = ?, recommendations = ?', clip(f.title, 160) || report.title, clip(f.recipient_name, 120), email, String(f.recommendations ?? '').slice(0, 6000).trim());
      return json({ ok: true, message: isShared(report) ? 'Saved. The shared report shows the change straight away.' : 'Saved.' });
    }
    case 'report-refresh': {
      if (report.status !== 'draft') return json({ ok: false, error: 'Only a draft can take fresh numbers.' }, 400);
      if (report.kind === 'ga4') return json({ ok: false, error: 'A GA4 report keeps its audit. Run a new audit for fresh numbers.' }, 400);
      const r = await freezeReport(env, brand, report.kind, report.run_id, report.before_run_id);
      if (r.error) return json({ ok: false, error: r.error }, 400);
      await set('data = ?', JSON.stringify(r.data));
      return json({ ok: true, message: 'Numbers refreshed.' });
    }
    case 'report-approve':
      if (report.status !== 'draft') return json({ ok: false, error: 'This report is already approved.' }, 400);
      await set(`status = 'approved', approved_at = ?`, now());
      return json({ ok: true, message: 'Approved. The link now opens for anyone who has it.' });
    case 'report-unapprove':
      if (report.status !== 'approved') return json({ ok: false, error: 'Only an approved, unsent report can go back to draft.' }, 400);
      await set(`status = 'draft', approved_at = NULL`);
      return json({ ok: true, message: 'Back to draft.' });
    // Sharing: on opens the link for anyone with it; off turns it off at once (a shared link that is
    // turned off tells whoever has it that the report was withdrawn).
    case 'report-share':
      await set(`status = CASE WHEN status = 'draft' THEN 'approved' ELSE status END, approved_at = coalesce(approved_at, ?), withdrawn_at = NULL`, now());
      return json({ ok: true, message: 'Shared. Anyone with the link can open it.' });
    case 'report-unshare':
      await set('withdrawn_at = ?', now());
      return json({ ok: true, message: 'Sharing off. The link no longer opens.' });
    case 'report-withdraw':
      await set('withdrawn_at = ?', now());
      return json({ ok: true, message: 'Withdrawn. The link is off.' });
    case 'report-restore':
      await set('withdrawn_at = NULL');
      return json({ ok: true, message: 'Restored. The link works again.' });
    case 'report-send': {
      if (env.INSIGHTS_REPORT_EMAIL !== 'approved') return json({ ok: false, error: 'Sending is off until you approve the client email wording (Samples).' }, 400);
      if (report.withdrawn_at) return json({ ok: false, error: 'Turn sharing on before sending.' }, 400);
      if (report.status === 'draft') return json({ ok: false, error: 'Share the link before sending it.' }, 400);
      if (!report.recipient_email) return json({ ok: false, error: 'Add an email address first.' }, 400);
      try {
        const [bytes] = await renderPdfs(env, [reportPage({ base, report, brand, pdf: true })]);
        const file = await bridge(env, 'savePdf', { kind: 'report', name: reportFile(report, brand), base64: toBase64(bytes), brand: brand.name });
        await sendEmail(env, { to: [report.recipient_email], ...reportEmail({ base, report, brand }), attachments: [{ fileId: file.id }] });
        await set(`status = 'sent', sent_at = ?, drive_file_id = ?`, now(), file.id);
      } catch (e) {
        if (e instanceof BridgeError) return json({ ok: false, error: e.message }, 502);
        throw e;
      }
      return json({ ok: true, message: `Sent to ${report.recipient_email} from your Gmail, and the PDF is saved to Drive.` });
    }
  }
  return json({ ok: false, error: 'Not found' }, 404);
}

/* ---------- Brand pages ---------- */

// Anthony's pages are the client's pages: made here, then cleaned on the way out (client.js
// cleanPage), with the dates top right. Runs and everything he edits live on the Runs and Edit
// pages under Admin. ?as=YYYY-MM-DD shows every page as it was on that date.
// view.client: the page is going out at the client's private link (client.js).
async function brandPages(env, url, brand, rest, view = {}) {
  const base = url.origin;
  const tab = rest[0] || '';
  const as = asOf(url);
  // The menu lists one page per AI assistant with a finished run.
  let found;
  const engines = () => (found ||= aiEngines(env, brand, { client: true }));
  let daysOf;
  const days = () => (daysOf ||= issueDays(env, brand));
  const dateHref = (day) => {
    const q = new URLSearchParams(url.search);
    for (const k of ['as', 'run', 'audit', 'w', 'prompt', 'group', 'named']) q.delete(k);
    if (day) q.set('as', day);
    const s = q.toString();
    return `${url.pathname}${s ? `?${s}` : ''}`;
  };
  const shell = async (o) => brandShell({ engines: await engines(), ...o });
  // A page the client sees: the dates it covers top right, admin parts out.
  // Every page shows the same date: the issue it belongs to (the finished ChatGPT run it's read
  // as of). What each page's own numbers cover (the audit's weeks, Clarity's days) is in its text.
  const page = async (o) => {
    const list = await days();
    const issue = (as ? list.find((d) => d.day <= as) : list[0]) || null;
    // Anthony's own pages carry the ask box too (a preview: his questions aren't counted); the
    // client's pages get theirs from clientPage.
    const content = view.client ? o.content : `${o.content}${askBox(`preview:${brand.slug}`, null)}`;
    return cleanPage(html(await shell({ ...o, content, aside: datePicker({ label: issue?.label || 'No issue yet', days: list, as: issue && as ? issue.day : as, href: dateHref }) })), { slug: brand.slug, as });
  };
  if (tab === 'settings' && rest.length === 1) {
    const [prompts, left, list] = await Promise.all([getPrompts(env, brand.id), questionsLeft(env, brand.id), recentQuestions(env, brand.id)]);
    return html(brandSettings({ base, brand, prompts, questions: { left, monthly: MONTHLY, list }, work: await workLog(env, brand.id), today: ukClock().day }));
  }
  if (tab === 'prompts' && rest.length === 1) {
    const [prompts, find, ideas, audit, ai] = await Promise.all([getPrompts(env, brand.id), latestFind(env, brand.id), ideasOf(env, brand.id), latestAudit(env, brand.id), searchesRan(env, brand.id)]);
    const content = `<style>${FINDER_CSS}</style>${tabHero({ eyebrow: 'Prompts', title: 'What to ask the assistants', copy: esc(`The questions asked for ${brand.name} every week. Find them from what people really ask, then edit the list.`) })}
      ${promptsTab({ brand, find, ideas, prompts })}
      ${promptListSection({ brand, prompts, real: { google: audit?.data?.search?.asked?.list || [], ai } })}`;
    return html(await shell({ base, brand, active: tab, content }));
  }
  if (tab === 'answers' && rest[1] && rest.length === 2) {
    const a = await db(env)
      .prepare(`SELECT a.*, s.status AS s_status, s.version AS s_version, s.error AS s_error, s.brand_named, s.brand_position, s.domain_cited, s.recommended, s.above, s.flags, r.started_at AS run_started
        FROM answers a LEFT JOIN scores s ON s.answer_id = a.id LEFT JOIN runs r ON r.id = a.run_id WHERE a.id = ? AND a.brand_id = ?`)
      .bind(Number(rest[1]) || 0, brand.id)
      .first();
    if (!a) return message(base, 'Answer not found', 'There is no answer at this address.');
    const back = `/admin/brands/${brand.slug}/?run=${a.run_id}&prompt=${a.prompt_id}#answers`;
    return page({ base, brand, active: '', content: answerBody(a, brand, { back }) });
  }
  // Before, launch and now pictures, and the case study pack (pictures.js, pack.js): for Anthony only.
  if (tab === 'pictures' && !view.client) {
    if (rest.length === 1) return html(picturesPage({ base, brand, rows: await picturesOf(env, brand.id), shell: insightsShell }));
    // A picture's address ends in a slash like every page here (a GET without one is redirected to it).
    const m = rest.length === 3 && /^([a-z0-9]+)-(phone|desktop)$/.exec(rest[2]);
    const img = m ? await pictureImage(env, brand.id, rest[1], m[1], m[2]) : null;
    if (!img) return message(base, 'Not found', 'There is no picture at this address.');
    return new Response(img.bytes, { headers: { 'content-type': img.type, 'cache-control': 'private, max-age=300', ...headers(), 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
  }
  if (tab === 'pack' && rest.length === 1 && !view.client) {
    const shell = (o) => insightsShell({ ...o, script: COPY_SCRIPT });
    const pictures = await picturesOf(env, brand.id);
    if (!brand.docs_key) return html(packPage({ base, brand, project: projectOf([], ''), pictures, shell }));
    let docs;
    try {
      docs = await listDocs(env);
    } catch (e) {
      return html(packPage({ base, brand, project: projectOf([], ''), pictures, error: 'Docs could not be read just now. Try again in a minute.', shell }));
    }
    return html(packPage({ base, brand, project: projectOf(docs, brand.docs_key), pictures, shell }));
  }
  if (tab === 'screen' && rest.length === 1) {
    const img = await screenImage(env, brand.id, { tall: url.searchParams.get('tall') === '1' });
    if (!img) return message(base, 'Not found', 'There is no screenshot yet.');
    return new Response(img.bytes, { headers: { 'content-type': img.type, ...headers() } });
  }
  if (tab === 'reports' && rest.length === 1) {
    const [runs, reports] = await Promise.all([trendOf(env, brand.id, 'chatgpt'), listReports(env, brand.id)]);
    return html(await shell({ base, brand, active: tab, content: reportsTab({ brand, reports, runs }) }));
  }
  if (tab === 'reports' && rest.length === 2) {
    const report = await getReport(env, 'id', Number(rest[1]) || 0);
    if (!report || report.brand_id !== brand.id) return message(base, 'Not found', 'There is no report here.');
    return html(await shell({ base, brand, active: 'reports', content: reportEditor({ brand, report, base, emailOn: env.INSIGHTS_REPORT_EMAIL === 'approved' }) }));
  }
  if (tab === 'runs' && rest.length === 1) {
    return html(await shell({ base, brand, active: tab, content: runsNotes(env) + (await runsOf(env, brand, { detail: true })) }));
  }
  if (tab === 'edit' && rest.length === 1) {
    return html(await shell({ base, brand, active: tab, content: await editOf(env, url, brand) }));
  }
  if (tab === 'ga4' && rest.length === 1) {
    const audit = await latestAudit(env, brand.id, until(as));
    // Shopify's orders for the audit's period, or the 28 days to the date shown.
    let shop = null;
    if (brand.shopify_domain) {
      const end = audit?.data?.period?.end || as || ukClock().day;
      const start = audit?.data?.period?.start || new Date(Date.parse(`${end}T00:00:00Z`) - 27 * 864e5).toISOString().slice(0, 10);
      const days = await shopifyDays(env, brand.id, start, end);
      if (days.length) shop = { start, end, t: shopTotals(days) };
    }
    return page({ base, brand, active: tab, content: ga4Tab({ brand, audits: [], audit, ready: googleReady(env), email: serviceEmail(env), shop }) });
  }
  if (tab === 'behaviour' && rest.length === 1) {
    const today = as || ukClock().day;
    const [list, shots] = await Promise.all([clarityDays(env, brand.id, today), pageShots(env, brand.id)]);
    return page({ base, brand, active: tab, content: behaviourTab({ brand, ready: clarityReady(env, brand), days: list, shots, today, secret: claritySecret(brand.slug) }) });
  }
  if (tab === 'page-shot' && rest.length === 1) {
    const img = await pageShotImage(env, brand.id, String(url.searchParams.get('u') || '').slice(0, 500), { tall: url.searchParams.get('tall') === '1' });
    if (!img) return message(base, 'Not found', 'There is no screenshot yet.');
    return new Response(img.bytes, { headers: { 'content-type': img.type, ...headers() } });
  }
  if (tab === 'competitors' && rest.length === 1) {
    const trend = await trendOf(env, brand.id, 'chatgpt', as);
    const done = trend.filter((r) => r.status === 'complete' && r.n);
    const [run = null, prev = null] = done;
    const [rows, prevRows, sites, shot] = run ? await Promise.all([competitorRows(env, run.id), prev ? competitorRows(env, prev.id) : null, rivalSites(env, brand.id), screenInfo(env, brand.id)]) : [[], null, new Map(), null];
    const screen = shot ? { src: `/admin/brands/${brand.slug}/screen/?t=${encodeURIComponent(shot.taken_at)}`, tall: shot.has_tall ? `/admin/brands/${brand.slug}/screen/?tall=1&t=${encodeURIComponent(shot.taken_at)}` : null, url: shot.url, taken_at: shot.taken_at } : null;
    return page({ base, brand, active: tab, content: competitorsTab({ brand, run, rows, prevRows, sites, screen, marks: await sourceMarks(env, brand.id), runLink: run ? `/admin/brands/${brand.slug}/` : null }) });
  }
  if (tab === 'overview' && rest.length === 1) {
    const { run, rows, prevRows, audit, cover, shot, days: clarity, today, marks } = await overviewData(env, brand, as);
    const media = {
      cover: cover ? `/admin/brands/${brand.slug}/cover/?t=${encodeURIComponent(cover.fetched_at)}` : null,
      phone: shot ? { src: `/admin/brands/${brand.slug}/screen/?t=${encodeURIComponent(shot.taken_at)}`, tall: shot.has_tall ? `/admin/brands/${brand.slug}/screen/?tall=1&t=${encodeURIComponent(shot.taken_at)}` : null, url: shot.url, tint: shot.tint, taken_at: shot.taken_at } : null,
    };
    // The shop floor shows the most visited page after the homepage (the homepage is at the top),
    // from GA4's landing pages where there's an audit.
    const fp = floorPage(behaviourOf(clarity), audit, brand);
    const fshot = fp ? (await pageShots(env, brand.id)).get(fp.url) : null;
    if (fshot) {
      const src = `/admin/brands/${brand.slug}/page-shot/?u=${encodeURIComponent(fp.url)}&t=${encodeURIComponent(fshot.taken_at)}`;
      media.page = { src, tall: fshot.has_tall ? `${src}&tall=1` : null, url: fp.url, tint: fshot.tint, taken_at: fshot.taken_at, from: fp.from || 'clarity' };
    }
    const o = overviewOf({ brand, run, rows, prevRows, audit, today, marks });
    media.headline = await headlineFor(env, o);
    const walks = (await walkthroughs(env, brand.id)).filter((w) => !as || w.done_on <= as);
    const checks = walks[0] ? { ...compareWalks(walks[0], walks[1] || null), done_on: walks[0].done_on } : null;
    const footer = overviewFooter(o, overviewHrefs(brand), { next: brand.active && !as ? await nextRunDay(env, brand) : null, days: clarity });
    // Your pages the assistants cite, from each one's latest finished run.
    const own = (await Promise.all((await engines()).map(async (engine) => {
      const r = (await trendOf(env, brand.id, engine, as)).find((x) => x.status === 'complete' && x.n);
      return r ? { engine, rows: await competitorRows(env, r.id) } : null;
    }))).filter(Boolean);
    const ownPages = ownPagesSection(ownPagesOf({ brand, items: own, audit }), { compact: true, link: `/admin/brands/${brand.slug}/ai-all/#own-pages` });
    return page({ base, brand, active: tab, theme: 'site', footer, content: overviewTab({ brand, run, rows, prevRows, audit, today, media, days: clarity, checks, marks, work: await workLog(env, brand.id), ownPages }) });
  }
  if (tab === 'cover' && rest.length === 1) {
    const img = await coverImage(env, brand.id);
    if (!img) return message(base, 'Not found', 'There is no cover image yet.');
    return new Response(img.bytes, { headers: { 'content-type': img.type, ...headers() } });
  }
  if (tab === 'rival' && rest.length === 2) {
    const img = await rivalImage(env, brand.id, decodeURIComponent(rest[1]).slice(0, 120), { tall: url.searchParams.get('tall') === '1' });
    if (!img) return message(base, 'Not found', 'There is no screenshot yet.');
    return new Response(img.bytes, { headers: { 'content-type': img.type, ...headers() } });
  }
  if (tab === 'walkthrough' && rest.length === 1) {
    const [list, audit] = await Promise.all([walkthroughs(env, brand.id), latestAudit(env, brand.id)]);
    const shown = list.filter((w) => !as || w.done_on <= as);
    return page({ base, brand, active: tab, content: walkthroughTab({ brand, list: shown, shop: goalFor(brand, audit).shop, today: ukClock().day }) });
  }
  if (tab === 'schedule') return html(await shell({ base, brand, active: tab, content: scheduleTab(brand, { nextRun: await nextRunDay(env, brand) }) }));
  if (tab === 'ai-all' && rest.length === 1) {
    // Found in AI: the last two finished runs of each assistant, side by side.
    const items = await assistantItems(env, brand, as);
    // One of the client's pages: every answer that links to it.
    const cited = url.searchParams.get('cited');
    if (cited) return page({ base, brand, active: tab, content: citedPageTab({ brand, cp: citedPageOf({ brand, items, path: cited.slice(0, 300) }), back: `/admin/brands/${brand.slug}/ai-all/#own-pages` }) });
    // Any site: whether the assistants link to it, and which of its pages.
    const site = url.searchParams.get('site');
    if (site) return page({ base, brand, active: tab, content: siteTab({ brand, sp: siteOf({ brand, items, site: site.slice(0, 200) }), asked: site, back: `/admin/brands/${brand.slug}/ai-all/` }) });
    const href = (e) => `/admin/brands/${brand.slug}/${e === 'chatgpt' ? '' : `?engine=${e}`}`;
    return page({ base, brand, active: tab, content: aiAllTab({ brand, items, href, audit: await latestAudit(env, brand.id, until(as)) }) });
  }
  if (tab === 'google' && rest.length === 1) {
    const audit = await latestAudit(env, brand.id, until(as));
    return page({ base, brand, active: tab, content: googleTab({ brand, audit }) });
  }
  if (tab) return message(base, 'Not found', 'There is no page here.');
  const v = await visibilityTab(env, url, brand, view, await engines(), as);
  return page({ base, brand, active: '', engine: v.engine, content: v.content });
}

// The Runs page: a client's assistants, audit and Clarity, with what's going now. detail adds the
// method notes and the GA4 data check (the client's own Runs page).
async function runsOf(env, brand, { detail = false } = {}) {
  const on = enginesOn(env);
  const { results } = await db(env).prepare(`SELECT DISTINCT engine FROM runs WHERE brand_id = ?`).bind(brand.id).all();
  const list = Object.keys(ENGINES).filter((k) => on.includes(k) || results.some((r) => r.engine === k));
  const items = await Promise.all(list.map(async (engine) => {
    const trend = await trendOf(env, brand.id, engine);
    const done = trend.find((r) => r.status === 'complete' && r.n) || null;
    let method = '';
    if (detail && done) {
      const { results: rows } = await db(env)
        .prepare(`SELECT a.id, a.prompt_id, a.prompt_text, a.grp, (SELECT pr.intent FROM prompts pr WHERE pr.id = a.prompt_id) AS intent, a.attempt, a.status, a.error, a.model, a.citations, a.searches, a.queries, a.input_tokens, a.output_tokens,
          s.status AS s_status, s.brand_named, s.brand_position, s.domain_cited, s.recommended, s.above, s.flags
          FROM answers a LEFT JOIN scores s ON s.answer_id = a.id WHERE a.run_id = ? ORDER BY a.id`)
        .bind(done.id)
        .all();
      method = methodNote(done, summarise(rows, engine === 'google_aio' ? { ...brand, groups: { S: 'Your top Google searches' } } : brand), rows.find((r) => r.model)?.model);
    }
    return { engine, last: trend[0] || null, done, method };
  }));
  // What went wrong in each assistant's newest run, in one query: answers that failed and scores
  // made by rule only, with the reason given most.
  const ids = items.map((i) => i.last?.id).filter(Boolean);
  if (ids.length) {
    const q = ids.map(() => '?').join(',');
    const { results: wrong } = await db(env)
      .prepare(`SELECT run_id, 'failed' AS what, error, count(*) AS n FROM answers WHERE status = 'failed' AND run_id IN (${q}) GROUP BY run_id, error
        UNION ALL SELECT run_id, 'partial' AS what, error, count(*) AS n FROM scores WHERE status = 'partial' AND run_id IN (${q}) GROUP BY run_id, error`)
      .bind(...ids, ...ids)
      .all();
    for (const i of items) {
      const mine = (wrong || []).filter((w) => w.run_id === i.last?.id);
      const sum = (what) => {
        const list = mine.filter((w) => w.what === what).sort((a, b) => b.n - a.n);
        return { n: list.reduce((t, w) => t + w.n, 0), why: list[0]?.error || '' };
      };
      i.trouble = { failed: sum('failed'), partial: sum('partial') };
    }
  }
  const [audit, strip, prompts, last] = await Promise.all([
    latestAudit(env, brand.id),
    runsGoing(env, brand),
    db(env).prepare(`SELECT count(*) AS n FROM prompts WHERE brand_id = ? AND active = 1`).bind(brand.id).first(),
    db(env).prepare(`SELECT max(day) AS last, count(*) AS days FROM clarity_days WHERE brand_id = ?`).bind(brand.id).first(),
  ]);
  const shop = brand.shopify_domain ? { ready: shopifyReady(env, brand), connected: await shopifyConnected(env, brand), last: (await shopifyLast(env, brand.id))?.saved || null, secrets: shopifySecrets(brand.slug) } : null;
  return runsSection({
    brand, items, audit, detail, promptCount: prompts.n, going: strip,
    ga4: { ready: googleReady(env), email: serviceEmail(env) },
    clarity: { ready: clarityReady(env, brand), last: last?.last || null, days: last?.days || 0, secret: brand.clarity_project ? claritySecret(brand.slug) : '' },
    shop,
  });
}

// The rest of an issue, beside the AI runs: a GA4 audit of the last 90 days against the 90 before,
// and today's Clarity snapshot, for the clients that have them. Returns what was done, in words.
async function issueExtras(env, brand) {
  const said = [];
  if (brand.ga4_property && googleReady(env)) {
    try {
      const p = periodFrom({ period: '90', compare: 'previous' }, brand, ukClock().day);
      if (!p.error) {
        await saveAudit(env, brand, await runAudit(env, brand, p));
        said.push('GA4 audit done.');
      }
    } catch (e) {
      console.error('[insights] issue audit', brand.slug, e.message);
      said.push(`The GA4 audit didn't run: ${e instanceof GoogleError ? e.message : 'try it on its own from the Runs page'}.`);
    }
  }
  if (shopifyReady(env, brand)) {
    try {
      await syncShopify(env, brand, { today: ukClock().day });
      said.push('Shopify orders read.');
    } catch (e) {
      console.error('[insights] issue shopify', brand.slug, e.message);
      said.push(`Shopify wasn't read: ${e instanceof ShopifyError ? e.message : 'try it on its own from the Runs page'}.`);
    }
  }
  if (clarityReady(env, brand)) {
    try {
      const r = await snapshot(env, brand, ukClock().day);
      said.push(r.skipped ? "Today's Clarity snapshot was already saved." : 'Clarity snapshot saved.');
    } catch (e) {
      console.error('[insights] issue clarity', brand.slug, e.message);
    }
  }
  return said.join(' ');
}

// What's off on this worker, said once at the top of the Runs pages.
function runsNotes(env) {
  const on = enginesOn(env);
  const lines = [];
  if (!on.includes('gemini')) lines.push("Gemini is off: this worker can't see GEMINI_API_KEY. Make a key in Google AI Studio on a Google Cloud project with billing on (search grounding isn't on the free tier), then add it in Cloudflare as a Secret named GEMINI_API_KEY on the anthony-is-freelance worker (Settings, Variables and Secrets).");
  if (!on.includes('claude')) lines.push('Claude is off: this worker can\'t see ANTHROPIC_API_KEY. Make a key in the Claude Console (platform.claude.com, API keys) and buy some credit there, then add it in Cloudflare as a Secret named ANTHROPIC_API_KEY on the anthony-is-freelance worker (Settings, Variables and Secrets).');
  if (!on.includes('perplexity')) lines.push('Perplexity is off: this worker can\'t see PERPLEXITY_API_KEY. Make a key in Perplexity\'s API settings and add some credit there, then add it in Cloudflare as a Secret named PERPLEXITY_API_KEY on the anthony-is-freelance worker (Settings, Variables and Secrets).');
  if (!on.includes('google_ai_mode')) lines.push(`Google AI Mode and AI Overviews are off: this worker can't see ${['DATAFORSEO_LOGIN', 'DATAFORSEO_PASSWORD'].filter((k) => !env[k]).join(' or ')}. Add ${env.DATAFORSEO_LOGIN || env.DATAFORSEO_PASSWORD ? 'it' : 'both'} in Cloudflare as a Secret on the anthony-is-freelance worker (Settings, Variables and Secrets), not as a build variable.`);
  return lines.length ? `<div class="runs-notes">${lines.map((l) => `<p class="aio-note">${esc(l)}</p>`).join('')}</div>` : '';
}

// The Edit page: what Anthony checks and writes by hand, in one place. The headline for this
// issue, the pictures, how each assistant describes the client, the competitors' websites and
// the site checks.
async function editOf(env, url, brand) {
  const slug = esc(brand.slug);
  const { run, rows, prevRows, audit, today, marks } = await overviewData(env, brand);
  const hl = run || audit ? await headlineFor(env, overviewOf({ brand, run, rows, prevRows, audit, today, marks })) : null;
  const [shot, cover, checks, sites, walks, engines] = await Promise.all([homepageOf(brand) ? screenInfo(env, brand.id) : null, coverInfo(env, brand.id), descChecks(env, brand.id), rivalSites(env, brand.id), walkthroughs(env, brand.id), aiEngines(env, brand, { client: true })]);
  // Each assistant's latest finished run: for how it describes the client, and where it reads.
  const latest = await Promise.all(engines.map(async (engine) => {
    const done = (await trendOf(env, brand.id, engine)).find((r) => r.status === 'complete' && r.n);
    return { engine, rows: done ? await competitorRows(env, done.id) : [] };
  }));
  const described = latest.map((x) => (x.rows.length ? describedBlock({ rows: x.rows, brand, checks, who: engineName(x.engine) }) : '')).join('');
  const c = run ? competitorsOf(rows, brand, prevRows) : null;
  const pick = Number(url.searchParams.get('w')) || null;
  const sec = (id, title, note, body) => `<section class="sec full edit-sec" id="${id}"><h2>${title}</h2>${note ? `<p class="sec-note">${note}</p>` : ''}${body}</section>`;
  const headline = hl ? editBlock(brand, hl, { open: true }) : '<p class="empty">The headline is written once there is a finished run or an audit.</p>';
  const pictures = `<div class="table-wrap"><table class="runs-table"><tbody>
    <tr><th scope="row">Homepage screenshot</th><td class="when">${shot ? `${esc(fmtDateTime(shot.taken_at))}<span>The whole page, for the Overview and the AI pages</span>` : homepageOf(brand) ? '<span>Not taken yet</span>' : '<span>Add a domain in Settings first</span>'}</td>
      <td class="run-act">${homepageOf(brand) ? `<button type="button" class="ghost small" data-action="screen-take" data-token="${slug}" data-label="Take a new one" data-wait="Taking a screenshot of the homepage…">Take a new one</button>` : ''}</td></tr>
    <tr><th scope="row">Cover image</th><td class="when">${cover ? `${esc(fmtDateTime(cover.fetched_at))}<span>The Overview's opening picture</span>` : '<span>Not saved yet</span>'}</td>
      <td class="run-act">${homepageOf(brand) || brand.cover_url ? `<button type="button" class="ghost small" data-action="cover-fetch" data-token="${slug}" data-label="Use the image the site shares" data-wait="Fetching the image…">Use the image the site shares</button>` : ''}</td></tr>
    <tr><th scope="row">Shop floor page</th><td class="when"><span>The Overview's Behaviour section: the most visited page after the homepage, top to bottom</span></td>
      <td class="run-act"><button type="button" class="ghost small" data-action="floor-take" data-token="${slug}" data-label="Take a new one" data-wait="Taking the screenshot…">Take a new one</button></td></tr>
    ${clarityReady(env, brand) ? `<tr><th scope="row">Pages people get stuck on</th><td class="when"><span>Phone screenshots of the three pages Clarity flags most</span></td>
      <td class="run-act"><button type="button" class="ghost small" data-action="clarity-shots" data-token="${slug}" data-label="Take phone screenshots" data-wait="Taking the screenshots…">Take phone screenshots</button></td></tr>` : ''}
  </tbody></table></div>`;
  return `${tabHero({ eyebrow: 'Edit', title: 'What you check by hand', copy: esc(`Everything here shows on ${brand.name}'s pages once saved. Runs, audits and snapshots are on the Runs page.`) })}
  ${sec('headline', "This issue's headline", '', headline)}
  ${sec('pictures', 'Pictures', '', pictures)}
  ${described || sec('described', 'How the AI describes you', '', '<p class="empty">Descriptions show once a run has finished.</p>')}
  ${sourcesSection({ rows: latest.flatMap((x) => x.rows), brand, marks, slug: brand.slug })}
  ${c ? sitesSection(c, sites, brand.slug, false) : sec('sites', 'Their sites', '', '<p class="empty">Competitors show once a ChatGPT run has finished.</p>')}
  ${sec('site-checks', 'Site checks', '', walkthroughAdmin({ brand, list: walks, shop: goalFor(brand, audit).shop, pick, today: ukClock().day }))}`;
}

// View as client (client.js): the admin page for the same thing, made read-only on the way out.
// The client's private link, /c/<token>/: the client view with no login. A wrong or switched-off
// token says so and nothing more. Images come through /c/<token>/img/.
async function clientLink(request, env, url, parts, ctx) {
  const base = url.origin;
  const token = parts[0] || '';
  const isAsk = request.method === 'POST' && parts[1] === 'ask' && parts.length === 2;
  if ((request.method !== 'GET' && !isAsk) || !/^[A-Za-z0-9_-]{24,48}$/.test(token)) return message(base, 'Not found', 'This link isn\'t working. Please ask Anthony for a new one.');
  if (isAsk) {
    // A question from the client: from this page only, limited like any post.
    if (!fromHere(request, url)) return json({ ok: false, error: 'Not allowed.' }, 403);
    if (!(await allowed(env, 'DOCS_RL_POST', request, RL))) return json({ ok: false, error: 'Too many questions in a short time. Please wait a minute.' }, 429);
    await ensureSchema(env);
    const brand = brandOf(await db(env).prepare(`SELECT * FROM brands WHERE client_token = ? AND client_token != ''`).bind(token).first());
    if (!brand) return json({ ok: false, error: 'This link isn\'t working.' }, 404);
    const body = await readJson(request);
    const r = await ask(env, { brand, ...(await reportOf(env, brand)), question: body?.question, history: body?.history, source: 'client' });
    // Links go to the client's own pages at this link, and only to Found in AI when it shows.
    const links = hiddenOf(brand).includes('ai') ? [] : (r.links || []).map((l) => ({ ...l, href: l.href.replace(`/admin/brands/${brand.slug}/ai-all/`, `/c/${token}/ai/`) }));
    return json(r.error ? { ok: false, error: r.error } : { ok: true, answer: r.answer, answerable: r.answerable, left: r.left, follow_ups: r.follow_ups, links }, r.error ? 400 : 200);
  }
  if (!(await allowed(env, 'DOCS_RL_READ', request, RL))) return tooMany(request, base);
  if (!url.pathname.endsWith('/') && !url.pathname.endsWith('.pdf')) return Response.redirect(`${base}${url.pathname}/${url.search}`, 301);
  await ensureSchema(env);
  const brand = brandOf(await db(env).prepare(`SELECT * FROM brands WHERE client_token = ? AND client_token != ''`).bind(token).first());
  if (!brand) return message(base, 'Not found', 'This link isn\'t working. Please ask Anthony for a new one.');
  const rest = parts.slice(1);
  if (rest[0] === 'img') {
    if (!IMAGES.includes(rest[1])) return message(base, 'Not found', 'There is no image here.');
    return brandPages(env, url, brand, rest.slice(1));
  }
  return clientView(env, url, brand, rest, { token, ctx, request });
}

async function clientView(env, url, brand, rest, { token = null, ctx = null, request = null } = {}) {
  const d = db(env);
  const [run, audit, clarity, walk] = await Promise.all([
    d.prepare(`SELECT 1 AS y FROM runs WHERE brand_id = ? AND status = 'complete' LIMIT 1`).bind(brand.id).first(),
    d.prepare(`SELECT json_extract(data, '$.goal.shop') AS shop FROM audits WHERE brand_id = ? ORDER BY created_at DESC LIMIT 1`).bind(brand.id).first(),
    d.prepare(`SELECT 1 AS y FROM clarity_days WHERE brand_id = ? LIMIT 1`).bind(brand.id).first(),
    d.prepare(`SELECT 1 AS y FROM walkthroughs WHERE brand_id = ? LIMIT 1`).bind(brand.id).first(),
  ]);
  if (audit && audit.shop != null) brand = { ...brand, shop: Boolean(audit.shop) };
  const tabs = clientTabs(brand, { run: !!run, audit: !!audit && !!brand.ga4_property, search: !!audit && !!brand.gsc_site, clarity: !!clarity && clarityReady(env, brand), checks: !!walk });
  if (rest[0] === 'report.pdf' && rest.length === 1) return overviewPdf(env, url, brand, tabs, { token, ctx, request });
  const admin = adminRest(tabs, rest);
  if (!admin) return message(url.origin, 'Not found', token ? 'There is no page here.' : `${brand.name} doesn't see a page here. Its tabs are switched in Settings, and a tab shows once there is data behind it.`);
  const res = await brandPages(env, url, brand, admin, { client: true });
  // Which page of the menu this is: an assistant's page (by the run or answer asked for, else
  // ?engine=), or the admin page's own key.
  const engines = await aiEngines(env, brand, { client: true });
  let current = admin[0] || '';
  if (current === '' || current === 'answers') {
    const run = current === 'answers' ? (await d.prepare(`SELECT run_id FROM answers WHERE id = ? AND brand_id = ?`).bind(Number(admin[1]) || 0, brand.id).first())?.run_id : Number(url.searchParams.get('run')) || null;
    const picked = run ? (await d.prepare(`SELECT engine FROM runs WHERE id = ? AND brand_id = ?`).bind(run, brand.id).first())?.engine : null;
    current = pageKey('', [picked, url.searchParams.get('engine')].find((e) => engines.includes(e)) || 'chatgpt');
  }
  const adminHref = `/admin/brands/${brand.slug}/${admin.length ? `${admin.join('/')}/` : ''}${url.search}`;
  const as = asOf(url);
  const pdf = `<a class="up" href="${esc(addAs(`${token ? `/c/${token}/` : `/admin/brands/${brand.slug}/client/`}report.pdf`, as))}">Download PDF</a>`;
  const box = askBox(token ? `/c/${token}/ask` : `preview:${brand.slug}`, token ? await questionsLeft(env, brand.id) : null);
  return clientPage(res, { brand, tabs, current, engines, adminHref, token, barExtra: pdf, ask: box, as });
}

// The Overview as a PDF, in the site design (client.js printPage), cached by its content.
// ?html=1 (Anthony only) returns the HTML that goes to the renderer, for checking.
async function overviewPdf(env, url, brand, tabs, { token, ctx, request }) {
  const res = clientPage(await brandPages(env, url, brand, ['overview'], { client: true }), { brand, tabs, current: 'overview', adminHref: '' });
  const image = async (src) => {
    const u = new URL(src, url.origin);
    const r = await brandPages(env, u, brand, u.pathname.split('/').filter(Boolean).slice(3));
    if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) return null;
    return `data:${r.headers.get('content-type')};base64,${toBase64(new Uint8Array(await r.arrayBuffer()))}`;
  };
  const html = await printPage(res, { brand, origin: url.origin, token, image });
  if (!token && url.searchParams.get('html') === '1') return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', ...headers() } });
  const bytes = await cachedPdf(env, ctx, url.origin, html, async (h) => (await renderPdfs(env, [h]))[0], () => allowed(env, 'DOCS_RL_PDF', request, RL));
  if (!bytes) return tooMany(request, url.origin);
  const safe = (t) => String(t).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return new Response(bytes, { headers: { ...headers(), 'content-type': 'application/pdf', 'content-disposition': `inline; filename="${safe(brand.name)}_search_and_discovery_${ukClock().day}.pdf"` } });
}

// The report as a question sees it: the Overview's numbers and the latest site checks.
// Each assistant the client sees, with its latest finished run and the one before (Found in AI,
// and the questions box).
async function assistantItems(env, brand, as = null) {
  const list = await aiEngines(env, brand, { client: true });
  return (await Promise.all(list.map(async (engine) => {
    const trend = await trendOf(env, brand.id, engine, as);
    const [run = null, prev = null] = trend.filter((r) => r.status === 'complete' && r.n);
    if (!run) return null;
    const [rows, prevRows] = await Promise.all([competitorRows(env, run.id), prev ? competitorRows(env, prev.id) : null]);
    return { engine, run, rows, prevRows };
  }))).filter(Boolean);
}

async function reportOf(env, brand) {
  const { run, rows, prevRows, audit, today, marks } = await overviewData(env, brand);
  const walks = await walkthroughs(env, brand.id);
  const o = overviewOf({ brand, run, rows, prevRows, audit, today, marks });
  o.work = await workLog(env, brand.id);
  // Every assistant, not just ChatGPT, so a question about any of them has its numbers.
  const items = await assistantItems(env, brand);
  o.assistantFacts = assistantFacts({ brand, items, audit });
  // When a question names a site, what the report holds on it (chat.js).
  o.siteFacts = (site) => siteFacts({ brand, items, site });
  // Sites and businesses a question names, with or without an address, beside the client's own.
  o.namedFacts = (question, sites) => namedFacts({ brand, items, question, sites });
  o.namedOf = (question, sites) => namedOf({ brand, items, question, sites });
  const checks = walks[0] ? { ...compareWalks(walks[0], walks[1] || null), done_on: walks[0].done_on } : null;
  o.checks = checks;
  return { o, checks };
}

// What the Overview is worked out from: the last two finished ChatGPT runs, the latest audit, the
// cover, the phone screenshot and the Clarity days, as of a date (as) or now.
async function overviewData(env, brand, as = null) {
  const trend = await trendOf(env, brand.id, 'chatgpt', as);
  const done = trend.filter((r) => r.status === 'complete' && r.n);
  const [run = null, prev = null] = done;
  const today = as || ukClock().day;
  const [rows, prevRows, audit, cover, shot, days, marks] = await Promise.all([
    run ? competitorRows(env, run.id) : [],
    prev ? competitorRows(env, prev.id) : null,
    latestAudit(env, brand.id, until(as)),
    coverInfo(env, brand.id),
    homepageOf(brand) ? screenInfo(env, brand.id) : null,
    clarityDays(env, brand.id, today),
    sourceMarks(env, brand.id),
  ]);
  return { run, prev, rows, prevRows, audit, cover, shot, days, today, marks };
}

// The download (export.js), with the Overview's numbers worked out as the tab does.
function download(env, ctx, brands, { all = false } = {}) {
  const overview = async (brand) => {
    const { run, rows, prevRows, audit, today, marks } = await overviewData(env, brand);
    return overviewOf({ brand, run, rows, prevRows, audit, today, marks });
  };
  const { response, done } = exportResponse(env, brands, { overview, all, headers: headers(), day: ukClock().day });
  if (ctx?.waitUntil) ctx.waitUntil(done);
  return response;
}

// The next scheduled run: the brand's weekday, once run_every weeks have passed since the last one.
async function nextRunDay(env, brand) {
  const c = ukClock();
  const last = await db(env).prepare(`SELECT max(started_at) AS at FROM runs WHERE brand_id = ? AND kind = 'weekly'`).bind(brand.id).first();
  const from = new Date(`${c.day}T12:00:00Z`);
  if (last?.at) {
    const ok = new Date(`${last.at.slice(0, 10)}T12:00:00Z`);
    ok.setUTCDate(ok.getUTCDate() + (Math.max(1, Number(brand.run_every) || 1) * 7 - 1));
    if (ok > from) from.setTime(ok.getTime());
  }
  const fromDay = from.toISOString().slice(0, 10);
  let days = (Number(brand.run_weekday) - from.getUTCDay() + 7) % 7;
  if (days === 0 && fromDay === c.day && c.hour >= 6) days = 7;
  from.setUTCDate(from.getUTCDate() + days);
  return from.toISOString().slice(0, 10);
}

const TREND_SQL = `SELECT r.id, r.kind, r.engine, r.status, r.started_at, r.completed_at, r.attempts, r.total,
  count(s.answer_id) AS n, coalesce(sum(s.brand_named), 0) AS named, avg(s.brand_position) AS pos,
  coalesce(sum(a.grp = 'A'), 0) AS na, coalesce(sum(CASE WHEN a.grp = 'A' THEN s.brand_named END), 0) AS nameda,
  coalesce(sum(a.grp = 'B'), 0) AS nb, coalesce(sum(CASE WHEN a.grp = 'B' THEN s.brand_named END), 0) AS namedb
  FROM runs r LEFT JOIN answers a ON a.run_id = r.id AND a.status = 'done' LEFT JOIN scores s ON s.answer_id = a.id
  WHERE r.brand_id = ? AND r.engine = ? AND r.started_at <= ? GROUP BY r.id ORDER BY r.started_at DESC LIMIT 26`;

// The date a page shows (?as=YYYY-MM-DD, null for the latest) and the last moment of that day.
const asOf = (url) => {
  const v = url.searchParams.get('as') || '';
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};
const until = (as) => (as ? `${as}T23:59:59.999Z` : '9999');
const trendOf = async (env, brandId, engine, as = null) => (await db(env).prepare(TREND_SQL).bind(brandId, engine, until(as)).all()).results;

// The issues the report can be shown as of: the day of each finished ChatGPT run, newest first. A
// run of everything (Runs page, or the weekly run) is one issue: the assistants, the GA4 audit and
// Clarity's snapshot together.
async function issueDays(env, brand) {
  const { results } = await db(env)
    .prepare(`SELECT DISTINCT substr(started_at, 1, 10) AS day FROM runs WHERE brand_id = ? AND engine = 'chatgpt' AND status = 'complete' ORDER BY day DESC LIMIT 40`)
    .bind(brand.id)
    .all();
  return results.map((r) => ({ day: r.day, label: fmtDate(r.day, 'long') }));
}

// The web searches the assistants ran most, from each one's latest finished run, once per answer.
async function searchesRan(env, brandId) {
  const { results } = await db(env)
    .prepare(`SELECT a.queries FROM answers a WHERE a.queries IS NOT NULL AND a.queries != '[]'
      AND a.run_id IN (SELECT max(id) FROM runs WHERE brand_id = ? AND status = 'complete' GROUP BY engine)`)
    .bind(brandId)
    .all();
  const ran = new Map();
  for (const r of results || []) {
    for (const k of new Set(parse(r.queries, []).filter((q) => typeof q === 'string').map((q) => q.toLowerCase().trim()).filter(Boolean))) ran.set(k, (ran.get(k) || 0) + 1);
  }
  return [...ran.entries()].map(([query, answers]) => ({ query, answers })).sort((a, b) => b.answers - a.answers || a.query.localeCompare(b.query)).slice(0, 30);
}

// What a prompt find needs about a client: its prompts, shop or service, its Google questions,
// the assistants' searches and its main rivals' sites.
async function finderCtx(env, brandId) {
  const row = await db(env).prepare(`SELECT slug FROM brands WHERE id = ?`).bind(brandId).first();
  const brand = row ? await getBrand(env, row.slug) : null;
  if (!brand) return null;
  const { results } = await db(env).prepare(`SELECT max(id) AS id FROM runs WHERE brand_id = ? AND status = 'complete' GROUP BY engine`).bind(brand.id).all();
  const [prompts, audit, ai, marks, rows] = await Promise.all([
    getPrompts(env, brand.id),
    latestAudit(env, brand.id),
    searchesRan(env, brand.id),
    sourceMarks(env, brand.id),
    Promise.all((results || []).map((r) => competitorRows(env, r.id))).then((x) => x.flat()),
  ]);
  const rivals = sitesIn(rows, sorter(rows, brand, marks)).filter((s) => s.kind === 'rival').map((s) => s.domain).slice(0, 3);
  // How often each prompt named the client, across the assistants' latest runs.
  const perf = {};
  for (const r of rows) {
    if (r.s_status !== 'done') continue;
    const p = (perf[r.prompt_text] ||= { named: 0, n: 0 });
    p.n++;
    if (r.brand_named) p.named++;
  }
  const groupOf = Object.fromEntries(prompts.map((p) => [p.text, `${p.grp}. ${brand.groups?.[p.grp] || ''}`.trim()]));
  return { brand, perf, groupOf, prompts: prompts.map((p) => p.text), kind: audit ? (goalFor(brand, audit).shop ? 'shop' : 'service') : '', google: audit?.data?.search?.asked?.list || [], ai, rivals };
}

// The cited sites behind each assistant's newest finished run, sorted by AI where nobody has.
async function sortBrandSources(env, brand) {
  const { results } = await db(env).prepare(`SELECT max(id) AS id FROM runs WHERE brand_id = ? AND status = 'complete' GROUP BY engine`).bind(brand.id).all();
  const rows = (await Promise.all((results || []).map((r) => competitorRows(env, r.id)))).flat();
  const n = await autoSort(env, brand, rows);
  await db(env).prepare(`UPDATE brands SET sources_sorted_at = ? WHERE id = ?`).bind(now(), brand.id).run();
  return n;
}

// One client a tick whose runs have finished since its sites were last sorted.
async function sourcesSweep(env) {
  const brand = await db(env)
    .prepare(`SELECT b.* FROM brands b WHERE b.active = 1 AND EXISTS (SELECT 1 FROM runs r WHERE r.brand_id = b.id AND r.status = 'complete' AND r.completed_at > coalesce(b.sources_sorted_at, '')) ORDER BY b.id LIMIT 1`)
    .first();
  if (!brand) return null;
  return { brand: brand.id, sorted: await sortBrandSources(env, await getBrand(env, brand.slug)) };
}

// What the competitors tab needs from a run: no answer text, just the scores and links.
async function competitorRows(env, runId) {
  const { results } = await db(env)
    .prepare(`SELECT a.id, a.prompt_id, a.prompt_text, a.grp, a.status, a.citations, a.queries, s.status AS s_status, s.brand_named, s.brand_position, s.recommended
      FROM answers a LEFT JOIN scores s ON s.answer_id = a.id WHERE a.run_id = ? ORDER BY a.id`)
    .bind(runId)
    .all();
  return results;
}

async function visibilityTab(env, url, brand, view = {}, engines = ['chatgpt'], as = null) {
  const d = db(env);
  const pick = Number(url.searchParams.get('run')) || null;
  // The engine comes from the run asked for, else ?engine=, else ChatGPT.
  const on = enginesOn(env);
  const picked = pick ? (await d.prepare(`SELECT engine FROM runs WHERE id = ? AND brand_id = ?`).bind(pick, brand.id).first())?.engine : null;
  const engine = [picked, url.searchParams.get('engine')].find((e) => engines.includes(e)) || 'chatgpt';
  const trend = await trendOf(env, brand.id, engine, as);
  // AI Overviews checks Search Console searches, all in one group.
  if (engine === 'google_aio') brand = { ...brand, groups: { S: 'Your top Google searches' } };
  // The run asked for (an answer's Back link), else the latest finished one for the date shown.
  const run = (pick && trend.find((r) => r.id === pick)) || trend.find((r) => r.status === 'complete' && r.n) || null;
  const promptCount = (await d.prepare(`SELECT count(*) AS n FROM prompts WHERE brand_id = ? AND active = 1`).bind(brand.id).first()).n;
  if (!run) return { engine, run: null, content: visibilityContent({ brand, trend, run: null, promptCount, engine }) };
  const group = (url.searchParams.get('group') || '').slice(0, 1) || null;
  const prompt = Number(url.searchParams.get('prompt')) || null;
  const named = (url.searchParams.get('named') || '').slice(0, 80) || null;
  const { results: rows } = await d
    .prepare(`SELECT a.id, a.prompt_id, a.prompt_text, a.grp, (SELECT pr.intent FROM prompts pr WHERE pr.id = a.prompt_id) AS intent, a.attempt, a.status, a.error, a.model, a.citations, a.searches, a.queries, a.input_tokens, a.output_tokens,
      ${prompt ? 'CASE WHEN a.prompt_id = ? THEN a.text END AS text,' : ''}
      s.status AS s_status, s.brand_named, s.brand_position, s.domain_cited, s.recommended, s.above, s.flags
      FROM answers a LEFT JOIN scores s ON s.answer_id = a.id WHERE a.run_id = ? ORDER BY a.id`)
    .bind(...(prompt ? [prompt, run.id] : [run.id]))
    .all();
  const link = (change) => {
    const q = new URLSearchParams();
    const next = { run: run.id, group, prompt, ...change };
    if (next.run && next.run !== trend[0]?.id) q.set('run', next.run);
    else if (engine !== 'chatgpt') q.set('engine', engine);
    if (next.group) q.set('group', next.group);
    if (next.prompt) q.set('prompt', next.prompt);
    if (change.named !== undefined ? change.named : named) q.set('named', change.named !== undefined ? change.named : named);
    const s = q.toString();
    return `/admin/brands/${brand.slug}/${s ? `?${s}` : ''}${change.group !== undefined || change.prompt !== undefined || change.named !== undefined ? '#answers' : ''}`;
  };
  const answerHref = (id) => `/admin/brands/${brand.slug}/answers/${id}/`;
  const progress = run.status === 'running' ? await runProgress(env, run.id) : null;
  const shot = homepageOf(brand) ? await screenInfo(env, brand.id) : null;
  const action = `<button type="button" data-action="screen-take" data-token="${esc(brand.slug)}" data-label="${shot ? 'Take a new screenshot' : 'Take a screenshot'}" data-wait="Taking a screenshot of the homepage…">${shot ? 'Take a new screenshot' : 'Take a screenshot'}</button>`;
  const screen = homepageOf(brand)
    ? { src: shot ? `/admin/brands/${brand.slug}/screen/?t=${encodeURIComponent(shot.taken_at)}` : null, tall: shot?.has_tall ? `/admin/brands/${brand.slug}/screen/?tall=1&t=${encodeURIComponent(shot.taken_at)}` : null, url: shot?.url || homepageOf(brand), tint: shot?.tint, taken_at: shot?.taken_at, action }
    : null;
  // The finished run before this one, so a changed question list is compared like for like.
  const before = trend.slice(trend.findIndex((r) => r.id === run.id) + 1).find((r) => r.status === 'complete' && r.n);
  const [checks, sites, marks, audit, prevRows] = await Promise.all([descChecks(env, brand.id), rivalSites(env, brand.id), sourceMarks(env, brand.id), latestAudit(env, brand.id, until(as)), before ? competitorRows(env, before.id) : null]);
  return { engine, run, content: visibilityContent({ brand, trend, run, rows, prevRows, group, prompt, named, link, answerHref, progress, promptCount, screen, engine, descChecks: checks, sites, marks, shop: goalFor(brand, audit).shop }) };
}

// The AI assistants with a page in the menu. For Anthony: every one that's switched on, plus any
// with past runs, so a page can be opened (and run on its own) before its first run. For the client:
// only those with a finished run.
async function aiEngines(env, brand, view = {}) {
  const { results } = await db(env).prepare(`SELECT engine, max(status = 'complete') AS done FROM runs WHERE brand_id = ? GROUP BY engine`).bind(brand.id).all();
  const on = enginesOn(env);
  const list = Object.keys(ENGINES).filter((k) => (view.client ? results.some((r) => r.engine === k && r.done) : on.includes(k) || results.some((r) => r.engine === k)));
  return list.length ? list : ['chatgpt'];
}

/* ---------- Actions ---------- */

// A Search Console property: sc-domain:example.com, or a URL prefix ending in a slash.
function gscSite(v) {
  const t = clip(v, 200).toLowerCase();
  if (/^sc-domain:[a-z0-9.-]+\.[a-z]{2,}$/.test(t)) return t;
  if (/^https?:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s]*)?$/.test(t)) return t.endsWith('/') ? t : `${t}/`;
  return '';
}

// The short new-client form sends a website and maybe a name. Fill the rest from those: the domain
// to look for, the name (the site's own og:site_name or title when left empty, else the domain's
// first word) and the names to look for. A full form (older pages, tests) passes through untouched.
async function newClientFields(f) {
  if (f.website === undefined) return f;
  const host = String(f.website || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[/?#].*$/, '');
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) return { ...f, name: '' , _bad: true };
  let name = clip(f.name, 120);
  if (!name) name = (await siteName(host)) || host.split('.')[0].replace(/^./, (c) => c.toUpperCase());
  return { ...f, name, match_names: name, match_domains: host, run_every: 0 };
}

async function siteName(host) {
  try {
    const r = await fetch(`https://${host}/`, { headers: { 'user-agent': 'Mozilla/5.0 (insights.anthonyis.uk)' }, signal: AbortSignal.timeout(5000), redirect: 'follow' });
    if (!r.ok) return '';
    const page = (await r.text()).slice(0, 200000);
    const decode = (t) => t.replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
    const og = page.match(/<meta[^>]+property=["']og:site_name["'][^>]*content=["']([^"']{2,80})["']/i) || page.match(/<meta[^>]+content=["']([^"']{2,80})["'][^>]*property=["']og:site_name["']/i);
    if (og) return clip(decode(og[1]), 120);
    const title = page.match(/<title[^>]*>([^<]{2,200})<\/title>/i);
    // "Tom Blanchard | Shopify developer" → the part before the first separator.
    return title ? clip(decode(title[1]).split(/\s[|\u2013\u2014:·-]\s/)[0], 120) : '';
  } catch { return ''; }
}

function brandFields(f, { isNew }) {
  if (f._bad) return { error: 'Please add the website address, for example example.co.uk.' };
  const name = clip(f.name, 120);
  if (!name) return { error: 'Please add the brand name.' };
  const slug = isNew ? (clip(f.slug, 40) || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) : null;
  if (isNew && (!slug || slug === 'new')) return { error: 'Please choose a different short name.' };
  const flags = [];
  for (const line of String(f.flags || '').split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const i = t.indexOf(':');
    const label = clip(i > 0 ? t.slice(0, i) : t, 60);
    const description = clip(i > 0 ? t.slice(i + 1) : '', 300);
    const key = flagKey(label);
    if (label && !flags.some((x) => x.key === key)) flags.push({ key, label, description });
    if (flags.length >= 12) break;
  }
  const domains = String(f.match_domains || '').split(/[\n,]+/).map((s) => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')).filter((s) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(s)).slice(0, 20);
  const launch = /^\d{4}-\d{2}-\d{2}$/.test(String(f.launch_date || '')) ? f.launch_date : null;
  return {
    slug,
    name,
    match_names: JSON.stringify(list(f.match_names, 20).map((s) => s.slice(0, 120))),
    match_domains: JSON.stringify([...new Set(domains)]),
    facts: clip(f.facts, 4000),
    flags: JSON.stringify(flags),
    launch_date: launch,
    ga4_property: clip(f.ga4_property, 20).replace(/[^0-9]/g, ''),
    gsc_site: gscSite(f.gsc_site),
    ga4_goal: /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(clip(f.ga4_goal, 40)) ? clip(f.ga4_goal, 40) : '',
    enquiry_value: Math.min(Math.max(parseInt(String(f.enquiry_value ?? '').replace(/[£,\s]/g, ''), 10) || 0, 0), 1000000),
    cover_url: /^https:\/\/[^\s"'<>]+$/.test(clip(f.cover_url, 1000)) ? clip(f.cover_url, 1000) : '',
    clarity_project: /^[A-Za-z0-9]{1,40}$/.test(clip(f.clarity_project, 40)) ? clip(f.clarity_project, 40) : '',
    shopify_domain: shopDomain(clip(f.shopify_domain, 120)),
    ignore_list: String(f.ignore_list || '').split(/\r?\n/).map((l) => l.trim().toLowerCase()).map((t) => (/\s/.test(t) ? t : t.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, ''))).filter(Boolean).slice(0, 100).join('\n').slice(0, 4000),
    uk_only: f.uk_only ? 1 : 0,
    asks_per_week: Math.min(10, Math.max(1, Math.round(Number(f.asks_per_week) || 3))),
    run_weekday: Math.min(6, Math.max(0, Math.round(Number(f.run_weekday ?? 1)))),
    // How often: 1, 2 or 4 weeks, or 0 for only when Anthony presses Run (a baseline). A new client
    // starts on 0, so nothing runs again until he chooses. Older forms send the active switch.
    ...runEvery(f, isNew),
    // When GA4 started counting differently, and why. A save that doesn't send it leaves it as it is.
    counting_change: f.counting_on === undefined ? null : (countingOf({ on: f.counting_on, what: f.counting_what }) ? JSON.stringify(countingOf({ on: f.counting_on, what: f.counting_what })) : ''),
    // Who buys, in priority order (one a line). A save that doesn't send it leaves it as it is.
    buyers: f.buyers === undefined ? null : JSON.stringify(buyersOf(f.buyers)),
    // Tabs switched off for the client view (the Settings form sends each switch as true or false;
    // a save without them leaves every tab on). A new brand starts with every tab on.
    client_hidden: isNew ? '[]' : JSON.stringify(SWITCHABLE.map(([k]) => k).filter((k) => f[`show_${k}`] === false)),
  };
}

function runEvery(f, isNew) {
  if (f.run_every === undefined) return { active: f.active === undefined ? (isNew ? 0 : 1) : f.active ? 1 : 0, run_every: 2 };
  const n = Number(f.run_every);
  return [1, 2, 4].includes(n) ? { active: 1, run_every: n } : { active: 0, run_every: 2 };
}

async function act(env, body, ctx, request, base) {
  const d = db(env);
  const token = clip(body.token, 60);
  const f = body.fields && typeof body.fields === 'object' ? body.fields : {};
  if (token === 'SAMPLE') return json({ ok: false, error: 'This is a sample, so the buttons do nothing here.' }, 400);

  if (body.action === 'brand-add') {
    const v = brandFields(await newClientFields(f), { isNew: true });
    if (v.error) return json({ ok: false, error: v.error }, 400);
    if (await getBrand(env, v.slug)) return json({ ok: false, error: 'A brand with that short name already exists.' }, 409);
    const at = now();
    await d
      .prepare(`INSERT INTO brands (slug, name, match_names, match_domains, facts, flags, launch_date, ga4_property, gsc_site, ga4_goal, enquiry_value, clarity_project, shopify_domain, cover_url, ignore_list, uk_only, asks_per_week, run_weekday, active, run_every, buyers, counting_change, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(v.slug, v.name, v.match_names, v.match_domains, v.facts, v.flags, v.launch_date, v.ga4_property, v.gsc_site, v.ga4_goal, v.enquiry_value, v.clarity_project, v.shopify_domain, v.cover_url, v.ignore_list, v.uk_only, v.asks_per_week, v.run_weekday, v.active, v.run_every, v.buyers || '[]', v.counting_change || '', at, at)
      .run();
    return json({ ok: true, message: 'Client added. Now find its prompts.', go: `/admin/brands/${v.slug}/prompts/` });
  }

  // Pictures and the case study pack (pictures.js, pack.js).
  if (['pictures-now', 'pictures-before', 'pictures-pages', 'pack-approval', 'pack-key'].includes(body.action)) {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    if (body.action === 'pictures-now' || body.action === 'pictures-before') {
      const r = await queueStage(env, brand, body.action === 'pictures-now' ? 'now' : 'before');
      if (!r.ok) return json({ ok: false, error: r.error }, 400);
      return json({ ok: true, message: r.finding ? 'Finding the pages first, then the pictures.' : `${r.pictures} pictures queued. One a minute.` });
    }
    if (body.action === 'pictures-pages') {
      const r = await savePages(env, brand, { site: clip(f.site, 200), pages: clip(f.pages, 2000) });
      if (!r.ok) return json({ ok: false, error: r.error }, 400);
      return json({ ok: true, message: r.found ? `${r.found} pages saved.` : 'Saved. The pages will be found from the homepage.', go: `/admin/brands/${brand.slug}/pictures/` });
    }
    if (body.action === 'pack-approval') {
      await d.prepare(`UPDATE brands SET needs_approval = ?, updated_at = ? WHERE id = ?`).bind(body.value === 'off' ? 0 : 1, now(), brand.id).run();
      return json({ ok: true, message: 'Saved.' });
    }
    const key = clip(f.key, 60).replace(/[^A-Za-z0-9_-]/g, '');
    if (key) {
      const taken = await d.prepare(`SELECT slug FROM brands WHERE docs_key = ? AND id != ?`).bind(key, brand.id).first();
      if (taken) return json({ ok: false, error: `That key is already tied to ${taken.slug}.` }, 409);
    }
    await d.prepare(`UPDATE brands SET docs_key = ?, updated_at = ? WHERE id = ?`).bind(key, now(), brand.id).run();
    return json({ ok: true, message: key ? 'Saved.' : 'Docs project removed.', go: `/admin/brands/${brand.slug}/pack/` });
  }

  // The client's private link: make (or replace) it, or switch it off.
  if (body.action === 'client-link' || body.action === 'client-link-off') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    const t = body.action === 'client-link' ? newToken(24) : '';
    await d.prepare(`UPDATE brands SET client_token = ?, updated_at = ? WHERE id = ?`).bind(t, now(), brand.id).run();
    return json({ ok: true, message: t ? (brand.client_token ? 'New link made. The old one no longer works.' : 'Link made.') : 'Link switched off.', go: `/admin/brands/${brand.slug}/settings/#client-link` });
  }

  // A question from the client view's preview: answered the same way, logged, not counted.
  if (body.action === 'ask') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    const r = await ask(env, { brand, ...(await reportOf(env, brand)), question: f.question, history: f.history, source: 'preview' });
    return json(r.error ? { ok: false, error: r.error } : { ok: true, answer: r.answer, answerable: r.answerable, follow_ups: r.follow_ups, links: r.links }, r.error ? 400 : 200);
  }

  if (body.action === 'sources-save') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    await saveSources(env, brand, f);
    return json({ ok: true, message: 'Saved.', go: `/admin/brands/${brand.slug}/edit/#sources` });
  }
  if (body.action === 'desc-check') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    const r = await saveDescCheck(env, brand, f, ukClock().day);
    return json(r.ok ? { ok: true, message: 'Saved.', go: `/admin/brands/${brand.slug}/edit/#described` } : r, r.ok ? 200 : 400);
  }
  if (body.action === 'goal-save') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    const r = await saveGoal(env, brand, f);
    return json(r.ok ? { ok: true, message: 'Goal saved.' } : r, r.ok ? 200 : 400);
  }
  if (body.action === 'work-add') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    const r = await addWork(env, brand, f, ukClock().day);
    return json(r.ok ? { ok: true, message: 'Added.', go: `/admin/brands/${brand.slug}/settings/#work` } : r, r.ok ? 200 : 400);
  }
  if (body.action === 'work-delete') {
    const [slug, id] = String(token).split(':');
    const brand = await getBrand(env, slug);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    await deleteWork(env, brand, id);
    return json({ ok: true, message: 'Removed.', go: `/admin/brands/${brand.slug}/settings/#work` });
  }

  if (body.action === 'walkthrough-save') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    const id = await saveWalkthrough(env, brand, f, goalFor(brand, await latestAudit(env, brand.id)).shop);
    return json({ ok: true, message: 'Walkthrough saved.', go: `/admin/brands/${brand.slug}/edit/?w=${id}#site-checks` });
  }

  // Content gaps (gaps.js): scan, his notes, pick or dismiss a gap, the reply log.
  if (['gaps-scan', 'gaps-work-save', 'gaps-settings-save', 'gaps-paa-on', 'gap-set', 'gap-done', 'reply-add', 'reply-set'].includes(body.action)) {
    const r = await gapsAct(env, body);
    return json(r, r.ok ? 200 : 400);
  }

  if (body.action === 'qa-done' || body.action === 'qa-reopen') {
    await qaSet(env, Number(token) || 0, body.action === 'qa-done' ? 'done' : 'open');
    return json({ ok: true, message: body.action === 'qa-done' ? 'Done.' : 'Reopened.', go: '/admin/qa/' });
  }

  if (body.action === 'rival-check') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    if (!(await allowed(env, 'DOCS_RL_PDF', request, RL))) return json({ ok: false, error: 'Too many checks in a short time. Please wait a minute.' }, 429);
    const key = clip(f.key, 120);
    const name = clip(f.name, 120);
    if (!key || !name) return json({ ok: false, error: 'Which competitor?' }, 400);
    const r = await checkRival(env, brand, key, name, clip(f.domain, 120));
    if (!r.ok) return json({ ok: false, error: r.error }, 400);
    return json({ ok: true, message: 'Checked.', go: `/admin/brands/${brand.slug}/edit/#sites` });
  }

  if (body.action === 'audit-run') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    if (!brand.ga4_property) return json({ ok: false, error: 'Add the GA4 property in Settings first.' }, 400);
    if (!googleReady(env)) return json({ ok: false, error: 'The Google key (GOOGLE_SA_KEY) is not set up yet.' }, 400);
    if (!(await allowed(env, 'DOCS_RL_PDF', request, RL))) return json({ ok: false, error: 'Too many audits in a short time. Please wait a minute.' }, 429);
    const p = periodFrom(f, brand, ukClock().day);
    if (p.error) return json({ ok: false, error: p.error }, 400);
    let data;
    try {
      data = await runAudit(env, brand, p);
    } catch (e) {
      if (e instanceof GoogleError) return json({ ok: false, error: e.message }, 502);
      throw e;
    }
    const id = await saveAudit(env, brand, data);
    return json({ ok: true, message: 'Audit done.', go: `/admin/brands/${brand.slug}/ga4/` });
  }

  if (body.action === 'cover-fetch') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    if (!(await allowed(env, 'DOCS_RL_PDF', request, RL))) return json({ ok: false, error: 'Too many in a short time. Please wait a minute.' }, 429);
    try {
      await fetchCover(env, brand);
      return json({ ok: true, message: 'Cover image saved.' });
    } catch (e) {
      if (e instanceof CoverError) return json({ ok: false, error: e.message }, 400);
      throw e;
    }
  }

  // A fresh whole-page picture of the shop floor's page (the Overview's Behaviour section).
  if (body.action === 'floor-take') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    const p = floorPage(behaviourOf(await clarityDays(env, brand.id, ukClock().day)), await latestAudit(env, brand.id), brand);
    if (!p) return json({ ok: false, error: 'There is no shop floor page yet: it needs a GA4 audit or Clarity.' }, 400);
    try {
      await shootPages(env, brand, [p.url], { tall: true });
    } catch (e) {
      return json({ ok: false, error: e.message || 'The screenshot could not be taken.' }, 400);
    }
    return json({ ok: true, message: `Taken: ${new URL(p.url).pathname}.`, go: `/admin/brands/${brand.slug}/edit/#pictures` });
  }

  if (body.action === 'prompts-find') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    const r = await startFind(env, brand, body.value === 'review' ? 'review' : 'add');
    return json({ ok: true, message: r.already ? 'A find is already going.' : body.value === 'review' ? 'Reviewing the whole list. It shows here in about five minutes.' : 'Finding prompts. Ideas show here in about five minutes.', go: `/admin/brands/${brand.slug}/prompts/` });
  }
  if (body.action === 'prompts-stop' || body.action === 'prompts-discard') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    const go = `/admin/brands/${brand.slug}/prompts/`;
    if (body.action === 'prompts-stop') return (await stopFind(env, brand)) ? json({ ok: true, message: 'Stopped. Nothing from it was kept.', go }) : json({ ok: true, message: 'It had already finished.', go });
    await discardIdeas(env, brand);
    return json({ ok: true, message: 'Discarded. Your list is as it was.', go });
  }
  if (body.action === 'prompts-ideas') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    try {
      const r = await applyIdeas(env, brand, f);
      if (!r.added && !r.dropped && !r.reviewed) return json({ ok: false, error: 'Tick at least one wording to track, or set an intent to Not useful.' }, 400);
      const parts = [r.reviewed ? `The list is updated from the review` : '', r.added ? `${r.added === 1 ? 'one intent' : `${r.added} intents`} added` : '', r.dropped ? `${r.dropped} set aside` : ''].filter(Boolean);
      const msg = parts.join(', ');
      return json({ ok: true, message: r.reviewed ? `${msg}.` : `${r.added ? `${r.added === 1 ? 'One intent' : `${r.added} intents`} added as ${r.prompts === 1 ? 'one prompt' : `${r.prompts} prompts`}` : ''}${r.added && r.dropped ? ', ' : ''}${r.dropped ? `${r.dropped} set aside` : ''}.`, go: `/admin/brands/${brand.slug}/prompts/` });
    } catch (e) {
      if (e instanceof FinderError) return json({ ok: false, error: e.message }, 400);
      throw e;
    }
  }

  if (body.action === 'sources-auto') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    try {
      const n = await sortBrandSources(env, brand);
      return json({ ok: true, message: n ? `Sorted ${n === 1 ? 'one site' : `${n} sites`}. Check them and change any that are wrong.` : 'Nothing more could be sorted.' });
    } catch (e) {
      return json({ ok: false, error: e.message || 'The sites could not be sorted.' }, 400);
    }
  }

  if (body.action === 'shopify-sync') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    if (!shopifyReady(env, brand)) return json({ ok: false, error: `Add the store's address in Settings and its app in Cloudflare (${shopifySecrets(brand.slug).id} and ${shopifySecrets(brand.slug).secret}) first.` }, 400);
    try {
      const r = await syncShopify(env, brand, { today: ukClock().day });
      return json({ ok: true, message: `Read ${r.orders} orders over ${r.days} days.`, go: `/admin/brands/${brand.slug}/runs/` });
    } catch (e) {
      if (e instanceof ShopifyError) return json({ ok: false, error: e.message }, 400);
      throw e;
    }
  }
  if (body.action === 'clarity-fetch' || body.action === 'clarity-shots') {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    if (!clarityReady(env, brand)) return json({ ok: false, error: `Add the Clarity token as a Cloudflare secret named ${claritySecret(brand.slug)} first.` }, 400);
    if (body.action === 'clarity-fetch') {
      try {
        const r = await snapshot(env, brand, ukClock().day);
        return json({ ok: true, message: r.skipped ? 'Today’s snapshot is already saved.' : 'Snapshot saved.', go: `/admin/brands/${brand.slug}/behaviour/` });
      } catch (e) {
        if (e instanceof ClarityError) return json({ ok: false, error: e.message }, 400);
        throw e;
      }
    }
    if (!(await allowed(env, 'DOCS_RL_PDF', request, RL))) return json({ ok: false, error: 'Too many screenshots in a short time. Please wait a minute.' }, 429);
    if (env.INSIGHTS_FAKE_AI !== '1' && !env.BROWSER) return json({ ok: false, error: 'Browser Rendering is not set up (BROWSER binding).' }, 400);
    const b = behaviourOf(await clarityDays(env, brand.id, ukClock().day));
    const n = await shootPages(env, brand, b.worst.slice(0, 3).map((p) => p.url));
    return json({ ok: true, message: `${n} screenshot${n === 1 ? '' : 's'} taken.`, go: `/admin/brands/${brand.slug}/behaviour/` });
  }

  if (['brand-save', 'prompts-save', 'run-now', 'screen-take', 'headline-save', 'headline-redo'].includes(body.action)) {
    const brand = await getBrand(env, token);
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    if (body.action === 'brand-save') {
      const v = brandFields(f, { isNew: false });
      if (v.error) return json({ ok: false, error: v.error }, 400);
      await d
        .prepare(`UPDATE brands SET name = ?, match_names = ?, match_domains = ?, facts = ?, flags = ?, launch_date = ?, ga4_property = ?, gsc_site = ?, ga4_goal = ?, enquiry_value = ?, clarity_project = ?, shopify_domain = ?, cover_url = ?, ignore_list = ?, uk_only = ?, asks_per_week = ?, run_weekday = ?, active = ?, run_every = ?, buyers = ?, counting_change = ?, client_hidden = ?, updated_at = ? WHERE id = ?`)
        .bind(v.name, v.match_names, v.match_domains, v.facts, v.flags, v.launch_date, v.ga4_property, v.gsc_site, v.ga4_goal, v.enquiry_value, v.clarity_project, v.shopify_domain, v.cover_url, v.ignore_list, v.uk_only, v.asks_per_week, v.run_weekday, v.active, v.run_every, v.buyers ?? JSON.stringify(brand.buyers || []), v.counting_change ?? (brand.counting ? JSON.stringify(brand.counting) : ''), v.client_hidden, now(), brand.id)
        .run();
      // A new cover image address is fetched straight away, so a bad one shows here.
      if (v.cover_url && v.cover_url !== brand.cover_url) {
        try {
          await fetchCover(env, { ...brand, cover_url: v.cover_url });
        } catch (e) {
          if (e instanceof CoverError) return json({ ok: true, message: `Settings saved, but the cover image didn't load: ${e.message}` });
          throw e;
        }
      }
      return json({ ok: true, message: 'Settings saved.' });
    }
    if (body.action === 'prompts-save') {
      const parsed = parsePromptList(f.list);
      if (!parsed.prompts.length) return json({ ok: false, error: 'No prompts found. Start with a group line such as "A. Recommendation, no modifier", then numbered prompts.' }, 400);
      if (parsed.tooMany) return json({ ok: false, error: 'That is more than 45 prompts. Please shorten the list.' }, 400);
      const r = await savePromptList(env, brand, parsed);
      const groups = Object.keys(parsed.groups).length;
      const skipped = parsed.skipped.length ? ` Skipped ${parsed.skipped.length} line${parsed.skipped.length === 1 ? '' : 's'} that weren't a group or a numbered prompt: "${parsed.skipped[0]}"${parsed.skipped.length > 1 ? ' and others' : ''}.` : '';
      return json({ ok: true, message: `Saved ${r.saved} prompts in ${groups} group${groups === 1 ? '' : 's'}${r.removed ? `, ${r.removed} switched off` : ''}.${skipped}` });
    }
    // The Overview headline: Anthony's own words for this issue, or a fresh draft.
    if (body.action === 'headline-save') {
      const key = String(f.key || '');
      const title = String(f.title || '').trim().replace(/\s+/g, ' ');
      const standfirst = String(f.standfirst || '').trim().replace(/\s+/g, ' ');
      if (!/^\d+:\d+$/.test(key)) return json({ ok: false, error: 'This headline is out of date. Reload the page.' }, 400);
      if (!title || title.length > 90) return json({ ok: false, error: 'The headline needs 1 to 90 characters.' }, 400);
      if (!standfirst || standfirst.length > 360) return json({ ok: false, error: 'The standfirst needs 1 to 360 characters.' }, 400);
      await saveHeadline(env, brand.id, key, { title, standfirst, source: 'edited' });
      return json({ ok: true, message: 'Headline saved.', go: `/admin/brands/${brand.slug}/overview/` });
    }
    if (body.action === 'headline-redo') {
      const trend = await trendOf(env, brand.id, 'chatgpt');
      const [run, prev] = trend.filter((r) => r.status === 'complete' && r.n);
      const [rows, prevRows, audit, marks] = await Promise.all([run ? competitorRows(env, run.id) : [], prev ? competitorRows(env, prev.id) : null, latestAudit(env, brand.id), sourceMarks(env, brand.id)]);
      const hl = await headlineFor(env, overviewOf({ brand, run: run || null, rows, prevRows, audit, marks, today: ukClock().day }), { fresh: true });
      return hl.source === 'ai' ? json({ ok: true, message: 'New draft written.' }) : json({ ok: false, error: 'The draft could not be written just now. The headline is unchanged.' }, 502);
    }
    if (body.action === 'screen-take') {
      if (!(await allowed(env, 'DOCS_RL_PDF', request, RL))) return json({ ok: false, error: 'Too many screenshots in a short time. Please wait a minute.' }, 429);
      const r = await takeScreen(env, brand);
      return json(r.ok ? { ok: true, message: 'Screenshot taken.' } : r, r.ok ? 200 : 400);
    }
    // Run now: queue the whole run and ask the first batch straight away, while a fresh phone
    // screenshot of the homepage is taken alongside.
    // "Run this engine only" sends the engine; plain Run now starts them all.
    const only = body.value && body.value !== 'chatgpt' && enginesOn(env).includes(body.value) ? body.value : null;
    if (only === 'google_aio' && !brand.gsc_site) return json({ ok: false, error: 'AI Overviews needs Search Console set on the brand first (Settings).' }, 400);
    const run = await startRuns(env, brand, { kind: 'manual', only });
    const [first] = await Promise.all([
      processBatch(env, { runId: run.id }),
      homepageOf(brand) && !only ? takeScreen(env, brand).catch((e) => console.error('[insights] screenshot', e.message)) : null,
    ]);
    if (only) return json({ ok: true, message: `${engineName(only)} run started: ${run.total} ${only === 'google_aio' ? (run.total === 1 ? 'search' : 'searches') : (run.total === 1 ? 'question' : 'questions')}. ${first.asked} done so far.` });
    const others = enginesOn(env).filter((e) => e !== 'chatgpt' && (e !== 'google_aio' || brand.gsc_site)).map(engineName);
    const along = others.length ? ` ${others.length === 1 ? others[0] : `${others.slice(0, -1).join(', ')} and ${others[others.length - 1]}`} ${others.length === 1 ? 'runs' : 'run'} alongside, in the background.` : '';
    // Everything for the issue at once: the GA4 audit and Clarity's snapshot too.
    const extras = await issueExtras(env, brand);
    return json({ ok: true, message: `Run started: ${run.total} questions. ${first.asked} answered so far.${along}${extras ? ` ${extras}` : ''}` });
  }

  if (String(body.action || '').startsWith('report-')) return reportAction(env, body, base);

  // The run strip: work on the next running run in turn, then report on every run the page shows.
  if (body.action === 'runs-step') {
    const brand = await getBrand(env, clip(token, 60));
    if (!brand) return json({ ok: false, error: 'Brand not found.' }, 404);
    const ids = String(body.ids || '').split(',').map(Number).filter((n) => n > 0).slice(0, 6);
    if (!ids.length) return json({ ok: true, runs: [] });
    const { results: rows } = await d.prepare(`SELECT id, status FROM runs WHERE brand_id = ? AND id IN (${ids.map(() => '?').join(',')}) ORDER BY id`).bind(brand.id, ...ids).all();
    const going = rows.filter((r) => r.status === 'running');
    if (going.length) await processBatch(env, { runId: going[(Number(body.turn) || 0) % going.length].id });
    const runs = (await Promise.all(rows.map((r) => runProgress(env, r.id)))).map((p) => progressOf(p));
    return json({ ok: true, runs });
  }

  if (['run-step', 'run-stop', 'rescore'].includes(body.action)) {
    const runId = Number(token) || 0;
    const run = await d.prepare(`SELECT id, status FROM runs WHERE id = ?`).bind(runId).first();
    if (!run) return json({ ok: false, error: 'Run not found.' }, 404);
    if (body.action === 'run-step') {
      if (run.status === 'running') await processBatch(env, { runId });
      return json({ ok: true, progress: progressOf(await runProgress(env, runId)) });
    }
    if (body.action === 'run-stop') {
      await stopRun(env, runId);
      return json({ ok: true, message: 'Run stopped. Answers already asked are kept.' });
    }
    const n = await rescoreRun(env, runId);
    ctx?.waitUntil?.(processBatch(env, { runId }).catch((e) => console.error('[insights] rescore', e.message)));
    return json({ ok: true, message: `${n} answers queued for scoring again.` });
  }

  return json({ ok: false, error: 'Not found' }, 404);
}

// Runs still going for a brand, one line each on every tab.
async function runsGoing(env, brand) {
  const { results } = await db(env).prepare(`SELECT id FROM runs WHERE brand_id = ? AND status = 'running' ORDER BY id`).bind(brand.id).all();
  return (await Promise.all(results.map((r) => runProgress(env, r.id)))).map((p) => progressOf(p)).filter(Boolean);
}

/* ---------- Cron ---------- */

export async function insightsCron(env, when) {
  if (!env.INSIGHTS_DB) return;
  await ensureSchema(env);
  const out = await cron(env, when);
  // A weekly run is a full issue: the GA4 audit and Clarity's snapshot go with it.
  for (const brand of out.brands || []) await issueExtras(env, brand).catch((e) => console.error('[insights] weekly extras', brand.slug, e.message));
  delete out.brands;
  // When a run has just finished, photograph the homepage of whoever it names most.
  out.topShots = await topShots(env, 1).catch((e) => (console.error('[insights] top shots', e.message), []));
  // With no leader to photograph this tick, one competitor's site is checked instead.
  // It reads a whole run to pick the competitor, so it keeps to every fifth minute.
  if (!out.topShots.length && (when.getUTCMinutes() % 5 === 0 || env.INSIGHTS_FAKE_AI === '1')) out.rival = await rivalSweep(env).catch((e) => (console.error('[insights] rival sweep', e.message), null));
  // And on the minute after, the page on each client's shop floor.
  if (!out.topShots.length && !out.rival && (when.getUTCMinutes() % 5 === 1 || env.INSIGHTS_FAKE_AI === '1')) out.floor = await floorSweep(env, ukClock(when).day).catch((e) => (console.error('[insights] shop floor sweep', e.message), null));
  // Prompt finds going: a step each, every minute.
  out.finds = await findsTick(env, (brandId) => finderCtx(env, brandId)).catch((e) => (console.error('[insights] prompt finds', e.message), null));
  // Cited sites nobody has sorted, a few minutes after a run.
  if (when.getUTCMinutes() % 5 === 3 || env.INSIGHTS_FAKE_AI === '1') out.sources = await sourcesSweep(env).catch((e) => (console.error('[insights] sources sweep', e.message), null));
  // Content gaps (gaps.js): a scan queued by Scan now, and the weekly one on Monday mornings.
  out.gaps = await gapsTick(env, when).catch((e) => (console.error('[insights] content gaps', e.message), null));
  // Store snapshots for new enquiries (snapshot.js): one small step a minute.
  out.snapshot = await snapshotTick(env, when, { browserFree: !out.topShots.length && !out.rival && !out.floor }).catch((e) => (console.error('[insights] snapshot', e.message), null));
  // Before, launch and now pictures (pictures.js): one small step a minute, when nothing else has the browser.
  out.pictures = await picturesTick(env, when, { browserFree: !out.topShots.length && !out.rival && !out.floor && out.snapshot?.step !== 'picture', today: ukClock(when).day }).catch((e) => (console.error('[insights] pictures', e.message), null));
  // And each client's Shopify orders, once a day.
  if (when.getUTCMinutes() % 5 === 2 || env.INSIGHTS_FAKE_AI === '1') out.shopify = await shopifySweep(env, ukClock(when)).catch((e) => (console.error('[insights] shopify sweep', e.message), null));
  if (out.started.length || out.batch?.claimed || out.batch?.rescored || out.topShots.length || out.rival || out.floor || out.shopify || out.finds || out.gaps || (out.snapshot && out.snapshot.step !== 'wait') || (out.pictures && out.pictures.step !== 'wait')) console.log('[insights] cron', JSON.stringify(out));
}
