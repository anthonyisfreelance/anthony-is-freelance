// Two things Anthony keeps by hand for each client, both shown on the Overview:
// - the work log: dated lines of what was done, so a report can say "Since last issue";
// - the goal: one target agreed with the client, measured by one of the Overview's own numbers.
// Neither is worked out by a model. The goal's "now" always comes from the saved data.
import { esc, fmtDate } from '../docs/shared.js';
import { db, now } from './db.js';

const clip = (v, n) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(v));

export const SINCE_DAYS = 35;

export async function workLog(env, brandId, limit = 60) {
  const { results } = await db(env).prepare(`SELECT id, done_on, text FROM work_log WHERE brand_id = ? ORDER BY done_on DESC, id DESC LIMIT ?`).bind(brandId, limit).all();
  return results || [];
}

export async function addWork(env, brand, f, today) {
  const text = clip(f.text, 200);
  if (!text) return { ok: false, error: 'Say what was done.' };
  const day = isDay(f.done_on) ? f.done_on : today;
  if (day > today) return { ok: false, error: 'The date is in the future.' };
  await db(env).prepare(`INSERT INTO work_log (brand_id, done_on, text, created_at) VALUES (?, ?, ?, ?)`).bind(brand.id, day, text, now()).run();
  return { ok: true };
}

export async function deleteWork(env, brand, id) {
  await db(env).prepare(`DELETE FROM work_log WHERE id = ? AND brand_id = ?`).bind(Number(id) || 0, brand.id).run();
}

// What the goal can be measured by: the Overview's own numbers, so "now" is never typed in.
export const GOAL_METRICS = { named: 'Named by ChatGPT (% of answers)', pageone: 'Searches on Google page one', found: 'Orders or enquiries from search and AI' };

export function cleanGoal(f) {
  const n = (v, max) => {
    const x = Number(String(v ?? '').replace(/[%,£\s]/g, ''));
    return String(v ?? '').trim() !== '' && Number.isFinite(x) && x >= 0 && x <= max ? Math.round(x) : null;
  };
  const metric = GOAL_METRICS[f.goal_metric] ? f.goal_metric : '';
  const max = metric === 'named' ? 100 : 10000000;
  return {
    goal_text: clip(f.goal_text, 140),
    goal_metric: metric,
    goal_target: metric ? n(f.goal_target, max) : null,
    goal_by: isDay(f.goal_by) ? f.goal_by : '',
    goal_start: metric ? n(f.goal_start, max) : null,
    goal_start_on: isDay(f.goal_start_on) ? f.goal_start_on : '',
  };
}

export async function saveGoal(env, brand, f) {
  const g = cleanGoal(f);
  if (g.goal_metric && g.goal_target == null) return { ok: false, error: 'Give the target as a number.' };
  await db(env).prepare(`UPDATE brands SET goal_text = ?, goal_metric = ?, goal_target = ?, goal_by = ?, goal_start = ?, goal_start_on = ?, updated_at = ? WHERE id = ?`)
    .bind(g.goal_text, g.goal_metric, g.goal_target, g.goal_by, g.goal_start, g.goal_start_on, now(), brand.id).run();
  return { ok: true };
}

// Settings: the goal, then the work log.
export function workSettings(b, work = [], today = '') {
  const opt = (k, l) => `<option value="${k}"${(b.goal_metric || '') === k ? ' selected' : ''}>${esc(l)}</option>`;
  const v = (x) => (x == null ? '' : esc(String(x)));
  return `<section class="sec full" id="goal"><h2>The goal</h2>
    <p class="sec-note">One target agreed with ${esc(b.name)}, shown near the top of their Overview with where they started and where they are now. "Now" always comes from the latest run or audit. Leave "Measured by" empty to show no goal.</p>
    <form class="form" data-save="goal-save" data-token="${esc(b.slug)}">
      <label class="wide"><span>The goal, in words</span><input name="goal_text" maxlength="140" placeholder="Be named in half of ChatGPT's answers by spring" value="${esc(b.goal_text || '')}"></label>
      <label><span>Measured by</span><select name="goal_metric"><option value="">No goal</option>${Object.entries(GOAL_METRICS).map(([k, l]) => opt(k, l)).join('')}</select></label>
      <label><span>Target</span><input name="goal_target" inputmode="numeric" maxlength="9" value="${v(b.goal_target)}"></label>
      <label><span>By</span><input type="date" name="goal_by" value="${esc(b.goal_by || '')}"></label>
      <label><span>Started at</span><input name="goal_start" inputmode="numeric" maxlength="9" placeholder="The number at the first audit" value="${v(b.goal_start)}"></label>
      <label><span>Started on</span><input type="date" name="goal_start_on" value="${esc(b.goal_start_on || '')}"></label>
      <div class="wide"><button type="submit" class="btn">Save the goal</button></div>
      <p class="status wide" role="status" hidden></p>
    </form></section>
  <section class="sec full" id="work"><h2>Work done</h2>
    <p class="sec-note">One line for each thing done for ${esc(b.name)}, with its date. Lines from the last ${SINCE_DAYS} days show on their Overview as "Since last issue", with anything marked fixed on Site checks.</p>
    <form class="form" data-save="work-add" data-token="${esc(b.slug)}">
      <label><span>Date</span><input type="date" name="done_on" value="${esc(today)}"></label>
      <label class="wide"><span>What was done</span><input name="text" maxlength="200" placeholder="Rewrote the delivery page so it answers costs and times" required></label>
      <div class="wide"><button type="submit" class="btn">Add</button></div>
      <p class="status wide" role="status" hidden></p>
    </form>
    ${work.length ? `<div class="adm brand-list"><div>${work.map((w) => `<div class="adm-row"><div class="c-name"><b>${esc(w.text)}</b></div><div class="c-meta">${esc(fmtDate(w.done_on, 'long'))}</div><div class="c-act"><button type="button" class="ghost small" data-action="work-delete" data-token="${esc(b.slug)}:${w.id}" data-label="Remove" data-confirm="Remove this line?" data-wait="Removing…">Remove</button></div></div>`).join('')}</div></div>` : '<p class="empty">Nothing logged yet.</p>'}
  </section>`;
}
