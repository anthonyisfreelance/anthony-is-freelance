// Credit and keys (credit.js): what Anthony needs to know before, or as soon as, a run fails for
// want of money or a key. Shown at the top of the start screen (only when something is wrong) and
// of the Runs page, and emailed to Anthony (only him) the moment a run fails.
//
// The reason never reaches a client: their pages say only that an answer failed.
//
//   - An assistant whose newest run failed because the account is out of credit, or the key or
//     login was refused, is named, with the reason the provider gave.
//   - Answers scored by rule only in the last day, because the scoring model couldn't be paid for.
//   - DataForSEO's balance, read from its API, with a warning when it is low. OpenAI and Gemini
//     don't give a prepaid balance to an API key, so the page can't show theirs; their own
//     auto top-up is the way never to run out.

import { esc, fmtDateTime, COMPANY } from '../docs/shared.js';
import { resend } from '../docs/mail.js';
import { db } from './db.js';
import { engineName } from './engine.js';

const NEEDS_YOU = /credit|spending limit|billing|did not accept|is not set|login/i;
export const LOW_USD = 5;
const DFS_USER = 'https://api.dataforseo.com/v3/appendix/user_data';

// DataForSEO's reply to "who am I": the money left, in dollars, or null when it isn't there.
export function balanceOf(json) {
  const m = json?.tasks?.[0]?.result?.[0]?.money;
  const n = Number(m?.balance);
  return m && Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

// Asked at most every ten minutes per worker instance, and never allowed to hold a page up.
let seen = { at: 0, value: null };
async function dataforseoBalance(env) {
  if (!env.DATAFORSEO_LOGIN || !env.DATAFORSEO_PASSWORD || env.INSIGHTS_FAKE_GOOGLE_AI === '1') return null;
  if (Date.now() - seen.at < 10 * 60 * 1000) return seen.value;
  let value = null;
  try {
    const res = await fetch(env.DATAFORSEO_USER_URL || DFS_USER, {
      headers: { authorization: `Basic ${btoa(`${env.DATAFORSEO_LOGIN}:${env.DATAFORSEO_PASSWORD}`)}` },
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) value = balanceOf(await res.json());
  } catch {}
  seen = { at: Date.now(), value };
  return value;
}

// What's wrong, from the saved runs: [{ who, text }].
export async function troubleOf(env) {
  const d = db(env);
  const since = new Date(Date.now() - 86400000).toISOString();
  const [{ results: runs }, score] = await Promise.all([
    d.prepare(`SELECT r.engine, r.started_at,
        (SELECT a.error FROM answers a WHERE a.run_id = r.id AND a.status = 'failed' GROUP BY a.error ORDER BY count(*) DESC LIMIT 1) AS why
      FROM runs r WHERE r.status = 'failed' AND r.id IN (SELECT max(id) FROM runs GROUP BY engine)`).all(),
    d.prepare(`SELECT error, count(*) AS n FROM scores WHERE status = 'partial' AND scored_at > ? AND error IS NOT NULL GROUP BY error ORDER BY n DESC LIMIT 1`).bind(since).first(),
  ]);
  const out = (runs || [])
    .filter((r) => NEEDS_YOU.test(r.why || ''))
    .map((r) => ({ who: engineName(r.engine), text: `${String(r.why).replace(/\.$/, '')}. Its run of ${fmtDateTime(r.started_at)} failed. Put that right, then press Run.` }));
  if (score && NEEDS_YOU.test(score.error || '')) out.push({ who: 'Scoring', text: `${score.n} ${score.n === 1 ? 'answer was' : 'answers were'} scored by rule only in the last day: ${String(score.error).replace(/\.$/, '')}. Put that right, then press Re-score.` });
  return out;
}

// The block for a page. full: the Runs page, which also shows the balance when all is well.
export async function creditBlock(env, { full = false } = {}) {
  const [trouble, balance] = await Promise.all([troubleOf(env).catch(() => []), dataforseoBalance(env)]);
  const lines = trouble.map((t) => `<p class="aio-note"><b>${esc(t.who)}:</b> ${esc(t.text)}</p>`);
  if (balance != null && (full || balance < LOW_USD)) {
    lines.push(`<p class="aio-note"><b>DataForSEO:</b> $${balance.toFixed(2)} left${balance < LOW_USD ? '. Low: one client’s weekly Google AI Mode and AI Overviews runs use about 50 cents. Top up at app.dataforseo.com' : ''}.</p>`);
  }
  const tip = full ? '<p class="sec-note">OpenAI, Gemini, Anthropic and Perplexity don’t give their balance to the platform, so it can’t be shown here. Turn on automatic top-up on each (OpenAI: Billing, auto recharge. Gemini: AI Studio, Billing, auto-reload. Anthropic: Claude Console, Billing, auto-reload. Perplexity: API settings, auto top-up), with a monthly limit, and they won’t run dry.</p>' : '';
  return `${lines.length ? `<div class="runs-notes credit">${lines.join('')}</div>` : ''}${tip}`;
}

/* ---------- The email when a run fails ---------- */

// One email per failed run, to Anthony only, from the same Resend account as the login codes.
// runs: rows from completeRuns, with the reason given most and how many answers came back.
// partial: answers that came back but were scored by rule only, which no page counts either.
export function failEmail({ brand, run, why, done, partial = { n: 0, why: '' }, base }) {
  const who = engineName(run.engine);
  const link = `${base}/admin/brands/${brand.slug}/runs/`;
  const scoring = partial.n > 0 && done - partial.n < run.total / 2 && done >= run.total / 2;
  const reason = (scoring ? partial.why : why) || why || partial.why;
  const money = NEEDS_YOU.test(reason || '');
  const text = [
    scoring
      ? `The ${who} run for ${brand.name}, started ${fmtDateTime(run.started_at)}, got ${done} of ${run.total} answers, but ${partial.n} could only be scored by rule, so no page uses it. The pages stay on the last good run.`
      : `The ${who} run for ${brand.name}, started ${fmtDateTime(run.started_at)}, got ${done} of ${run.total} answers, so no page uses it. The pages stay on the last good run.`,
    '',
    `Reason: ${reason || 'no reason was given'}`,
    '',
    scoring ? 'Put that right, then press Re-score on the Runs page:' : money ? 'Put that right, then press Run on the Runs page:' : 'Look at the Runs page, then press Run when it is sorted:',
    link,
    '',
    `${brand.name} sees only that answers failed, never the reason.`,
  ].join('\n');
  return { subject: `Insights: the ${who} run for ${brand.name} failed`, text };
}

export async function notifyFailed(env, runs) {
  const failed = (runs || []).filter((r) => r.status === 'failed');
  if (!failed.length) return 0;
  const d = db(env);
  const base = `https://${env.INSIGHTS_HOST || 'insights.anthonyis.uk'}`;
  let sent = 0;
  for (const run of failed) {
    try {
      const [brand, why, done, partial] = await Promise.all([
        d.prepare(`SELECT name, slug FROM brands WHERE id = ?`).bind(run.brand_id).first(),
        d.prepare(`SELECT error, count(*) AS n FROM answers WHERE run_id = ? AND status = 'failed' GROUP BY error ORDER BY n DESC LIMIT 1`).bind(run.id).first(),
        d.prepare(`SELECT count(*) AS n FROM answers WHERE run_id = ? AND status IN ('done', 'none')`).bind(run.id).first(),
        d.prepare(`SELECT error AS why, count(*) AS n FROM scores WHERE run_id = ? AND status = 'partial' GROUP BY error ORDER BY n DESC`).bind(run.id).all(),
      ]);
      if (!brand) continue;
      await resend(env, { to: env.ADMIN_EMAIL || COMPANY.email, ...failEmail({ brand, run, why: why?.error || '', done: done?.n || 0, partial: { n: (partial.results || []).reduce((t, p) => t + p.n, 0), why: partial.results?.[0]?.why || '' }, base }) });
      sent++;
    } catch (e) {
      console.error('[insights] run failed email', run.id, e.message);
    }
  }
  return sent;
}
