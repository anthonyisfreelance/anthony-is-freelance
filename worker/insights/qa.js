// QA notes: the comment tool (public/feedback.js) on every page Anthony opens while logged in, in private mode. Press C,
// click anything, type. The note is kept in the insights database, never on GitHub, because these
// pages show client data. /admin/qa/ lists them all; a download hands them to Claude.
import { esc, fmtDateTime, masthead, eyebrow, topBar, backLink } from '../docs/shared.js';
import { db, now } from './db.js';

export const QA_API = '/admin/qa-api';
// Added to the end of every page Anthony opens while logged in (index.js withQa). The tool posts to QA_API.
export const QA_TAG = `<script data-qa>window.__aifFeedbackLogin = true; window.__aifFeedbackApi = '${QA_API}';</script><script data-qa src="/feedback.js" defer></script>`;

const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const num = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v) * 1000) / 1000 : 0);
const parse = (t) => {
  try {
    return JSON.parse(t || '{}');
  } catch {
    return {};
  }
};
// The client a page belongs to, from its address.
const slugOf = (path) => (path.match(/^\/admin\/brands\/([a-z0-9-]+)\//) || [])[1] || '';
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export async function qaNotes(env, { open = false, slug = null } = {}) {
  const where = [open ? `status = 'open'` : '', slug !== null ? 'brand_slug = ?' : ''].filter(Boolean);
  const { results } = await db(env)
    .prepare(`SELECT * FROM qa_notes ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY status = 'open' DESC, created_at DESC LIMIT 1000`)
    .bind(...(slug !== null ? [slug] : []))
    .all();
  return results.map((r) => ({ ...r, target: parse(r.target) }));
}

// The tool's API, logged in already (index.js checks the session and, for changes, the Origin).
// GET: open notes, in the shape the tool reads. POST: a new note. PATCH /<id>: done.
export async function qaApi(request, env, parts) {
  if (request.method === 'GET') {
    const items = (await qaNotes(env, { open: true })).map((n) => ({
      number: n.id,
      comment: n.text,
      path: n.path,
      selector: n.target.selector || '',
      text: n.target.text || '',
      tag: n.target.tag || '',
      ox: n.target.ox || 0,
      oy: n.target.oy || 0,
      vw: n.target.vw || 0,
      replies: 0,
      url: `/admin/qa/#n${n.id}`,
      created: n.created_at,
    }));
    return json({ items });
  }
  if (request.method === 'POST' && parts.length === 1) {
    const d = await request.json().catch(() => null);
    const text = clip(d?.comment, 4000);
    const path = clip(d?.path, 300);
    if (!text || !path.startsWith('/admin/')) return json({ error: 'A note and a page are needed.' }, 400);
    const target = {
      selector: clip(d.selector, 1000),
      text: clip(d.text, 200),
      tag: clip(d.tag, 20),
      classes: clip(d.classes, 200),
      section: clip(d.section, 200),
      url: clip(d.url, 600),
      ox: num(d.ox),
      oy: num(d.oy),
      vw: num(d.vw),
      vh: num(d.vh),
      ua: clip(d.ua, 300),
    };
    const row = await db(env)
      .prepare(`INSERT INTO qa_notes (path, brand_slug, target, text, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id`)
      .bind(path, slugOf(path), JSON.stringify(target), text, now())
      .first();
    return json({ number: row.id });
  }
  const id = Number(parts[1]) || 0;
  if (request.method === 'PATCH' && parts.length === 2 && id) {
    await qaSet(env, id, 'done');
    return json({ ok: true });
  }
  return json({ error: 'Not found' }, 404);
}

export async function qaSet(env, id, status) {
  await db(env)
    .prepare(`UPDATE qa_notes SET status = ?, done_at = ? WHERE id = ?`)
    .bind(status === 'done' ? 'done' : 'open', status === 'done' ? now() : null, id)
    .run();
}

// The list: open notes first, by page, each with where it is and a Done button.
export function qaPage({ base, notes, shell }) {
  const open = notes.filter((n) => n.status === 'open');
  const done = notes.filter((n) => n.status !== 'open');
  const row = (n) => `<div class="adm-row qa-row${n.status === 'open' ? '' : ' done'}" id="n${n.id}">
      <div class="c-name"><b>${esc(n.text)}</b><span>#${n.id} · ${esc(fmtDateTime(n.created_at))}${n.target.text ? ` · on “${esc(n.target.text.slice(0, 60))}”` : ''}${n.target.vw ? ` · ${n.target.vw < 1024 ? 'phone' : 'desktop'} layout` : ''}</span></div>
      <div class="c-meta"><a href="${esc(n.path)}">${esc(n.path)}</a>${n.target.section ? `<span>${esc(n.target.section)}</span>` : ''}</div>
      <div class="c-act">${n.status === 'open'
        ? `<button type="button" class="ghost small primary" data-action="qa-done" data-token="${n.id}" data-label="Done" data-wait="Saving…">Done</button>`
        : `<button type="button" class="ghost small" data-action="qa-reopen" data-token="${n.id}" data-label="Reopen" data-wait="Saving…">Reopen</button>`}</div>
    </div>`;
  const body = `
  ${masthead('Insights', 'QA notes')}
  <h1>${eyebrow('Checking the pages')}QA notes</h1>
  <p class="sec-note">On any admin page, press C (or the speech bubble on the right), click the thing to fix and type. Notes stay here, private, never on GitHub. Download them and attach the file to a chat with Claude, or tell Claude to work through them.</p>
  <p class="btn-row"><a class="ghost" href="/admin/qa/export/" download>Download QA notes</a></p>
  <section class="sec full"><h2>Open · ${open.length}</h2><div class="adm brand-list"><div>${open.map(row).join('') || '<p class="empty">Nothing open.</p>'}</div></div></section>
  ${done.length ? `<section class="sec full"><h2>Done · ${done.length}</h2><div class="adm brand-list"><div>${done.slice(0, 200).map(row).join('')}</div></div></section>` : ''}`;
  return shell({ base, title: 'Insights: QA notes', body, bar: topBar(backLink('/admin/', 'Clients')) });
}

export const QA_CSS = `
.qa-row.done b { font-weight: 400; color: var(--muted); text-decoration: line-through; }
.qa-row .c-name b { white-space: pre-wrap; text-transform: none; font-size: 18px; }
`;

export function qaExport(notes, day) {
  return new Response(JSON.stringify({ exported_at: new Date().toISOString(), about: 'QA notes left on the insights admin pages. path is the page; target says where on it (the element\'s text, tag and section); vw is the screen width it was left at.', notes }, null, 1), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="insights-qa-notes-${day}.json"`, 'cache-control': 'no-store' },
  });
}
