// AI engines. Each one has the same small interface, so others can be added later:
//
//   engine.ask({ prompt, country }) -> { text, citations: [{ url, title }], searches, queries, usage: { input, output }, model }
// queries: the web searches the assistant ran before it answered, in its own words, when the API says.
//
// Phase 1 has ChatGPT only, through the OpenAI Responses API with web search on. The prompt is sent
// alone (no system prompt, no instructions), so the answer stays close to a plain ChatGPT question.
//
// INSIGHTS_FAKE_AI=1 swaps in canned answers, so every flow runs locally without a key.

import { hash } from './text.js';

// fatal: nothing else in the run can work until someone acts (no key, no credit, a refused login),
// so the runner fails the rest of the run at once instead of failing each answer in turn.
export class EngineError extends Error {
  constructor(message, { retry = true, rateLimited = false, fatal = false } = {}) {
    super(message);
    this.retry = retry && !fatal;
    this.rateLimited = rateLimited;
    this.fatal = fatal;
  }
}

const OPENAI = 'https://api.openai.com/v1/responses';
// chat-latest is OpenAI's alias for the Instant model ChatGPT uses (checked 27 Nov 2026). The model
// that actually answered is saved on every answer, so a change behind the alias shows in the data.
export const DEFAULT_ENGINE_MODEL = 'chat-latest';
const TIMEOUT_MS = 120 * 1000;

// The engines, by the id saved on runs and answers. ChatGPT always runs; Gemini runs once
// GEMINI_API_KEY is set in Cloudflare (or INSIGHTS_FAKE_GEMINI=1 for local tests); Claude once
// ANTHROPIC_API_KEY is (INSIGHTS_FAKE_CLAUDE=1); Perplexity once PERPLEXITY_API_KEY is
// (INSIGHTS_FAKE_PERPLEXITY=1); Google AI Mode and AI Overviews once the DataForSEO login is set
// (or INSIGHTS_FAKE_GOOGLE_AI=1).
export const ENGINES = { chatgpt: 'ChatGPT', gemini: 'Gemini', claude: 'Claude', perplexity: 'Perplexity', google_ai_mode: 'Google AI Mode', google_aio: 'Google AI Overviews' };
export const engineName = (id) => ENGINES[id] || ENGINES.chatgpt;

export function enginesOn(env) {
  const on = ['chatgpt'];
  if (env.GEMINI_API_KEY || env.INSIGHTS_FAKE_GEMINI === '1') on.push('gemini');
  if (env.ANTHROPIC_API_KEY || env.INSIGHTS_FAKE_CLAUDE === '1') on.push('claude');
  if (env.PERPLEXITY_API_KEY || env.INSIGHTS_FAKE_PERPLEXITY === '1') on.push('perplexity');
  // AI Overviews also needs Search Console on the brand, for the searches to check; the run
  // start skips it when there isn't one.
  if ((env.DATAFORSEO_LOGIN && env.DATAFORSEO_PASSWORD) || env.INSIGHTS_FAKE_GOOGLE_AI === '1') on.push('google_ai_mode', 'google_aio');
  return on;
}

export function engineFor(env, id = 'chatgpt') {
  const fake = env.INSIGHTS_FAKE_AI === '1' || env.INSIGHTS_FAKE_GOOGLE_AI === '1';
  if (id === 'google_ai_mode') return fake ? fakeGoogleEngine : dataforseoEngine(env);
  if (id === 'google_aio') return fake ? fakeAioEngine : aioEngine(env);
  if (id === 'gemini') return env.INSIGHTS_FAKE_AI === '1' || env.INSIGHTS_FAKE_GEMINI === '1' ? fakeGeminiEngine : geminiEngine(env);
  if (id === 'claude') return env.INSIGHTS_FAKE_AI === '1' || env.INSIGHTS_FAKE_CLAUDE === '1' ? fakeOther('claude', 'claude-sonnet-fake') : claudeEngine(env);
  if (id === 'perplexity') return env.INSIGHTS_FAKE_AI === '1' || env.INSIGHTS_FAKE_PERPLEXITY === '1' ? fakeOther('perplexity', 'sonar-fake') : perplexityEngine(env);
  if (env.INSIGHTS_FAKE_AI === '1') return fakeEngine;
  return openaiEngine(env);
}

