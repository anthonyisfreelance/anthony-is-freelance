// The runner: a job queue in D1, so the work fits the Workers Free limits (10 ms of CPU and 50
// subrequests per invocation; waiting on OpenAI doesn't count as CPU).
//
//   1. Starting a run inserts one pending answer per prompt per attempt, in one query.
//   2. The cron (every minute) claims a small batch (INSIGHTS_BATCH, default 4), asks the engine,
//      saves the answer and scores it. Run now does the first batch straight away, and the open
//      progress page asks for the next batch every few seconds. On the cron alone a run of 90
//      answers takes about 25 minutes, and a whole issue (every assistant) a little over an hour,
//      so nothing needs a page left open.
//   3. The same cron starts each brand's scheduled run on its weekday (after INSIGHTS_RUN_HOUR, UK
//      time, default 6), every 1, 2 or 4 weeks (brands.run_every), unless it's switched off.
//   4. A failed answer is retried twice, then marked failed. Rate limits don't use up a try.
//      A run is finished when nothing in it is pending; failures are counted, not hidden. A run
//      that ends with fewer than half its answers isn't a result: it is marked failed (or
//      cancelled, when it was stopped by hand) and no page reads it.
//      An error nothing in the run can get past (no credit, no key) fails the rest of the run at
//      once, so it doesn't hold up the assistants queued behind it.
//   5. With nothing to do, the cron stops after one query.
//
// Claiming is a single UPDATE ... RETURNING, so the cron and an open progress page never take the
// same answer. An answer claimed but not saved within 10 minutes (a worker that died) goes back in
// the queue.

import { db, now, brandOf, parse } from './db.js';
import { engineFor, enginesOn, engineName, EngineError } from './engine.js';
import { scoreAnswer } from './score.js';
import { searchTerms } from './audit.js';
import { googleReady } from './google.js';
import { clarityDue, clarityReady, snapshot } from './clarity.js';
import { fetchCover, coverInfo } from './cover.js';
import { takeScreen, homepageOf } from './screen.js';
import { notifyFailed } from './credit.js';

export const MAX_TRIES = 3;
const STALE_MS = 10 * 60 * 1000;
const COUNTRY = 'GB';

export const batchSize = (env) => Math.min(8, Math.max(1, Number(env.INSIGHTS_BATCH) || 4));

export class RunError extends Error {}

// One run per engine. Starts ChatGPT, and Google AI Mode when it's set up; returns the ChatGPT run.
// A Google run that can't start (one already going) doesn't stop the ChatGPT one.
// opts.only: one engine on its own (from its view on the AI visibility tab).
export async function startRuns(env, brand, opts = {}) {
  if (opts.only) return startRun(env, brand, { ...opts, engine: opts.only });
  const [first, ...rest] = enginesOn(env);
  const run = await startRun(env, brand, { ...opts, engine: first });
  for (const engine of rest) await startRun(env, brand, { ...opts, engine }).catch((e) => console.error('[insights] run', engine, brand.slug, e.message));
  return run;
}

export async function startRun(env, brand, { kind = 'manual', week = null, engine = 'chatgpt' } = {}) {
  const d = db(env);
  const busy = await d.prepare(`SELECT id FROM runs WHERE brand_id = ? AND engine = ? AND status = 'running' LIMIT 1`).bind(brand.id, engine).first();
  if (busy) throw new RunError(`A ${engineName(engine)} run for this brand is still going. Wait for it to finish, or stop it first.`);
  if (engine === 'google_aio') return startSearchRun(env, brand, { kind, week });
  const attempts = Math.min(10, Math.max(1, Number(brand.asks_per_week) || 3));
  const at = now();
  const run = await d
    .prepare(`INSERT INTO runs (brand_id, kind, week, engine, country, attempts, status, started_at) VALUES (?, ?, ?, ?, ?, ?, 'running', ?) RETURNING id`)
    .bind(brand.id, kind, week, engine, COUNTRY, attempts, at)
    .first();
  const inserted = await d
    .prepare(`WITH RECURSIVE n(k) AS (SELECT 1 UNION ALL SELECT k + 1 FROM n WHERE k < ?)
      INSERT INTO answers (run_id, brand_id, prompt_id, prompt_text, grp, attempt, status, engine, created_at)
      SELECT ?, p.brand_id, p.id, p.text, p.grp, n.k, 'pending', ?, ? FROM prompts p CROSS JOIN n
      WHERE p.brand_id = ? AND p.active = 1 ORDER BY p.position, n.k`)
    .bind(attempts, run.id, engine, at, brand.id)
    .run();
  const total = inserted.meta?.changes || 0;
  if (!total) {
    await d.prepare(`DELETE FROM runs WHERE id = ?`).bind(run.id).run();
    throw new RunError('This brand has no prompts yet. Add the prompt list first.');
  }
  await d.prepare(`UPDATE runs SET total = ? WHERE id = ?`).bind(total, run.id).run();
  return { id: run.id, total };
}

