// The Overview's headline and standfirst, written fresh for each issue.
//
// An issue is the latest finished AI run plus the latest GA4 audit, so a new run or a new audit
// gets a new draft. The model sees only the facts listed here, in plain words, and is asked to lead
// with the strongest real result and put any drop in the standfirst. Its draft is checked before it
// is kept: every number in it must appear in the facts, and dashes are taken out. Anything that fails,
// or no OpenAI key, falls back to the rule-written title and lede. Anthony can rewrite the draft on
// the Overview, and his words are kept for that issue.

import { openaiCall } from './engine.js';
import { DEFAULT_SCORER_MODEL } from './score.js';
import { db, now } from './db.js';
import { countingNote } from './audit.js';
import { coverTitle, overviewHeadline } from './overview.js';

export const headlineKey = (o) => `${o.run?.id || 0}:${o.audit?.id || 0}`;

const ord = (n) => {
  const v = Math.abs(n) % 100;
  return `${n}${(v >= 11 && v <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[v % 10] || 'th')}`;
};
const n1 = (v) => (v == null ? null : Math.round(v * 10) / 10);

// The facts the writer may use, one per line. Numbers are written as they may appear.
export function headlineFacts(o) {
  const f = [];
  const name = o.brand.name;
  f.push(`Business: ${name}${o.x?.goal?.shop ? ', an online shop (sales are orders)' : ' (sales are enquiries)'}.`);
  if (o.ai) {
    const { me, place, field, prevPlace, rivals, n } = o.ai;
    const leader = rivals[0];
    f.push(`ChatGPT: asked ${n} questions a customer might ask. ${name} was named in ${me.rate}% of answers${me.before?.rate != null ? ` (the issue before: ${me.before.rate}%)` : ''}.`);
    // A changed question list: the two issues only compare on the questions asked in both.
    const s = o.ai.same;
    if (s && s.now != null && s.before != null) f.push(`The list of questions changed since the issue before, so this issue's ${me.rate}% must never be compared with the issue before. On the ${s.questions} questions asked in both issues, ${name} was named in ${s.now}% of answers this issue and ${s.before}% the issue before. If you mention a change in how often ChatGPT names ${name}, use only those two figures and say it is on the questions asked both times.`);
    else if (s) f.push(`The list of questions changed since the issue before, so how often ChatGPT names ${name} cannot be compared with the issue before. Do not say it rose or fell.`);
    const tied = o.ai.tied || [];
    if (me.answers) f.push(`Against ${field} businesses ChatGPT named, ${name} came ${tied.length ? 'joint ' : ''}${ord(place)} of ${field} (place ${place}${tied.length ? `, level with ${tied.map((t) => t.name).join(', ')}` : ''})${prevPlace ? ` (the issue before: ${ord(prevPlace)}, place ${prevPlace})` : ''}.${place > 1 && leader ? ` ${leader.name} came 1st, named in ${leader.rate}%.` : ''}`);
    if (place === 1 && me.answers && !tied.length) f.push(`${name} is named more often than any other business by ChatGPT.`);
    if (place === 1 && tied.length) f.push(`${name} is joint first, not first alone: never say it leads or is named most without saying it is level with ${tied.map((t) => t.name).join(', ')}.`);
  }
  if (o.pageOne) {
    const { now: p1, before, top3 } = o.pageOne;
    f.push(`Google: on page one for ${p1} UK searches${before != null ? ` (the period before: ${before})` : ''}, ${top3} of them in the top three.`);
    const firsts = (o.positions?.top || []).filter((r) => r.position <= 1.5).slice(0, 3);
    for (const r of firsts) f.push(`Google: first for "${r.query}" (average position ${n1(r.position)}).`);
    for (const r of (o.positions?.up || []).slice(0, 2)) f.push(`Google: "${r.query}" rose from position ${n1(r.before)} to ${n1(r.now)}.`);
    for (const r of (o.positions?.down || []).slice(0, 2)) f.push(`Google: "${r.query}" fell from position ${n1(r.before)} to ${n1(r.now)}.`);
  }
  if (o.x) {
    const t = o.x.totals;
    const noun = o.x.goal?.shop ? 'orders' : 'enquiries';
    const g = o.google?.conv || 0;
    const a = o.x.ai?.now?.conv || 0;
    if (t.now?.conv != null) f.push(`Website: ${t.now.conv} ${noun} in total${t.before?.conv != null ? ` (the period before: ${t.before.conv})` : ''}; ${g + a} came from Google search and AI assistants${o.google?.before?.conv != null || o.x.ai?.before?.conv != null ? ` (the period before: ${(o.google?.before?.conv || 0) + (o.x.ai?.before?.conv || 0)})` : ''}.`);
    if (t.now?.sessions != null) f.push(`Website: ${t.now.sessions} visits${t.before?.sessions != null ? ` (the period before: ${t.before.sessions})` : ''}.`);
    if (o.x.counting) f.push(`${countingNote(o.x)} Do not say visits or ${noun} rose or fell against the period before.`);
    if (o.x.check?.rating === 'unreliable') f.push('Warning: the analytics data has serious problems, so treat visits and sales as rough.');
  }
  return f;
}