export function openaiEngine(env) {
  const model = env.INSIGHTS_ENGINE_MODEL || DEFAULT_ENGINE_MODEL;
  return {
    id: 'chatgpt',
    async ask({ prompt, country = 'GB' }) {
      if (!env.OPENAI_API_KEY) throw new EngineError('OPENAI_API_KEY is not set in Cloudflare.', { fatal: true });
      const res = await openaiCall(env, {
        model,
        input: prompt,
        tools: [{ type: 'web_search', user_location: { type: 'approximate', country } }],
        // Answers are kept here, not on OpenAI's side.
        store: false,
      });
      return readResponse(res, model);
    },
  };
}

// One call to the Responses API. Rate limits and server errors are retried later by the runner.
export async function openaiCall(env, body) {
  let res;
  try {
    res = await fetch(env.OPENAI_URL || OPENAI, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.OPENAI_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    throw new EngineError(e?.name === 'TimeoutError' ? 'OpenAI took too long to answer.' : 'Could not reach OpenAI.');
  }
  if (!res.ok) throw openaiProblem(res.status, await res.text().catch(() => ''));
  return res.json();
}

// What an OpenAI error means for the run. Out of credit comes back under more than one status and
// code ("insufficient_quota", "credit_balance_exhausted"), so the words decide, not the number: it
// is the account, not a busy minute, and nothing else in the run can work.
export function openaiProblem(status, text) {
  if (/insufficient_quota|credit_balance_exhausted|billing_hard_limit|billing_not_active/i.test(text)) return new EngineError('The OpenAI account is out of credit or over its spending limit.', { fatal: true });
  if (status === 401) return new EngineError('OpenAI did not accept the key. Check OPENAI_API_KEY in Cloudflare.', { fatal: true });
  if (status === 429) return new EngineError('OpenAI rate limit. Will try again shortly.', { rateLimited: true });
  let detail = '';
  try {
    detail = JSON.parse(text)?.error?.message || '';
  } catch {}
  return new EngineError(`OpenAI said ${status}${detail ? `: ${detail.slice(0, 200)}` : ''}`, { retry: status >= 500 || status === 408 });
}

// Text, cited links and search count from a Responses API result. Citations are the url_citation
// annotations on the answer text; tracking parameters are stripped and repeats dropped.
// The searches an assistant ran, tidied: text only, no repeats, at most 20.
export function cleanQueries(list) {
  const seen = new Map();
  for (const q of Array.isArray(list) ? list : []) {
    const t = typeof q === 'string' ? q.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
    if (t && !seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t);
  }
  return [...seen.values()].slice(0, 20);
}

export function readResponse(res, model) {
  if (res?.status && res.status !== 'completed' && res.status !== 'incomplete') {
    throw new EngineError(`OpenAI returned a ${res.status} response.`);
  }
  let text = '';
  let searches = 0;
  const queries = [];
  const seen = new Map();
  for (const item of res?.output || []) {
    if (item.type === 'web_search_call') {
      searches++;
      // What it searched for: one query, or several in one call.
      if (item.action?.type === 'search' || item.action?.query || item.action?.queries) queries.push(item.action.query, ...(Array.isArray(item.action.queries) ? item.action.queries : []));
    }
    if (item.type !== 'message') continue;
    for (const part of item.content || []) {
      if (part.type === 'refusal') text += part.refusal || '';
      if (part.type !== 'output_text') continue;
      text += (text ? '\n\n' : '') + (part.text || '');
      for (const a of part.annotations || []) {
        if (a.type !== 'url_citation') continue;
        const url = cleanUrl(a.url);
        if (url && !seen.has(url)) seen.set(url, { url, title: String(a.title || '').slice(0, 300) });
      }
    }
  }
  if (!text.trim()) throw new EngineError('OpenAI returned an empty answer.');
  return {
    text: text.slice(0, 60000),
    citations: [...seen.values()].slice(0, 60),
    searches,
    queries: cleanQueries(queries),
    usage: { input: int(res.usage?.input_tokens), output: int(res.usage?.output_tokens) },
    model: String(res.model || model).slice(0, 80),
  };
}

const int = (n) => Math.max(0, Math.round(Number(n) || 0));

/* ---------- Gemini, through Google's Gemini API ---------- */

// The Gemini API with Grounding with Google Search on, so Gemini searches the web before it answers,
// as the app does. The API has no location setting, so one line of system instruction says the
// person asking is in the UK. GEMINI_MODEL picks the model (default below, Google's fast model,
// closest to the app's default); GEMINI_THINKING sets how much it thinks before answering ("low"
// keeps the cost down; empty sends nothing).
// Cost (Google's list price, checked 29 Nov 2026): tokens at the model's rate, plus searches: the
// first 5,000 grounded answers a month are free across all Gemini 3 models on the account, then
// $14 per 1,000 searches. Grounding is not available on the free tier, so the key's Google Cloud
// project needs billing on.
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash';
export const GEMINI_PRICE = { 'gemini-3.5-flash': { input: 1.5, output: 9 } };
const GEMINI_SYSTEM = 'The person asking is in the United Kingdom.';

export function geminiEngine(env) {
  const model = env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const thinking = env.GEMINI_THINKING ?? 'low';
  return {
    id: 'gemini',
    async ask({ prompt }) {
      if (!env.GEMINI_API_KEY) throw new EngineError('GEMINI_API_KEY is not set in Cloudflare.', { fatal: true });
      const body = {
        contents: [{ role: 'user', parts: [{ text: String(prompt).slice(0, 4000) }] }],
        systemInstruction: { parts: [{ text: GEMINI_SYSTEM }] },
        tools: [{ google_search: {} }],
        ...(thinking ? { generationConfig: { thinkingConfig: { thinkingLevel: thinking } } } : {}),
      };
      let json;
      try {
        json = await geminiCall(env, model, body);
      } catch (e) {
        // A model that doesn't take the thinking setting: ask again without it.
        if (thinking && e instanceof EngineError && /thinking/i.test(e.message)) {
          delete body.generationConfig;
          json = await geminiCall(env, model, body);
        } else throw e;
      }
      return readGemini(json, model);
    },
  };
}

async function geminiCall(env, model, body) {
  let res;
  try {
    res = await fetch(`${env.GEMINI_URL || GEMINI}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': env.GEMINI_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    throw new EngineError(e?.name === 'TimeoutError' ? 'Gemini took too long to answer.' : 'Could not reach Gemini.');
  }
  if (!res.ok) throw geminiProblem(res.status, await res.text().catch(() => ''));
  return res.json();
}

// What a Gemini error means for the run. Spent prepaid credit comes back as 429, the same number
// as a busy minute ("Your prepayment credits are depleted"), so the words decide.
export function geminiProblem(status, text) {
  if (status === 402 || /prepayment credits are depleted|credits (?:are|is) depleted|no available credits|billing (?:account )?(?:is )?(?:not|disabled)/i.test(text)) {
    return new EngineError('The Gemini key has no credit left, or its billing is not set up. Top it up in Google AI Studio.', { fatal: true });
  }
  if (status === 401 || /API key not valid|API_KEY_INVALID/i.test(text)) return new EngineError('Gemini did not accept the key. Check GEMINI_API_KEY in Cloudflare.', { fatal: true });
  if (status === 429) return new EngineError('Gemini rate limit or daily search cap. Will try again later.', { rateLimited: true });
  let detail = '';
  try {
    detail = JSON.parse(text)?.error?.message || '';
  } catch {}
  return new EngineError(`Gemini said ${status}${detail ? `: ${detail.slice(0, 200)}` : ''}`, { retry: status >= 500 || status === 408 });
}

// Gemini's cited sources come as Google redirect links, titled with the site's domain, so a
// citation is kept as the site (https://domain/), not the page. Thought parts are left out.
const DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
export function readGemini(json, model) {
  const c = json?.candidates?.[0];
  if (!c) throw new EngineError(json?.promptFeedback?.blockReason ? `Gemini blocked the question (${json.promptFeedback.blockReason}).` : 'Gemini returned no answer.');
  const text = (c.content?.parts || []).filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('').trim();
  if (!text) throw new EngineError(c.finishReason && c.finishReason !== 'STOP' ? `Gemini stopped early (${c.finishReason}).` : 'Gemini returned an empty answer.');
  const g = c.groundingMetadata || {};
  const seen = new Map();
  for (const ch of g.groundingChunks || []) {
    const w = ch?.web;
    if (!w) continue;
    const title = String(w.title || '').trim().toLowerCase().replace(/^www\./, '');
    let url = '';
    try {
      const u = new URL(w.uri);
      url = /(^|\.)vertexaisearch\.cloud\.google\.com$|(^|\.)googleusercontent\.com$/.test(u.hostname) ? (DOMAIN.test(title) ? `https://${title}/` : '') : cleanUrl(w.uri);
    } catch {}
    if (url && !seen.has(url)) seen.set(url, { url, title: String(w.title || '').slice(0, 300) });
  }
  const u = json.usageMetadata || {};
  return {
    text: text.slice(0, 60000),
    citations: [...seen.values()].slice(0, 60),
    searches: (g.webSearchQueries || []).length,
    queries: cleanQueries(g.webSearchQueries),
    usage: { input: int(u.promptTokenCount), output: int(u.candidatesTokenCount) + int(u.thoughtsTokenCount) },
    model: String(json.modelVersion || model).slice(0, 80),
  };
}

/* ---------- Claude, through Anthropic's Messages API ---------- */

// Claude with the web search tool on, located in the UK, so it searches before it answers as the
// app does. CLAUDE_MODEL picks the model (default below, the one the Claude app answers with by
// default). Cost (Anthropic's list price, checked 30 Nov 2026): the tokens at the model's rate,
// plus $10 per 1,000 searches.
const ANTHROPIC = 'https://api.anthropic.com/v1/messages';
export const DEFAULT_CLAUDE_MODEL = 'claude-sonnet-5-5';

export function claudeEngine(env) {
  const model = env.CLAUDE_MODEL || DEFAULT_CLAUDE_MODEL;
  return {
    id: 'claude',
    async ask({ prompt, country = 'GB' }) {
      if (!env.ANTHROPIC_API_KEY) throw new EngineError('ANTHROPIC_API_KEY is not set in Cloudflare.', { fatal: true });
      let res;
      try {
        res = await fetch(env.ANTHROPIC_URL || ANTHROPIC, {
          method: 'POST',
          headers: { 'x-api-key': String(env.ANTHROPIC_API_KEY).trim(), 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
          body: JSON.stringify({
            model,
            max_tokens: 2048,
            messages: [{ role: 'user', content: String(prompt).slice(0, 4000) }],
            tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5, user_location: { type: 'approximate', country } }],
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (e) {
        throw new EngineError(e?.name === 'TimeoutError' ? 'Claude took too long to answer.' : 'Could not reach Claude.');
      }
      if (!res.ok) throw claudeProblem(res.status, await res.text().catch(() => ''));
      return readClaude(await res.json(), model);
    },
  };
}

// What an Anthropic error means for the run. A spent balance comes back as a 400 ("Your credit
// balance is too low"), so the words decide.
export function claudeProblem(status, text) {
  let detail = '';
  try {
    detail = JSON.parse(text)?.error?.message || '';
  } catch {}
  if (/credit balance is too low|purchase credits|billing|spend limit|usage limit/i.test(detail || text)) {
    return new EngineError('The Anthropic account is out of credit or over its spending limit. Top it up in the Claude Console.', { fatal: true });
  }
  if (status === 401 || status === 403) return new EngineError('Claude did not accept the key. Check ANTHROPIC_API_KEY in Cloudflare.', { fatal: true });
  if (status === 429) return new EngineError('Claude rate limit. Will try again later.', { rateLimited: true });
  if (status === 529 || status >= 500) return new EngineError(`Claude is busy (${status}). Will try again later.`, { rateLimited: status === 529 });
  return new EngineError(`Claude said ${status}${detail ? `: ${detail.slice(0, 200)}` : ''}`, { retry: status === 408 });
}

// The answer is the text blocks; what it searched for, the web_search calls; its sources, the pages
// it cites in the text (or, when it cites none, the results it read).
export function readClaude(json, model) {
  let text = '';
  const queries = [];
  const cited = new Map();
  const read = new Map();
  const add = (map, url, title) => {
    const u = cleanUrl(url);
    if (u && !map.has(u)) map.set(u, { url: u, title: String(title || '').slice(0, 300) });
  };
  for (const b of json?.content || []) {
    if (b.type === 'server_tool_use' && b.name === 'web_search') queries.push(b.input?.query);
    if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const r of b.content) if (r.type === 'web_search_result') add(read, r.url, r.title);
    if (b.type === 'text') {
      text += b.text || '';
      for (const c of b.citations || []) if (c.url) add(cited, c.url, c.title);
    }
  }
  text = text.trim();
  if (!text) throw new EngineError(json?.stop_reason === 'refusal' ? 'Claude declined to answer.' : 'Claude returned an empty answer.');
  const u = json.usage || {};
  return {
    text: text.slice(0, 60000),
    citations: [...(cited.size ? cited : read).values()].slice(0, 60),
    searches: int(u.server_tool_use?.web_search_requests) || queries.length,
    queries: cleanQueries(queries),
    usage: { input: int(u.input_tokens) + int(u.cache_read_input_tokens) + int(u.cache_creation_input_tokens), output: int(u.output_tokens) },
    model: String(json.model || model).slice(0, 80),
  };
}

/* ---------- Perplexity, through its Agent API ---------- */

// Perplexity's Agent API (its Sonar chat API was retired on 27 September 2026), with the "fast"
// preset: Perplexity's own quick answer with a web search, the closest to its app's default.
// PERPLEXITY_PRESET changes it. The location goes on the preset's web search (a partial web_search
// entry leaves the preset's other settings and tools as they are), so answers are asked from the
// UK like the other assistants. An answer asked that way has " (UK)" on the end of its model, which
// the method note reads. If Perplexity ever refuses the location, the question is asked once more
// without it, so a run still finishes, and the note says so. Cost: Perplexity gives each answer's
// cost, kept on the answer.
const PERPLEXITY = 'https://api.perplexity.ai/v1/agent';
export const DEFAULT_PERPLEXITY_PRESET = 'fast';
export const PERPLEXITY_UK = ' (UK)';

export const perplexityBody = (preset, prompt, country) => ({ preset, input: String(prompt).slice(0, 4000), ...(country ? { tools: [{ type: 'web_search', user_location: { country } }] } : {}) });

export function perplexityEngine(env) {
  const preset = env.PERPLEXITY_PRESET || DEFAULT_PERPLEXITY_PRESET;
  return {
    id: 'perplexity',
    async ask({ prompt, country = 'GB' }) {
      const key = String(env.PERPLEXITY_API_KEY || '').trim();
      if (!key) throw new EngineError('PERPLEXITY_API_KEY is not set in Cloudflare.', { fatal: true });
      const send = async (where) => {
        try {
          return await fetch(env.PERPLEXITY_URL || PERPLEXITY, {
            method: 'POST',
            headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
            body: JSON.stringify(perplexityBody(preset, prompt, where)),
            signal: AbortSignal.timeout(TIMEOUT_MS),
          });
        } catch (e) {
          throw new EngineError(e?.name === 'TimeoutError' ? 'Perplexity took too long to answer.' : 'Could not reach Perplexity.');
        }
      };
      let located = env.PERPLEXITY_LOCATION !== 'off' && /^[A-Z]{2}$/.test(country);
      let res = await send(located ? country : '');
      // A request Perplexity won't take with the location (400 or 422) is asked again without it.
      if (located && (res.status === 400 || res.status === 422)) {
        located = false;
        res = await send('');
      }
      if (!res.ok) throw perplexityProblem(res.status, await res.text().catch(() => ''));
      const out = readPerplexity(await res.json(), `perplexity-${preset}`);
      return located ? { ...out, model: `${out.model.slice(0, 80 - PERPLEXITY_UK.length)}${PERPLEXITY_UK}` } : out;
    },
  };
}

// The reason in Perplexity's own words goes on the end, so a refusal says why (never the key).
export function perplexityProblem(status, text) {
  let detail = '';
  try {
    const j = JSON.parse(text);
    detail = String(j?.error?.message || j?.detail?.message || (typeof j?.detail === 'string' ? j.detail : '') || j?.message || '');
  } catch {
    detail = /<html/i.test(text) ? 'a web page, not the API' : String(text || '');
  }
  detail = detail.replace(/pplx-[A-Za-z0-9]+/g, 'the key').replace(/\s+/g, ' ').trim().slice(0, 160);
  const why = detail ? ` Perplexity said: ${detail}` : '';
  if (status === 402 || /insufficient (?:credit|funds|balance)|credit balance|out of credit|no credits|quota|payment required/i.test(detail)) {
    return new EngineError(`The Perplexity account is out of credit. Top it up in the Perplexity API settings.${why}`, { fatal: true });
  }
  if (status === 401 || status === 403) return new EngineError(`Perplexity did not accept the key (${status}). Check PERPLEXITY_API_KEY in Cloudflare.${why}`, { fatal: true });
  if (status === 429) return new EngineError('Perplexity rate limit. Will try again later.', { rateLimited: true });
  return new EngineError(`Perplexity said ${status}${detail ? `: ${detail}` : ''}`, { retry: status >= 500 || status === 408 });
}

// The answer is the message's text; the sources, every search result it read (one search_results
// item per search) and any page the text cites.
export function readPerplexity(json, model) {
  if (json?.status && json.status !== 'completed') throw new EngineError(`Perplexity returned a ${json.status} response.`);
  let text = '';
  let searches = 0;
  const queries = [];
  const seen = new Map();
  const add = (url, title) => {
    const u = cleanUrl(url);
    if (u && !seen.has(u)) seen.set(u, { url: u, title: String(title || '').slice(0, 300) });
  };
  for (const item of json?.output || []) {
    if (item.type === 'message') {
      for (const c of item.content || []) {
        if (c.type !== 'output_text') continue;
        text += (text ? '\n\n' : '') + (c.text || '');
        for (const a of c.annotations || []) if (a.url) add(a.url, a.title);
      }
    } else if (/search/.test(item.type || '')) {
      searches++;
      if (Array.isArray(item.queries)) queries.push(...item.queries);
      for (const list of [item.results, item.search_results, item.content, item.data]) {
        if (Array.isArray(list)) for (const r of list) if (r?.url) add(r.url, r.title);
      }
    }
  }
  if (!text && typeof json?.output_text === 'string') text = json.output_text;
  text = text.trim();
  if (!text) throw new EngineError('Perplexity returned an empty answer.');
  const u = json.usage || {};
  return {
    text: text.slice(0, 60000),
    citations: [...seen.values()].slice(0, 60),
    searches: int(u.tool_calls_details?.search_web?.invocation) || searches || 1,
    queries: cleanQueries(queries),
    usage: { input: int(u.input_tokens), output: int(u.output_tokens) },
    model: String(json.model || model).slice(0, 80),
  };
}

/* ---------- Google AI Mode, through DataForSEO ---------- */

// Live mode: one request, an answer in about 6 seconds, $0.004 each (checked 28 Nov 2026). Waiting
// on DataForSEO doesn't count towards the Workers CPU limit. Location United Kingdom, in English.
const DATAFORSEO = 'https://api.dataforseo.com/v3/serp/google/ai_mode/live/advanced';
// Ordinary Google results with the AI Overview fetched too: $0.002 plus the same again for the
// Overview, so $0.004 a search in live mode (checked 28 Nov 2026).
const DATAFORSEO_SERP = 'https://api.dataforseo.com/v3/serp/google/organic/live/advanced';

async function dataforseoPost(env, url, task) {
  if (!env.DATAFORSEO_LOGIN || !env.DATAFORSEO_PASSWORD) throw new EngineError('The DataForSEO login is not set in Cloudflare.', { fatal: true });
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Basic ${btoa(`${env.DATAFORSEO_LOGIN}:${env.DATAFORSEO_PASSWORD}`)}`, 'content-type': 'application/json' },
      body: JSON.stringify([{ location_name: 'United Kingdom', language_code: 'en', device: 'desktop', ...task }]),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    throw new EngineError(e?.name === 'TimeoutError' ? 'DataForSEO took too long to answer.' : 'Could not reach DataForSEO.');
  }
  if (res.status === 401) throw new EngineError('DataForSEO did not accept the login. Check the two secrets in Cloudflare.', { fatal: true });
  if (res.status === 402) throw new EngineError('The DataForSEO account is out of credit.', { fatal: true });
  if (res.status === 429) throw new EngineError('DataForSEO rate limit. Will try again shortly.', { rateLimited: true });
  if (!res.ok) throw new EngineError(`DataForSEO said ${res.status}.`, { retry: res.status >= 500 });
  return res.json();
}

export function dataforseoEngine(env) {
  return {
    id: 'google_ai_mode',
    async ask({ prompt }) {
      return readAiMode(await dataforseoPost(env, env.DATAFORSEO_URL || DATAFORSEO, { keyword: String(prompt).slice(0, 700) }));
    },
  };
}

// AI Overviews: a Google search for the term. Many searches show no Overview; that is an answer
// too ({ none: true }), counted but not scored.
export function aioEngine(env) {
  return {
    id: 'google_aio',
    async ask({ prompt }) {
      const json = await dataforseoPost(env, env.DATAFORSEO_SERP_URL || DATAFORSEO_SERP, { keyword: String(prompt).slice(0, 700), depth: 10, load_async_ai_overview: true });
      return readAiMode(json, { allowNone: true, model: 'google-ai-overview' });
    },
  };
}

// The answer text and its sources from an AI Mode result. DataForSEO reports problems as status
// codes inside the body: 20000 is fine, 402xx is money, 5xxxx is on their side.
export function readAiMode(json, { allowNone = false, model = 'google-ai-mode' } = {}) {
  const task = json?.tasks?.[0];
  const code = Number(task?.status_code ?? json?.status_code);
  if (code !== 20000) {
    const msg = `DataForSEO said ${code || 'nothing'}${task?.status_message ? `: ${String(task.status_message).slice(0, 160)}` : ''}`;
    if (code >= 40200 && code < 40300) throw new EngineError(`${msg}. The account may be out of credit.`, { fatal: true });
    throw new EngineError(msg, { retry: !code || code >= 50000 });
  }
  const items = (task.result?.[0]?.items || []).filter((i) => i && i.type === 'ai_overview');
  let text = '';
  const seen = new Map();
  const add = (r) => {
    const url = cleanUrl(r?.url);
    if (url && !seen.has(url)) seen.set(url, { url, title: String(r.title || r.source || '').slice(0, 300) });
  };
  for (const item of items) {
    const body = item.markdown || (item.items || []).map((e) => e.markdown || e.text || '').filter(Boolean).join('\n\n');
    if (body) text += (text ? '\n\n' : '') + body;
    for (const e of item.items || []) for (const r of e.references || []) add(r);
    for (const r of item.references || []) add(r);
  }
  if (!text.trim()) {
    if (allowNone) return { none: true, model };
    throw new EngineError('Google AI Mode gave no answer for this question.');
  }
  return { text: text.slice(0, 60000), citations: [...seen.values()].slice(0, 60), searches: 0, usage: { input: 0, output: 0 }, model };
}

// Tracking parameters added by AI engines and ad platforms. Everything else in the address stays.
const TRACKING = /^(utm_[a-z]+|gclid|fbclid|msclkid|mc_cid|mc_eid|_hsenc|_hsmi|ref_src|srsltid)$/i;
export function cleanUrl(raw) {
  let u;
  try {
    u = new URL(String(raw || ''));
  } catch {
    return '';
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  u.hash = '';
  return u.href.slice(0, 1000);
}

/* ---------- Fake engine (INSIGHTS_FAKE_AI=1, and the samples) ---------- */

// Made-up businesses for canned answers. The brand being tracked is mentioned in roughly half of
// them, at a varying place in the list, so the dashboard has something to show.
const FAKE_NAMES = ['Harbourline Studio', 'Copperleaf Commerce', 'Northcove Digital', 'Brightwater Agency', 'Fernhill Design Co.', 'Tidemark Studio', 'Kestrel & Finch', 'Quayside Labs'];
const FAKE_SITES = ['https://www.example-rankings.co.uk/best-agencies-uk/', 'https://www.example-directory.com/uk/top-firms/', 'https://blog.example-reviews.net/freelance-vs-agency/', 'https://www.example-awards.org.uk/winners-2026/'];

export const fakeEngine = {
  id: 'chatgpt',
  // `brand` and `attempt` are passed only so canned answers can vary; real engines ignore them.
  async ask({ prompt, brand, attempt }) {
    if (/\bfail-always\b/i.test(prompt)) throw new EngineError('Canned failure for testing.');
    if (/\bno-credit\b/i.test(prompt)) throw new EngineError('The OpenAI account is out of credit or over its spending limit.', { fatal: true });
    return fakeAnswer(prompt, brand, attempt);
  },
};

// Google AI Mode for local tests: the same made-up businesses, picked differently.
export const fakeGoogleEngine = {
  id: 'google_ai_mode',
  async ask({ prompt, brand, attempt }) {
    if (/\bfail-always\b/i.test(prompt)) throw new EngineError('Canned failure for testing.');
    return { ...fakeAnswer(prompt, brand, (attempt || 0) + 100), searches: 0, queries: [], usage: { input: 0, output: 0 }, model: 'fake-ai-mode' };
  },
};

// Gemini for local tests: a made-up answer shaped like the Gemini API's, read the same way as a
// real one, so the redirect links and the thought parts are handled as they will be.
export const fakeGeminiEngine = {
  id: 'gemini',
  async ask({ prompt, brand, attempt }) {
    if (/\bfail-always\b/i.test(prompt)) throw new EngineError('Canned failure for testing.');
    const a = fakeAnswer(prompt, brand, (attempt || 0) + 300);
    const chunks = a.citations.map((c, i) => ({ web: { uri: `https://vertexaisearch.cloud.google.com/grounding-api-redirect/fake${i}`, title: new URL(c.url).hostname.replace(/^www\./, '') } }));
    return readGemini({
      candidates: [{ content: { parts: [{ text: 'Thinking it over.', thought: true }, { text: a.text }] }, finishReason: 'STOP', groundingMetadata: { webSearchQueries: [String(prompt)], groundingChunks: chunks } }],
      usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 420, thoughtsTokenCount: 120 },
      modelVersion: 'fake-gemini',
    }, 'fake-gemini');
  },
};

// Claude and Perplexity for local tests: canned answers through each reader, so the readers run too.
export function fakeOther(id, model) {
  return {
    id,
    async ask({ prompt, brand, attempt }) {
      if (/\bfail-always\b/i.test(prompt)) throw new EngineError('Canned failure for testing.');
      const a = fakeAnswer(prompt, brand, (attempt || 0) + (id === 'claude' ? 500 : 700));
      if (id === 'claude') {
        return readClaude({
          model,
          content: [
            { type: 'server_tool_use', name: 'web_search', input: { query: String(prompt) } },
            { type: 'web_search_tool_result', content: a.citations.map((c) => ({ type: 'web_search_result', url: c.url, title: c.title })) },
            { type: 'text', text: a.text, citations: a.citations.slice(0, 2).map((c) => ({ type: 'web_search_result_location', url: c.url, title: c.title })) },
          ],
          usage: { input_tokens: 900, output_tokens: 380, server_tool_use: { web_search_requests: 1 } },
        }, model);
      }
      return readPerplexity({ model, status: 'completed', output: [{ type: 'search_results', results: a.citations.map((c) => ({ url: c.url, title: c.title })) }, { type: 'message', content: [{ type: 'output_text', text: a.text, annotations: [] }] }], usage: { input_tokens: 30, output_tokens: 360 } }, model);
    },
  };
}

// AI Overviews for local tests: about two searches in five show none.
export const fakeAioEngine = {
  id: 'google_aio',
  async ask({ prompt, brand }) {
    if (hash(`aio|${prompt}`) % 5 < 2) return { none: true, model: 'fake-ai-overview' };
    return { ...fakeAnswer(prompt, brand, 200), searches: 0, queries: [], usage: { input: 0, output: 0 }, model: 'fake-ai-overview' };
  },
};

export function fakeAnswer(prompt, brand, attempt = 0) {
  const h = hash(`${prompt}|${attempt}`);
  const own = brand?.match_names?.[0] || brand?.name || 'Example Studio';
  const domain = brand?.match_domains?.[0] || 'example.com';
  const names = [...FAKE_NAMES].sort((a, b) => hash(a + h) - hash(b + h)).slice(0, 4);
  const mention = h % 2 === 0;
  if (mention) names.splice(h % 4, 0, own);
  const lines = names.map((n, i) => `${i + 1}. **${n}** — ${i % 2 ? 'a specialist in conversion-focused store design' : 'known for bespoke builds and migrations'}.`);
  const cheap = h % 5 === 0 ? '\n\nIf budget is tight, a cheaper template-based option may be enough.' : '';
  const text = `Here are some options worth looking at for "${prompt}":\n\n${lines.join('\n')}${cheap}\n\nCompare portfolios and ask for references before deciding.`;
  const citations = [
    { url: `${FAKE_SITES[h % FAKE_SITES.length]}?utm_source=openai`, title: 'Best agencies in the UK (2026)' },
    { url: FAKE_SITES[(h + 1) % FAKE_SITES.length], title: 'Directory of design firms' },
  ];
  if (mention && h % 3 === 0) citations.push({ url: `https://${domain}/work/?utm_source=openai`, title: `${own}: work` });
  return {
    text,
    citations: citations.map((c) => ({ ...c, url: cleanUrl(c.url) })),
    searches: 1 + (h % 2),
    queries: [String(prompt).toLowerCase().replace(/[?.]+$/, ''), ...(h % 2 ? ['best design firms uk reviews'] : [])],
    usage: { input: 9000 + (h % 4000), output: 300 + (h % 200) },
    model: 'fake-chat',
  };
}