// AI Overviews: the brand's top UK Search Console searches, each checked once (an Overview changes
// far less between asks than a chat answer). Prompt ids are negative, one per search, so they never
// clash with the prompt list; the group is S for searches.
async function startSearchRun(env, brand, { kind, week }) {
  if (!String(brand.gsc_site || '').trim() || !googleReady(env)) throw new RunError('AI Overviews needs Search Console on the brand.');
  const terms = await searchTerms(env, brand, ukClock().day);
  if (!terms.length) throw new RunError('Search Console has no UK searches to check yet.');
  const d = db(env);
  const at = now();
  const run = await d
    .prepare(`INSERT INTO runs (brand_id, kind, week, engine, country, attempts, total, status, started_at) VALUES (?, ?, ?, 'google_aio', ?, 1, ?, 'running', ?) RETURNING id`)
    .bind(brand.id, kind, week, COUNTRY, terms.length, at)
    .first();
  await d
    .prepare(`INSERT INTO answers (run_id, brand_id, prompt_id, prompt_text, grp, attempt, status, engine, created_at)
      SELECT ?, ?, -(j.key + 1), j.value, 'S', 1, 'pending', 'google_aio', ? FROM json_each(?) j`)
    .bind(run.id, brand.id, at, JSON.stringify(terms))
    .run();
  return { id: run.id, total: terms.length };
}

// Asks and scores up to `limit` answers. Returns what it did.
// engine: only that assistant's answers (one of the cron's parallel batches, below).
export async function processBatch(env, { limit = batchSize(env), runId = null, engine = null } = {}) {
  const d = db(env);
  const at = now();
  const stale = new Date(Date.now() - STALE_MS).toISOString();
  // A watched run's page works on its own run first; the cron takes whatever is next.
  const { results: claimed } = await d
    .prepare(`UPDATE answers SET status = 'working', claimed_at = ?, tries = tries + 1
      WHERE id IN (SELECT id FROM answers WHERE (status = 'pending' OR (status = 'working' AND claimed_at < ?))${engine ? ' AND engine = ?' : ''}
        ORDER BY ${runId ? 'run_id = ? DESC,' : ''} id LIMIT ?)
      RETURNING id, run_id, brand_id, prompt_id, prompt_text, grp, attempt, tries, engine`)
    .bind(...[at, stale, ...(engine ? [engine] : []), ...(runId ? [runId] : []), limit])
    .all();

  const done = { asked: 0, failed: 0, retry: 0, rescored: 0 };
  if (claimed.length) {
    const brands = await brandsById(env, claimed.map((a) => a.brand_id));
    // A rate limit pauses only the engine that hit it.
    const paused = new Set();
    const handle = async (a) => {
        const brand = brands.get(a.brand_id);
        if (!brand) return fail(d, a, 'The brand was not found.', done);
        if (a.tries > MAX_TRIES) return fail(d, a, 'Timed out on every try.', done);
        if (paused.has(a.engine)) return requeue(d, a, true, done);
        try {
          const r = await engineFor(env, a.engine).ask({ prompt: a.prompt_text, country: COUNTRY, brand, attempt: a.attempt });
          if (r.none) {
            // A Google search with no AI Overview: counted, not scored.
            await d.prepare(`UPDATE answers SET status = 'none', model = ?, error = NULL, asked_at = ? WHERE id = ?`).bind(r.model, now(), a.id).run();
            done.asked++;
            return;
          }
          const answer = { ...a, text: r.text, citations: r.citations };
          const s = await scoreAnswer(env, answer, brand);
          await d.batch([
            d.prepare(`UPDATE answers SET status = 'done', model = ?, text = ?, citations = ?, searches = ?, queries = ?, input_tokens = ?, output_tokens = ?, error = NULL, asked_at = ? WHERE id = ?`)
              .bind(r.model, r.text, JSON.stringify(r.citations), r.searches, JSON.stringify(r.queries || []), r.usage.input, r.usage.output, now(), a.id),
            saveScore(d, a, s),
          ]);
          done.asked++;
        } catch (e) {
          if (e instanceof EngineError && e.rateLimited) {
            paused.add(a.engine);
            return requeue(d, a, true, done, e.message);
          }
          if (e instanceof EngineError && e.fatal) {
            // No credit or no key: every other answer in this run would fail the same way.
            paused.add(a.engine);
            done.failed++;
            return d.prepare(`UPDATE answers SET status = 'failed', error = ? WHERE run_id = ? AND (status IN ('pending', 'working'))`).bind(String(e.message).slice(0, 300), a.run_id).run();
          }
          if (e instanceof EngineError && e.retry && a.tries < MAX_TRIES) return requeue(d, a, false, done, e.message);
          return fail(d, a, e.message || String(e), done);
        }
    };
    // Assistants that turn away several questions at once (Perplexity) are asked one at a time;
    // the rest all together.
    const serial = new Set(String(env.INSIGHTS_SERIAL ?? 'perplexity').split(',').map((s) => s.trim()).filter(Boolean));
    await Promise.all([
      ...claimed.filter((a) => !serial.has(a.engine)).map(handle),
      (async () => {
        for (const a of claimed.filter((x) => serial.has(x.engine))) await handle(a);
      })(),
    ]);
  }

  // Spare room in the batch goes to answers waiting to be scored again.
  const room = limit - claimed.length;
  if (room > 0) done.rescored = await rescoreBatch(env, room, stale);

  if (claimed.length || done.rescored) await completeRuns(env);
  return { claimed: claimed.length, ...done };
}