const INSTRUCTIONS = `You write the headline and standfirst for the cover of a search and discovery report. A freelance Shopify designer sends it to a client each month. It says how people find the client's business on Google and in AI answers such as ChatGPT, and whether they buy.

Rules:
- Use only the facts given. Never add a number, name or claim that is not in them.
- Lead the headline with the strongest real result, above all being first or top of something. If something fell, say so plainly in the standfirst, not the headline. If nothing improved and nothing is a lead, say so plainly in the headline.
- Headline: 4 to 10 words, sentence case, no full stop, no colon. Specific, not generic: name what they lead, gained or lost.
- Standfirst: two short sentences, under 45 words, speaking to the client as "you". The first backs up the headline with a number. The second gives the balance: the drop, or what to watch.
- Write places as figures, as the facts do: 1st, 2nd, 3rd, never first, second or third.
- British English. Plain, confident, calm. No dashes of any kind, no exclamation marks, no hype words such as incredible, skyrocket, soar, huge or massive.`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['headline', 'standfirst'],
  properties: { headline: { type: 'string' }, standfirst: { type: 'string' } },
};

const digits = (s) => String(s).match(/\d[\d,]*(?:\.\d+)?/g)?.map((x) => x.replace(/,/g, '')) || [];
const undash = (s) => String(s || '').replace(/\s*[—–]\s*/g, ', ').replace(/\s+-\s+/g, ', ').replace(/\s+/g, ' ').trim();

// A draft passes when it has both parts, sensible lengths, and no number that isn't in the facts.
export function checkDraft(raw, facts) {
  const title = undash(raw?.headline).replace(/[.:!]+$/, '');
  const standfirst = undash(raw?.standfirst);
  if (!title || !standfirst) return { ok: false, why: 'empty' };
  if (title.length > 90 || standfirst.length > 360) return { ok: false, why: 'too long' };
  const allowed = new Set(digits(facts.join(' ')));
  const extra = [...digits(title), ...digits(standfirst)].filter((d) => !allowed.has(d));
  if (extra.length) return { ok: false, why: `numbers not in the facts: ${extra.join(', ')}` };
  return { ok: true, title, standfirst };
}

function fakeDraft(o) {
  return { headline: coverTitle(o), standfirst: overviewHeadline(o) };
}

async function writeDraft(env, o, facts) {
  if (env.INSIGHTS_FAKE_AI === '1') return { raw: fakeDraft(o), model: 'fake-writer' };
  if (!env.OPENAI_API_KEY) return null;
  const model = env.INSIGHTS_WRITER_MODEL || DEFAULT_SCORER_MODEL;
  const res = await openaiCall(env, {
    model,
    instructions: INSTRUCTIONS,
    input: `Facts for this issue:\n${facts.map((l) => `- ${l}`).join('\n')}`,
    reasoning: { effort: 'medium' },
    text: { format: { type: 'json_schema', name: 'cover', strict: true, schema: SCHEMA } },
    store: false,
  });
  let text = '';
  for (const item of res.output || []) {
    if (item.type !== 'message') continue;
    for (const part of item.content || []) if (part.type === 'output_text') text += part.text || '';
  }
  return { raw: JSON.parse(text), model: String(res.model || model).slice(0, 80) };
}

const rules = (o) => ({ title: coverTitle(o), standfirst: overviewHeadline(o), source: 'rules', key: headlineKey(o) });

// The issue's headline: the saved one, else a new draft (saved), else the rules.
export async function headlineFor(env, o, { fresh = false } = {}) {
  if (!o.ai && !o.x) return rules(o);
  const key = headlineKey(o);
  const d = db(env);
  if (!fresh) {
    const row = await d.prepare(`SELECT title, standfirst, source FROM headlines WHERE brand_id = ? AND ikey = ?`).bind(o.brand.id, key).first();
    if (row) return { ...row, key };
  }
  const facts = headlineFacts(o);
  try {
    const w = await writeDraft(env, o, facts);
    if (!w) return rules(o);
    const c = checkDraft(w.raw, facts);
    if (!c.ok) {
      console.error('[insights] headline draft refused:', c.why);
      return rules(o);
    }
    await saveHeadline(env, o.brand.id, key, { title: c.title, standfirst: c.standfirst, source: 'ai', model: w.model });
    return { title: c.title, standfirst: c.standfirst, source: 'ai', key };
  } catch (e) {
    console.error('[insights] headline', e.message);
    return rules(o);
  }
}

export async function saveHeadline(env, brandId, key, { title, standfirst, source, model = null }) {
  await db(env)
    .prepare(`INSERT INTO headlines (brand_id, ikey, title, standfirst, source, model, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(brand_id, ikey) DO UPDATE SET title = excluded.title, standfirst = excluded.standfirst, source = excluded.source, model = excluded.model, created_at = excluded.created_at`)
    .bind(brandId, key, title, standfirst, source, model, now())
    .run();
}
