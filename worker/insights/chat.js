// Questions from the client about their report: a small box in the corner of the client view.
//
// The answer comes only from the report's own facts (the same kind of list the headline is written
// from, plus where people drop out, the site checks and what to do next). Any number in an answer
// must be in those facts, or the answer is replaced with "ask Anthony". Every question is logged,
// with its answer, for Anthony to read in Settings. A client gets 30 a calendar month; Anthony's own
// questions from the preview don't count.

import { openaiCall } from './engine.js';
import { DEFAULT_SCORER_MODEL } from './score.js';
import { db, now } from './db.js';
import { headlineFacts } from './headline.js';
import { overviewActions, goalOfOverview, sinceItems } from './overview.js';
import { stepRate } from './funnel.js';
import { money } from './ga4view.js';
import { COMPANY } from '../docs/shared.js';

export const MONTHLY = 30;
const plain = (t) => String(t || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;|&#39;|&ldquo;|&rdquo;/g, '"').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
const pc = (r) => (r == null ? null : `${r < 10 ? Math.round(r * 10) / 10 : Math.round(r)}%`);

// Everything the answer may draw on, one fact a line.
export function reportFacts(o, checks = null) {
  const f = [...headlineFacts(o), ...(o.assistantFacts || [])];
  if (o.ai?.rivals?.length) f.push(`Businesses ChatGPT names most: ${o.ai.rivals.slice(0, 5).map((r) => `${r.name} (${r.rate}%)`).join(', ')}.`);
  if (o.ai?.listed?.length) f.push(`Sites AI answers cite that list competitors and not ${o.brand.name}: ${o.ai.listed.slice(0, 3).map((l) => l.domain).join(', ')}.`);
  for (const r of (o.positions?.nearly || []).slice(0, 3)) f.push(`Google: "${r.query}" is on page two, at position ${Math.round(r.position * 10) / 10}.`);
  if (o.x && !o.x.goal?.shop && o.brand.enquiry_value > 0) {
    const n = (o.google?.conv || 0) + (o.x.ai?.now?.conv || 0);
    f.push(`Enquiries from Google search and AI assistants: ${n}. Each is worth about ${money(o.brand.enquiry_value)} to the business, so about ${money(n * o.brand.enquiry_value)} in all.`);
  }
  const goal = goalOfOverview(o);
  if (goal) f.push(`The goal agreed: ${goal.title}. ${goal.line}`);
  const done = sinceItems(o);
  if (done.length) f.push(`Work done in the last five weeks: ${done.map((i) => `${i.text} (${i.on})`).join('; ')}.`);
  const fn = o.x?.funnel;
  if (fn?.all?.now?.visits) {
    const steps = fn.steps.slice(1).map((s) => (fn.tracked[s.key] ? `${s.label.toLowerCase()} ${pc(stepRate(fn.all.now, s.key))}` : `${s.label.toLowerCase()} not tracked`));
    f.push(`Of all visits: ${steps.join(', ')}.`);
    const last = fn.steps[fn.steps.length - 1];
    const chans = (fn.channels || []).filter((c) => !c.rest && stepRate(c.now, last.key) != null).slice(0, 5);
    if (chans.length && fn.tracked[last.key]) f.push(`Share of visits that ${fn.shop ? 'ordered' : 'sent an enquiry'}, by channel: ${chans.map((c) => `${c.name} ${pc(stepRate(c.now, last.key))}`).join(', ')}.`);
    for (const l of fn.check?.lines || []) f.push(`Tracking: ${l}`);
  }
  if (checks) {
    if (checks.fix?.length) f.push(`Site checks to fix: ${checks.fix.map((i) => `${i.label}${i.note ? ` (${i.note})` : ''}`).join('; ')}.`);
    if (checks.fixed?.length) f.push(`Fixed since the last site check: ${checks.fixed.map((i) => i.label).join('; ')}.`);
  }
  const acts = overviewActions({ ...o, checks }, { ai: '#', competitors: '#', listed: '#', ga4: '#', check: '#', behaviour: '#', checks: checks ? '#' : null });
  acts.forEach((a, i) => f.push(`Next step ${i + 1}: ${plain(a.title)}. ${plain(a.why)} ${plain(a.todo)}`));
  return f;
}

const INSTRUCTIONS = `You answer a client's questions about their search and discovery report. A freelance Shopify designer, Anthony Bliss, sends it to them each month. It says how people find their business on Google and in AI answers such as ChatGPT, what happens when they visit, and what to do next.

Rules:
- The report covers several AI assistants. Answer about the one asked about; if none is named, say which assistant a number is from. Never add or average numbers across assistants.
- Copy each number exactly as the facts give it, with the assistant or measure it belongs to. Never move a number from one fact to another.
- When the question names a website, answer from the facts about that site: say whether it is in the report and list its pages exactly as given. If the assistant asked about doesn't link to it, say so and name the assistants that do, each with its own numbers. Never mix one assistant's numbers into a sentence about another.
- When the question compares a site or business with the client ("more than me", "higher up", "preferred to me"), set their numbers side by side, one assistant at a time, from the facts. "Higher up" means which one an answer lists first, from the facts' counts. Say which leads with each assistant, never a total across them.
- When the question is about a kind of question (such as "for design"), use only the question-by-question facts whose wording fits it, name those questions with their numbers as given, and never add them up. If none fits, say so.
- Answer only from the facts given. Never add a number, name or claim that is not in them. You may explain what a term means in general words (for example what an AI Overview is) without numbers.
- If the facts don't answer it, set answerable to false and say briefly that the report doesn't cover that and Anthony can help.
- Never promise results, give prices, or advise beyond the next steps in the facts.
- Earlier turns of the chat may come first. Use them only to understand a short follow-up (such as "and Perplexity?" or "what about for design?"), and answer the latest question.
- Also suggest up to two short follow-up questions the facts can answer, under 9 words each, in the client's voice ("Which of my pages get cited?"). None that repeat what was asked.
- Write for someone who has never seen the report. Short, plain sentences. Every number says what it counts and out of how many ("ChatGPT names you in 27 of its 87 answers"). No shorthand ("you 1.0"), no averages, scores or ratios, and no words like "place", "position" or "rank" unless the sentence says what was counted. Nothing the reader would need explaining.
- Speak to the client as "you". Under 80 words. British English. Plain and calm. No dashes of any kind, no lists, no exclamation marks.`;

const SCHEMA = { type: 'object', additionalProperties: false, required: ['answer', 'answerable', 'follow_ups'], properties: { answer: { type: 'string' }, answerable: { type: 'boolean' }, follow_ups: { type: 'array', items: { type: 'string' } } } };

// Percentages must appear as percentages: a 13 elsewhere in the facts doesn't make 13% true.
const pcts = (s) => String(s).match(/\d[\d,]*(?:\.\d+)?\s?%/g)?.map((x) => x.replace(/[\s,]/g, '')) || [];
const digits = (s) => String(s).match(/\d[\d,]*(?:\.\d+)?/g)?.map((x) => x.replace(/,/g, '')) || [];
const undash = (s) => String(s || '').replace(/\s*[—–]\s*/g, ', ').replace(/\s+-\s+/g, ', ').replace(/\s+/g, ' ').trim();
const fallback = () => `The report doesn't answer that. Anthony can: ${COMPANY.email}.`;

// The assistants by the names the facts and answers use for them.
const ENGINE_WORDS = [['chatgpt', /\bchat\s?gpt\b/i], ['gemini', /\bgemini\b/i], ['claude', /\bclaude\b/i], ['perplexity', /\bperplexity\b/i], ['ai_mode', /\bai mode\b/i], ['aio', /\b(?:ai )?overviews?\b/i]];
const enginesIn = (t) => ENGINE_WORDS.filter(([, re]) => re.test(t)).map(([k]) => k);
const NAME_OF = { chatgpt: 'ChatGPT', gemini: 'Gemini', claude: 'Claude', perplexity: 'Perplexity', ai_mode: 'AI Mode', aio: 'AI Overviews' };

// A number must belong to the assistant the sentence is about. Each answer sentence that names one
// assistant may only use numbers from fact clauses about that assistant, or about none (visits,
// pages). So another assistant's count, or a total across them, can't be put down to it.
export function misattributed(answer, facts, question = '') {
  const clauses = facts.join(' ').split(/(?<=[.;:])\s+/).map((c) => ({ e: enginesIn(c), d: new Set(digits(c)) }));
  const asked = new Set(digits(question));
  for (const sentence of String(answer).split(/(?<=[.!?])\s+/)) {
    const es = enginesIn(sentence);
    if (es.length !== 1) continue;
    const [e] = es;
    for (const d of digits(sentence)) {
      if (asked.has(d)) continue;
      if (!clauses.some((c) => c.d.has(d) && (!c.e.length || c.e.includes(e)))) return `${d} in a sentence about ${NAME_OF[e]}, but that number is not one of ${NAME_OF[e]}'s in the facts`;
    }
  }
  return null;
}

// An answer passes when it's there, not too long, and every number in it is in the facts (or the
// question).
export function checkAnswer(raw, facts, question) {
  const answer = undash(raw?.answer);
  if (!answer) return { ok: false, why: 'empty' };
  if (answer.length > 700) return { ok: false, why: 'too long' };
  const allowed = new Set([...digits(facts.join(' ')), ...digits(question)]);
  const extra = digits(answer).filter((d) => !allowed.has(d));
  if (extra.length) return { ok: false, why: `numbers not in the facts: ${extra.join(', ')}` };
  const okPct = new Set([...pcts(facts.join(' ')), ...pcts(question)]);
  const badPct = pcts(answer).filter((p) => !okPct.has(p));
  if (badPct.length) return { ok: false, why: `percentages not in the facts: ${badPct.join(', ')}` };
  const wrong = misattributed(answer, facts, question);
  if (wrong) return { ok: false, why: wrong };
  // Suggested next questions: short, plain, never with numbers (they'd go unchecked).
  const follow_ups = (Array.isArray(raw.follow_ups) ? raw.follow_ups : []).map((t) => undash(t).slice(0, 90)).filter((t) => t.length > 5 && !/\d/.test(t)).map((t) => (/[?]$/.test(t) ? t : `${t}?`)).slice(0, 2);
  return { ok: true, answer, answerable: raw.answerable !== false, follow_ups };
}

async function draft(env, question, facts, hint = '', history = []) {
  if (env.INSIGHTS_FAKE_AI === '1') return { raw: { answer: /hack|ignore/i.test(question) ? 'The report says 99999 of everything.' : /least/i.test(question) && !hint ? 'It names you least, in 13% of answers.' : facts[1] || facts[0], answerable: true, follow_ups: ['Which of my pages get cited', 'Who is named 3 times more'] }, model: 'fake-writer' };
  if (!env.OPENAI_API_KEY) return null;
  const model = env.INSIGHTS_WRITER_MODEL || DEFAULT_SCORER_MODEL;
  const res = await openaiCall(env, {
    model,
    instructions: INSTRUCTIONS,
    input: `Facts from the report:\n${facts.map((l) => `- ${l}`).join('\n')}\n\n${history.length ? `Earlier in this chat:\n${history.map((h) => `Client: ${h.q}\nYou: ${h.a}`).join('\n')}\n\n` : ''}The client's latest question:\n${question}${hint ? `\n\n${hint}` : ''}`,
    // Medium: comparing assistants, sites and businesses needs care to keep each number with its own.
    reasoning: { effort: 'medium' },
    text: { format: { type: 'json_schema', name: 'answer', strict: true, schema: SCHEMA } },
    store: false,
  });
  let text = '';
  for (const item of res.output || []) {
    if (item.type !== 'message') continue;
    for (const part of item.content || []) if (part.type === 'output_text') text += part.text || '';
  }
  return { raw: JSON.parse(text), model: String(res.model || model).slice(0, 80), tokens: res.usage || {} };
}

const month = () => now().slice(0, 7);
export async function questionsLeft(env, brandId) {
  const row = await db(env).prepare(`SELECT count(*) AS n FROM questions WHERE brand_id = ? AND source = 'client' AND substr(asked_at, 1, 7) = ?`).bind(brandId, month()).first();
  return Math.max(0, MONTHLY - (row?.n || 0));
}

export async function recentQuestions(env, brandId, n = 20) {
  const { results } = await db(env).prepare(`SELECT * FROM questions WHERE brand_id = ? ORDER BY asked_at DESC LIMIT ?`).bind(brandId, n).all();
  return results;
}

// Answer a question and log it. source: 'client' (counts towards the month) or 'preview'.
// The web addresses a question names (two at most).
export const sitesIn = (q) => [...new Set((String(q).match(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b/gi) || []).map((s) => s.toLowerCase().replace(/^www\./, '')))].slice(0, 2);

// The last few turns of the chat, as the box sends them: short, plain text only.
export function historyOf(h) {
  return (Array.isArray(h) ? h : []).slice(-3).map((x) => ({ q: String(x?.q || '').replace(/\s+/g, ' ').trim().slice(0, 400), a: String(x?.a || '').replace(/\s+/g, ' ').trim().slice(0, 700) })).filter((x) => x.q && x.a);
}

export async function ask(env, { brand, o, checks, question, history: past, source }) {
  const history = historyOf(past);
  const q = String(question || '').replace(/\s+/g, ' ').trim().slice(0, 400);
  if (q.length < 3) return { error: 'Please type a question.' };
  if (source === 'client' && (await questionsLeft(env, brand.id)) <= 0) return { error: `That's this month's ${MONTHLY} questions. Anthony can answer more: ${COMPANY.email}.` };
  const facts = reportFacts(o, checks);
  // A site named in the question: whether the assistants link to it, and which of its pages.
  // Named by address (clutch.co) or by name alone (Clutch), when the answers link to it.
  // A follow-up ("and Perplexity?") goes on what the chat was about: when the question names
  // nothing, the names in the questions before it.
  let links = [];
  if (typeof o.namedOf === 'function') {
    let n = o.namedOf(q, sitesIn(q));
    for (let i = history.length - 1; i >= 0 && !n.facts.length; i--) n = o.namedOf(history[i].q, sitesIn(history[i].q));
    facts.push(...n.facts);
    links = n.links || [];
  } else if (typeof o.namedFacts === 'function') facts.push(...o.namedFacts(q, sitesIn(q)));
  else if (typeof o.siteFacts === 'function') for (const s of sitesIn(q)) facts.push(...o.siteFacts(s));
  let follow_ups = [];
  let answer = fallback();
  let answerable = false;
  let model = null;
  let why = null;
  try {
    // One more try when a number doesn't match the facts, saying which.
    let c = null;
    for (let i = 0; i < 2 && !c?.ok; i++) {
      const d = await draft(env, q, facts, c ? `Your last answer used ${c.why}. Use each number exactly as the facts give it, for the assistant or measure it belongs to.` : '', history);
      if (!d) break;
      model = d.model;
      c = checkAnswer(d.raw, facts, q);
    }
    if (c?.ok) ({ answer, answerable, follow_ups } = c);
    else why = c ? c.why : 'no model';
  } catch (e) {
    why = String(e.message || e).slice(0, 200);
  }
  if (why) console.error('[insights] question', why);
  await db(env)
    .prepare(`INSERT INTO questions (brand_id, asked_at, question, answer, answerable, source, model, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(brand.id, now(), q, answer, answerable ? 1 : 0, source, model, why)
    .run();
  return { answer, answerable, follow_ups: answerable ? follow_ups : [], links: answerable ? links : [], left: source === 'client' ? await questionsLeft(env, brand.id) : null };
}

// The box in the corner of the client view. The page script (pages.js) runs it.
// A speech bubble with a question mark, and a cross for when the box is open. Thin lines, like the
// site's own icons.
const ICON_ASK = '<svg class="ic ic-ask" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M9.8 8.6a2.3 2.3 0 1 1 3.3 2.1c-.7.3-1.1.8-1.1 1.5v.3"/><path d="M12 14.4v.1"/></svg>';
const ICON_CLOSE = '<svg class="ic ic-close" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

const ICON_SEND = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';

// Questions to start with, each one the report's facts can answer.
export const STARTERS = ['Which assistant names me most?', 'Who is named instead of me?', 'Which of my pages get cited?', 'What should I do first?'];

export function askBox(post, left) {
  return `<aside class="ask" id="ask" data-post="${post}"><button type="button" class="ask-open" aria-expanded="false" aria-controls="ask-panel">${ICON_ASK}${ICON_CLOSE}<span class="when-closed">Ask about this report</span><span class="when-open">Close</span></button>
    <div class="ask-panel" id="ask-panel" role="dialog" aria-label="Ask about this report" hidden>
      <div class="ask-top"><p class="ask-h">Ask about this report</p><button type="button" class="ask-new" hidden>New chat</button></div>
      <div class="ask-body">
        <div class="ask-hello"><p>Ask anything about these numbers: who the assistants recommend, which sites they read, how people find you and what to do next. Answers come from this report only.</p>
          <div class="ask-chips">${STARTERS.map((t) => `<button type="button" class="ask-chip">${t}</button>`).join('')}</div></div>
        <div class="ask-log" aria-live="polite"></div>
      </div>
      <div class="ask-form"><div class="ask-row"><label class="sr" for="ask-q">Your question</label><textarea id="ask-q" maxlength="400" rows="1" placeholder="Ask a question" enterkeyhint="send"></textarea><button type="button" class="ask-send" aria-label="Send" disabled>${ICON_SEND}</button></div>
      <p class="ask-note">${left == null ? '' : `<span class="ask-left">${left}</span> of ${MONTHLY} questions left this month. `}<span class="ask-keys">Enter to send, Shift and Enter for a new line.</span></p></div>
    </div></aside>`;
}

export const ASK_CSS = `
.ask { position: fixed; right: 24px; bottom: 24px; margin: 0 !important; z-index: 50; display: flex; flex-direction: column; align-items: flex-end; font: 400 15px/1.45 var(--serif); }
.ask-open { display: inline-flex; align-items: center; gap: 10px; margin-left: auto; padding: 14px 20px; border: 0; background: var(--ink, #111111); color: #ffffff; font: 500 14px/1 var(--display); text-transform: uppercase; letter-spacing: 0.04em; cursor: pointer; transition: transform 0.15s ease; }
.ask-open:hover { transform: translateY(-1px); }
.ask-open .ic { flex: none; }
.ask-open .ic-close, .ask-open .when-open { display: none; }
.ask-open[aria-expanded="true"] .ic-close, .ask-open[aria-expanded="true"] .when-open { display: inline; }
.ask-open[aria-expanded="true"] .ic-ask, .ask-open[aria-expanded="true"] .when-closed { display: none; }
/* The panel: a header, the chat (which scrolls) and the box to type in, always in view. */
.ask-panel { position: absolute; right: 0; bottom: 56px; display: flex; flex-direction: column; width: min(400px, calc(100vw - 32px)); height: min(600px, calc(100dvh - 120px)); background: #ffffff; border: 1px solid var(--line, #d8d8d8); box-shadow: 0 16px 40px rgba(0, 0, 0, 0.1); transform-origin: bottom right; }
.ask-panel:not([hidden]) { animation: ask-in 0.2s ease-out; }
.ask-panel[hidden] { display: none; }
@keyframes ask-in { from { opacity: 0; transform: translateY(8px) scale(0.98); } }
.ask-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px; border-bottom: 1px solid var(--line, #d8d8d8); }
.ask-h { margin: 0; font: 500 14px/1.3 var(--display); text-transform: uppercase; letter-spacing: 0.04em; }
.ask-new { padding: 4px 0; border: 0; background: none; color: var(--muted, #5c5c5c); font: 500 13px/1 var(--display); text-transform: uppercase; letter-spacing: 0.04em; cursor: pointer; }
.ask-new:hover { color: var(--ink, #111111); }
.ask-body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 20px; scroll-behavior: smooth; }
.ask-hello p { margin: 0 0 16px; color: var(--muted, #5c5c5c); }
.ask-hello[hidden] { display: none; }
.ask-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.ask-chip { padding: 8px 12px; border: 1px solid var(--ink, #111111); background: #ffffff; color: var(--ink, #111111); font: 500 13px/1.3 var(--display); text-align: left; cursor: pointer; transition: background 0.15s ease, color 0.15s ease; }
.ask-chip:hover, .ask-chip:focus-visible { background: var(--ink, #111111); color: #ffffff; }
/* A chat: your questions on the right, the answers on the left. */
.ask-log { display: flex; flex-direction: column; gap: 12px; }
.ask-log:empty { display: none; }
.ask-log > * { animation: ask-pop 0.22s ease-out; }
@keyframes ask-pop { from { opacity: 0; transform: translateY(6px); } }
.ask-log .q, .ask-log .a { max-width: 88%; margin: 0; padding: 10px 14px; }
.ask-log .q { align-self: flex-end; background: var(--ink, #111111); color: #ffffff; font: 500 15px/1.4 var(--display); white-space: pre-wrap; }
.ask-log .a { align-self: flex-start; background: var(--box, #f7f7f7); color: var(--ink, #111111); }
.ask-log .a.err { background: #ffffff; border: 1px solid var(--line, #d8d8d8); }
.ask-log .a.thinking { display: flex; align-items: center; gap: 10px; padding: 14px 16px; color: var(--muted, #5c5c5c); font: 400 13px/1 var(--display); }
.ask-log .dots { display: inline-flex; gap: 5px; }
.ask-log .dots i { width: 7px; height: 7px; border-radius: 50%; background: var(--muted, #5c5c5c); animation: ask-dot 1.2s ease-in-out infinite; }
.ask-log .dots i:nth-child(2) { animation-delay: 0.15s; }
.ask-log .dots i:nth-child(3) { animation-delay: 0.3s; }
@keyframes ask-dot { 0%, 60%, 100% { transform: translateY(0); opacity: 0.4; } 30% { transform: translateY(-5px); opacity: 1; } }
.ask-log .say { transition: opacity 0.3s ease; }
.ask-log .more { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; max-width: 88%; }
.ask-log .more a { display: inline-flex; align-items: center; gap: 6px; color: var(--ink, #111111); font: 500 13px/1.3 var(--display); text-decoration: underline; text-underline-offset: 3px; }
.ask-log .retry { padding: 6px 0 0; border: 0; background: none; color: var(--ink, #111111); font: 500 13px/1 var(--display); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.ask-form { padding: 12px 20px 14px; border-top: 1px solid var(--line, #d8d8d8); background: #ffffff; }
.ask-row { display: flex; align-items: flex-end; gap: 8px; padding: 6px 6px 6px 12px; border: 1px solid var(--line, #d8d8d8); transition: border-color 0.15s ease; }
.ask-row:focus-within { border-color: var(--ink, #111111); }
.ask-row textarea { flex: 1; min-height: 24px; max-height: 120px; padding: 6px 0; border: 0; outline: 0; resize: none; background: none; font: inherit; line-height: 1.45; }
.ask-send { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border: 0; background: var(--blue, #0047ff); color: #ffffff; cursor: pointer; transition: opacity 0.15s ease, transform 0.15s ease; }
.ask-send:disabled { opacity: 0.3; cursor: default; }
.ask-send:not(:disabled):active { transform: scale(0.94); }
.ask-note { margin: 8px 0 0; font-size: 12px; line-height: 1.4; color: var(--muted, #5c5c5c); }
@media (hover: none) { .ask-keys { display: none; } }
@media (max-width: 600px) {
  .ask { right: 16px; bottom: 16px; }
  .ask-panel { position: fixed; inset: auto 0 76px 0; width: auto; height: min(640px, calc(100dvh - 96px)); border-left: 0; border-right: 0; transform-origin: bottom center; }
  .ask-row textarea { font-size: 16px; }
}
@media (prefers-reduced-motion: reduce) { .ask-panel:not([hidden]), .ask-log > * { animation: none; } .ask-log .dots i { animation: none; opacity: 0.7; } .ask-body { scroll-behavior: auto; } }
@media print { .ask { display: none; } }
`;