async function brandsById(env, ids) {
  const unique = [...new Set(ids)];
  const { results } = await db(env)
    .prepare(`SELECT * FROM brands WHERE id IN (${unique.map(() => '?').join(',')})`)
    .bind(...unique)
    .all();
  return new Map(results.map((b) => [b.id, brandOf(b)]));
}

function requeue(d, a, free, done, error = null) {
  done.retry++;
  return d.prepare(`UPDATE answers SET status = 'pending', tries = tries - ?, error = ? WHERE id = ?`).bind(free ? 1 : 0, error, a.id).run();
}

function fail(d, a, error, done) {
  done.failed++;
  return d.prepare(`UPDATE answers SET status = 'failed', error = ? WHERE id = ?`).bind(String(error).slice(0, 300), a.id).run();
}

function saveScore(d, a, s) {
  return d
    .prepare(`INSERT INTO scores (answer_id, run_id, version, status, tries, brand_named, brand_position, domain_cited, cited_domains, recommended, above, flags, model, input_tokens, output_tokens, error, scored_at)
      VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(answer_id) DO UPDATE SET version = excluded.version, status = excluded.status, tries = scores.tries + 1,
        brand_named = excluded.brand_named, brand_position = excluded.brand_position, domain_cited = excluded.domain_cited,
        cited_domains = excluded.cited_domains, recommended = excluded.recommended, above = excluded.above, flags = excluded.flags,
        model = excluded.model, input_tokens = excluded.input_tokens, output_tokens = excluded.output_tokens, error = excluded.error, scored_at = excluded.scored_at`)
    .bind(
      a.id, a.run_id, s.version, s.status, s.brand_named, s.brand_position, s.domain_cited,
      JSON.stringify(s.cited_domains), JSON.stringify(s.recommended), JSON.stringify(s.above), JSON.stringify(s.flags),
      s.model, s.usage?.input || 0, s.usage?.output || 0, s.error, now(),
    );
}

// Scores waiting for the model layer: after Re-score, or after a scorer call failed (up to three
// tries). Claimed the same way as answers.
async function rescoreBatch(env, limit, stale) {
  const d = db(env);
  const { results: claimed } = await d
    .prepare(`UPDATE scores SET status = 'scoring', scored_at = ?
      WHERE answer_id IN (SELECT answer_id FROM scores WHERE ((status IN ('pending', 'partial') AND tries < ?) OR (status = 'scoring' AND scored_at < ?)) ORDER BY answer_id LIMIT ?)
      RETURNING answer_id`)
    .bind(now(), MAX_TRIES, stale, limit)
    .all();
  if (!claimed.length) return 0;
  const ids = claimed.map((c) => c.answer_id);
  const { results: answers } = await d
    .prepare(`SELECT id, run_id, brand_id, prompt_text, text, citations FROM answers WHERE id IN (${ids.map(() => '?').join(',')})`)
    .bind(...ids)
    .all();
  const brands = await brandsById(env, answers.map((a) => a.brand_id));
  await Promise.all(
    answers.map(async (a) => {
      const brand = brands.get(a.brand_id);
      if (!brand) return;
      const s = await scoreAnswer(env, { ...a, citations: parse(a.citations, []) }, brand);
      await saveScore(d, a, s).run();
    }),
  );
  return answers.length;
}

