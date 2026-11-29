// How the AI describes the business, and whether it's right. The descriptions are the scorer's
// short summary of how each answer describes the brand, counted across the run. Whether one is
// right is Anthony's call, checked against what he knows of the client: right, wrong (with what is
// actually true) or not checked yet. Nothing here is scored, and no model judges accuracy.
import { esc, fmtDate } from '../docs/shared.js';
import { db, now } from './db.js';

const clip = (v, n) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
export const descKey = (t) => clip(t, 200).toLowerCase();
const list = (v) => {
  if (Array.isArray(v)) return v;
  try {
    return JSON.parse(v || '[]');
  } catch {
    return [];
  }
};

// The commonest ways the answers describe the brand: [{ text, answers }], most first.
export function describedOf(rows, top = 6) {
  const seen = new Map();
  for (const r of rows) {
    if (r.status !== 'done' || !r.s_status) continue;
    const mine = list(r.recommended).find((x) => x.is_brand && x.description);
    if (!mine) continue;
    const k = descKey(mine.description);
    const e = seen.get(k) || { text: clip(mine.description, 200), answers: 0 };
    e.answers++;
    seen.set(k, e);
  }
  return [...seen.values()].sort((a, b) => b.answers - a.answers || a.text.localeCompare(b.text)).slice(0, top);
}

export async function descChecks(env, brandId) {
  const { results } = await db(env).prepare(`SELECT key, status, note, checked_on FROM desc_checks WHERE brand_id = ?`).bind(brandId).all();
  return new Map((results || []).map((r) => [r.key, r]));
}

export const DESC_STATUS = { right: 'Right', wrong: 'Wrong', '': 'Not checked yet' };

export async function saveDescCheck(env, brand, f, today) {
  const key = descKey(f.text);
  if (!key) return { ok: false, error: 'No description given.' };
  const status = f.status === 'right' || f.status === 'wrong' ? f.status : '';
  const note = clip(f.note, 240);
  if (status === 'wrong' && !note) return { ok: false, error: 'Say what is actually true, so the client can see the difference.' };
  if (!status) await db(env).prepare(`DELETE FROM desc_checks WHERE brand_id = ? AND key = ?`).bind(brand.id, key).run();
  else {
    await db(env)
      .prepare(`INSERT INTO desc_checks (brand_id, key, status, note, checked_on, updated_at) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (brand_id, key) DO UPDATE SET status = excluded.status, note = excluded.note, checked_on = excluded.checked_on, updated_at = excluded.updated_at`)
      .bind(brand.id, key, status, note, today, now()).run();
  }
  return { ok: true };
}

// What was found, in one line a client can repeat.
export function describedLine(items, checks) {
  const st = items.map((i) => checks.get(descKey(i.text))?.status || '');
  const wrong = st.filter((s) => s === 'wrong').length;
  const right = st.filter((s) => s === 'right').length;
  const open = st.length - wrong - right;
  if (!st.length) return '';
  if (!wrong && !right) return 'Not checked yet.';
  return `${wrong ? `${wrong} of ${st.length} ${wrong === 1 ? 'is' : 'are'} wrong` : `Nothing wrong in the ${right} checked`}${wrong && right ? `, ${right} right` : ''}${open ? `, ${open} still to check` : ''}.`;
}

export function describedBlock({ rows, brand, checks = new Map(), who = 'ChatGPT', sample = false }) {
  const items = describedOf(rows);
  if (!items.length) return '';
  const token = sample ? 'SAMPLE' : esc(brand.slug);
  const li = (i) => {
    const c = checks.get(descKey(i.text));
    const status = c?.status || '';
    const tag = status === 'wrong' ? 'Wrong' : status === 'right' ? 'Right' : 'Not checked yet';
    const form = sample ? '' : `<form class="form desc-form" data-save="desc-check" data-token="${token}" data-admin>
        <input type="hidden" name="text" value="${esc(i.text)}">
        <label><span>Is it right?</span><select name="status">${Object.entries(DESC_STATUS).map(([k, l]) => `<option value="${k}"${status === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        <label class="wide"><span>If wrong, what is true</span><input name="note" maxlength="240" value="${esc(c?.note || '')}"></label>
        <div><button type="submit" class="ghost small">Save</button></div><p class="status wide" role="status" hidden></p></form>`;
    return `<li class="${status || 'open'}"><div class="q"><p class="says">“${esc(i.text)}”</p><p class="in">In ${i.answers} ${i.answers === 1 ? 'answer' : 'answers'}</p></div>
      <div class="v"><p class="tag-line"><span class="mark" aria-hidden="true"></span>${tag}${c?.checked_on && status ? `<small>Checked ${esc(fmtDate(c.checked_on))}</small>` : ''}</p>${status === 'wrong' && c.note ? `<p class="true"><b>What's true:</b> ${esc(c.note)}</p>` : ''}</div>${form}</li>`;
  };
  return `<section class="sec full" id="described"><h2>How ${esc(who)} describes you</h2>
    <p class="sec-note">The commonest ways the answers describe ${esc(brand.name)}, in their words, each checked by hand against what's true. ${esc(describedLine(items, checks))}</p>
    <ul class="desc-list">${items.map(li).join('')}</ul></section>`;
}

export const DESCRIBED_CSS = `
.desc-list { list-style: none; margin: 32px 0 0; padding: 0; }
.desc-list > li { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 16px 40px; padding: 24px 0; border-top: 1px solid var(--line); }
.desc-list .says { margin: 0; font: 400 20px/1.4 var(--serif); }
.desc-list .in { margin: 8px 0 0; font: 500 13px/1.3 var(--display); color: var(--muted); }
.desc-list .tag-line { display: flex; align-items: center; gap: 10px; margin: 0; font: 500 15px/1.3 var(--display); }
.desc-list .tag-line small { margin-left: 6px; font: 500 12px/1.3 var(--display); color: var(--muted); }
/* No colours for right and wrong: a ring for unchecked, a dot for right, a solid block for wrong. */
.desc-list .mark { flex: none; width: 10px; height: 10px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--muted); }
.desc-list li.right .mark { background: var(--ink); box-shadow: none; }
.desc-list li.wrong .mark { border-radius: 0; background: var(--ink); box-shadow: none; }
.desc-list li.open .tag-line { color: var(--muted); }
.desc-list .true { margin: 10px 0 0; font: 400 16px/1.45 var(--serif); }
.desc-list .true b { font: 500 14px/1.3 var(--display); }
.desc-form { grid-column: 1 / -1; margin-top: 4px; }
@media (max-width: 700px) { .desc-list > li { grid-template-columns: 1fr; } }
`;
