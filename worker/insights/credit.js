// Credit and keys (credit.js): what Anthony needs to know before, or as soon as, a run fails for
// want of money or a key. Shown at the top of the start screen (only when something is wrong) and
// of the Runs page.
//
//   - An assistant whose newest run failed because the account is out of credit, or the key or
//     login was refused, is named, with the reason the provider gave.
//   - Answers scored by rule only in the last day, because the scoring model couldn't be paid for.
//   - DataForSEO's balance, read from its API, with a warning when it is low. OpenAI and Gemini
//     don't give a prepaid balance to an API key, so the page can't show theirs; their own
//     auto top-up is the way never to run out.

import { esc, fmtDateTime } from '../docs/shared.js';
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
  const tip = full ? '<p class="sec-note">OpenAI and Gemini don’t give their balance to the platform, so it can’t be shown here. Turn on automatic top-up on each (OpenAI: Billing, auto recharge. Gemini: AI Studio, Billing, auto-reload), with a monthly limit, and they won’t run dry.</p>' : '';
  return `${lines.length ? `<div class="runs-notes credit">${lines.join('')}</div>` : ''}${tip}`;
}