// A finished run with at least half its answers is complete. With fewer it isn't a result: it is
// cancelled when it was stopped by hand, failed otherwise.
// Scored by rule only (the scoring model couldn't be reached) finds the brand by name but not who
// else was named, so those answers don't count towards it: a run that is mostly rule-only would
// say the client is "named more than anyone" with no competitors at all. Re-score brings it back.
export const RUN_ENDED = `CASE
  WHEN (SELECT count(*) FROM answers a WHERE a.run_id = runs.id AND (a.status = 'none'
    OR (a.status = 'done' AND EXISTS (SELECT 1 FROM scores s WHERE s.answer_id = a.id AND s.status = 'done')))) * 2 >= runs.total THEN 'complete'
  WHEN EXISTS (SELECT 1 FROM answers a WHERE a.run_id = runs.id AND a.status = 'cancelled') THEN 'cancelled'
  ELSE 'failed' END`;

// A run moves from running to failed only once, so a failed run is emailed to Anthony once.
export async function completeRuns(env) {
  const { results } = await db(env)
    .prepare(`UPDATE runs SET status = ${RUN_ENDED}, completed_at = ?
      WHERE status = 'running' AND NOT EXISTS (SELECT 1 FROM answers a WHERE a.run_id = runs.id AND a.status IN ('pending', 'working'))
        AND NOT EXISTS (SELECT 1 FROM scores s WHERE s.run_id = runs.id AND s.status IN ('pending', 'scoring'))
      RETURNING id, brand_id, engine, status, started_at, total`)
    .bind(now())
    .all();
  await notifyFailed(env, results);
}

export async function runProgress(env, runId) {
  const row = await db(env)
    .prepare(`SELECT r.id, r.engine, r.status, r.total, r.started_at, r.completed_at,
      sum(a.status IN ('done', 'none')) AS done, sum(a.status = 'failed') AS failed, sum(a.status = 'cancelled') AS cancelled,
      sum(a.status IN ('pending', 'working')) AS waiting,
      (SELECT count(*) FROM scores s WHERE s.run_id = r.id AND s.status IN ('pending', 'scoring')) AS scoring
      FROM runs r LEFT JOIN answers a ON a.run_id = r.id WHERE r.id = ? GROUP BY r.id`)
    .bind(runId)
    .first();
  return row;
}

// Stops a run: answers not yet asked are cancelled, and so are any stuck mid-ask for over two
// minutes (a request cut off before it answered); one being asked right now still finishes.
export async function stopRun(env, runId) {
  const stuck = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  await db(env)
    .prepare(`UPDATE answers SET status = 'cancelled' WHERE run_id = ? AND (status = 'pending' OR (status = 'working' AND claimed_at < ?))`)
    .bind(runId, stuck)
    .run();
  await completeRuns(env);
}

// Queues every answer in a run to be scored again from its saved text.
export async function rescoreRun(env, runId) {
  const r = await db(env).prepare(`UPDATE scores SET status = 'pending', tries = 0 WHERE run_id = ?`).bind(runId).run();
  // A run that failed only because it was scored by rule only comes back once it is scored again.
  await db(env).prepare(`UPDATE runs SET status = 'running', completed_at = NULL WHERE id = ? AND status IN ('complete', 'failed')`).bind(runId).run();
  return r.meta?.changes || 0;
}

/* ---------- The cron ---------- */

const TZ = 'Europe/London';

// The UK date, weekday (0 Sunday to 6 Saturday), hour and ISO week of a moment.
export function ukClock(date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return { day, weekday, hour: Number(parts.hour), week: isoWeek(day) };
}

export function isoWeek(day) {
  const d = new Date(`${day}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // Monday 0
  d.setUTCDate(d.getUTCDate() - dow + 3); // the Thursday of this week decides the year
  const year = d.getUTCFullYear();
  const week = Math.ceil(((d - Date.UTC(year, 0, 1, 12)) / 864e5 + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

// Each assistant's answers in parallel, each in an invocation of its own. On Workers Free one
// invocation may make 50 subrequests, so one batch of 4 a minute took over two hours for a whole
// issue; the worker calling itself (the SELF service binding) gives every assistant its own batch
// and its own limits, so an issue takes about 15 to 20 minutes. The calls are signed with a key
// only the worker has. Without the binding or a key, it falls back to one batch.
const internalKey = (env) => String(env.INSIGHTS_INTERNAL_KEY || env.DOCS_SECRET || '');
export const engineBatch = (env) => Math.min(8, Math.max(1, Number(env.INSIGHTS_ENGINE_BATCH) || 6));
export async function internalSig(env, engine, minute) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(internalKey(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`insights-batch:${engine}:${minute}`));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function internalOk(env, engine, sig) {
  if (!internalKey(env) || typeof sig !== 'string') return false;
  const m = Math.floor(Date.now() / 60000);
  for (const minute of [m, m - 1]) if ((await internalSig(env, engine, minute)) === sig) return true;
  return false;
}
export async function workBatches(env) {
  if (!env.SELF?.fetch || !internalKey(env)) return processBatch(env);
  const stale = new Date(Date.now() - STALE_MS).toISOString();
  const { results } = await db(env)
    .prepare(`SELECT engine, count(*) AS n FROM answers WHERE status = 'pending' OR (status = 'working' AND claimed_at < ?) GROUP BY engine`)
    .bind(stale)
    .all();
  const minute = Math.floor(Date.now() / 60000);
  const parts = await Promise.all(
    results.slice(0, 8).map(async ({ engine }) => {
      try {
        const res = await env.SELF.fetch(new Request(`https://${env.INSIGHTS_HOST || 'insights.anthonyis.uk'}/internal/batch?engine=${encodeURIComponent(engine)}`, {
          method: 'POST',
          headers: { 'x-insights-internal': await internalSig(env, engine, minute) },
        }));
        return res.ok ? res.json() : { engine, error: res.status };
      } catch (e) {
        return { engine, error: e.message };
      }
    }),
  );
  // Scoring that needs doing again, and anything the parallel batches couldn't reach, here.
  const own = await processBatch(env, { limit: 2 });
  return { parallel: parts, ...own, claimed: own.claimed + parts.reduce((t, p) => t + (p.claimed || 0), 0) };
}

// A brand's scheduled run is due on its weekday when there's none this week and none in the last
// run_every weeks (less a day, so the same weekday comes round). Binds: the ISO week, then now.
const NOT_RUN = `NOT EXISTS (SELECT 1 FROM runs r WHERE r.brand_id = b.id AND r.kind = 'weekly'
  AND (r.week = ? OR r.started_at > strftime('%Y-%m-%dT%H:%M:%fZ', ?, '-' || (max(1, coalesce(b.run_every, 1)) * 7 - 1) || ' days')))`;

export async function cron(env, when = new Date()) {
  const d = db(env);
  const clock = ukClock(when);
  const at = when.toISOString();
  const hourOk = clock.hour >= (Number(env.INSIGHTS_RUN_HOUR) || 6);
  // One query decides whether there is anything to do.
  const s = await d
    .prepare(`SELECT
      (SELECT count(*) FROM answers WHERE status = 'pending' OR status = 'working') AS answers,
      (SELECT count(*) FROM scores WHERE (status IN ('pending', 'partial') AND tries < ?) OR status = 'scoring') AS scores,
      (SELECT count(*) FROM brands b WHERE b.active = 1 AND b.run_weekday = ? AND ? = 1 AND ${NOT_RUN}) AS due`)
    .bind(MAX_TRIES, clock.weekday, hourOk ? 1 : 0, clock.week, at)
    .first();
  const out = { started: [], batch: null };
  if (s.due) {
    const { results } = await d
      .prepare(`SELECT * FROM brands b WHERE b.active = 1 AND b.run_weekday = ? AND ${NOT_RUN}`)
      .bind(clock.weekday, clock.week, at)
      .all();
    for (const b of results) {
      try {
        const brand = brandOf(b);
        out.started.push(await startRuns(env, brand, { kind: 'weekly', week: clock.week }));
        (out.brands ||= []).push(brand);
        // A fresh phone screenshot of the homepage with each weekly run.
        if (homepageOf(brand)) await takeScreen(env, brand).catch((e) => console.error('[insights] screenshot', brand.slug, e.message));
        // And the cover image for the Overview, the first time.
        if (!(await coverInfo(env, brand.id))) await fetchCover(env, brand).catch((e) => console.error('[insights] cover', brand.slug, e.message));
      } catch (e) {
        console.error('[insights] weekly run', b.slug, e.message);
      }
    }
  }
  if (s.answers || s.scores || out.started.length) out.batch = await workBatches(env);
  // Clarity: once an hour from 7am UK, a snapshot for each brand that has a token and none saved
  // for yesterday. Two of Clarity's 10 calls a day; a failure is tried again the next hour.
  if (clock.hour >= 7 && when.getUTCMinutes() === 0) {
    out.clarity = [];
    for (const b of await clarityDue(env, clock.day)) {
      const brand = brandOf(b);
      if (!clarityReady(env, brand)) continue;
      try {
        out.clarity.push((await snapshot(env, brand, clock.day)).day);
      } catch (e) {
        console.error('[insights] clarity', brand.slug, e.message);
      }
    }
  }
  return out;
}
