// Download everything: one JSON file per client (or for every client), for Anthony to keep or to
// attach to a chat with Claude. Admin only. Screenshots and images are left out (they're listed,
// not included); every number, answer and setting is in.
//
// Written as a stream, a run at a time, so a client with a year of weekly runs never has to sit in
// memory in one piece.
import { db } from './db.js';
import { qaNotes as notesFor } from './qa.js';

const ABOUT = [
  'Everything insights holds for this client, as it stood when downloaded.',
  'brand: the settings. prompts: the questions asked, by group (groups names them).',
  'overview: the numbers the Overview shows right now, worked out the same way.',
  'runs: each run of the questions, newest first, with every answer in full and its score.',
  'A score says whether the brand was named (brand_named), where in the list (brand_position, 1 is first),',
  'whether its site was linked (domain_cited), who was recommended in order, who came above it, and the framing flags.',
  'audits: each GA4 and Search Console audit with its numbers (data). clarity_days: one Clarity snapshot a day.',
  'rivals: the last check of each competitor\'s site. reports: the reports made, without their copies of the numbers.',
  'walkthroughs: each walk through the site on a phone, every check working, to fix or doesn\'t apply, with a note.',
  'questions: what the client asked about the report, and the answer they got.',
  'description_checks: how the AI describes the client, each marked right or wrong by hand, with what is true.',
  'work_log: dated lines of work done for the client. The goal is on the client itself (goal_text, goal_metric, goal_target, goal_by, goal_start).',
  'qa_notes: notes left on the pages while checking them.',
  'Times are UTC. AI answers vary from run to run: read the trend, not one answer.',
];

const parse = (t, d) => {
  try {
    return t == null ? d : JSON.parse(t);
  } catch {
    return d;
  }
};

const all = async (env, sql, ...args) => (await db(env).prepare(sql).bind(...args).all()).results;

// The answers of one run, each with its score, the JSON text fields turned back into lists.
async function runAnswers(env, runId) {
  const rows = await all(
    env,
    `SELECT a.id, a.prompt_id, a.prompt_text, a.grp, a.attempt, a.status, a.engine, a.model, a.text, a.citations, a.searches, a.error, a.asked_at,
      s.status AS s_status, s.version AS s_version, s.brand_named, s.brand_position, s.domain_cited, s.cited_domains, s.recommended, s.above, s.flags
      FROM answers a LEFT JOIN scores s ON s.answer_id = a.id WHERE a.run_id = ? ORDER BY a.prompt_id, a.attempt, a.id`,
    runId,
  );
  return rows.map((r) => ({
    id: r.id,
    prompt_id: r.prompt_id,
    prompt: r.prompt_text,
    group: r.grp,
    attempt: r.attempt,
    status: r.status,
    engine: r.engine,
    model: r.model,
    asked_at: r.asked_at,
    text: r.text,
    citations: parse(r.citations, []),
    searches: r.searches,
    error: r.error || undefined,
    score: r.s_status
      ? {
          status: r.s_status,
          version: r.s_version,
          brand_named: !!r.brand_named,
          brand_position: r.brand_position,
          domain_cited: !!r.domain_cited,
          cited_domains: parse(r.cited_domains, []),
          recommended: parse(r.recommended, []),
          above: parse(r.above, []),
          flags: parse(r.flags, []),
        }
      : null,
  }));
}

// One client, written piece by piece. `overview` works out the Overview's numbers (from index.js).
async function writeBrand(env, brand, put, { overview }) {
  const id = brand.id;
  const [prompts, runs, audits, clarity, rivals, reports, headlines, notes, walks, questions, work, descs] = await Promise.all([
    all(env, `SELECT id, grp AS "group", position, text, active, created_at FROM prompts WHERE brand_id = ? ORDER BY grp, position`, id),
    all(env, `SELECT id, kind, week, engine, country, attempts, total, status, started_at, completed_at FROM runs WHERE brand_id = ? ORDER BY started_at DESC`, id),
    all(env, `SELECT id, start_date, end_date, data, created_at FROM audits WHERE brand_id = ? ORDER BY created_at DESC`, id),
    all(env, `SELECT day, data, fetched_at FROM clarity_days WHERE brand_id = ? ORDER BY day DESC`, id),
    all(env, `SELECT name, domain, checks, checked_at, image IS NOT NULL AS has_screenshot FROM rivals WHERE brand_id = ? ORDER BY name`, id),
    all(env, `SELECT id, kind, title, status, run_id, before_run_id, audit_id, recipient_name, created_at, approved_at, sent_at, withdrawn_at FROM reports WHERE brand_id = ? ORDER BY created_at DESC`, id),
    all(env, `SELECT ikey, title, standfirst, source, created_at FROM headlines WHERE brand_id = ? ORDER BY created_at DESC`, id),
    notesFor(env, { slug: brand.slug }),
    all(env, `SELECT done_on, items, created_at FROM walkthroughs WHERE brand_id = ? ORDER BY done_on DESC`, id),
    all(env, `SELECT asked_at, question, answer, answerable, source FROM questions WHERE brand_id = ? ORDER BY asked_at DESC`, id).catch(() => []),
    all(env, `SELECT done_on, text FROM work_log WHERE brand_id = ? ORDER BY done_on DESC`, id).catch(() => []),
    all(env, `SELECT key AS description, status, note, checked_on FROM desc_checks WHERE brand_id = ?`, id).catch(() => []),
  ]);
  let o = null;
  try {
    o = await overview(brand);
  } catch (e) {
    o = { error: `The Overview numbers couldn't be worked out: ${e.message}` };
  }
  const { id: _, ...settings } = brand;
  await put(`{"slug":${JSON.stringify(brand.slug)},"name":${JSON.stringify(brand.name)},"brand":${JSON.stringify(settings)}`);
  await put(`,"prompts":${JSON.stringify(prompts.map((p) => ({ ...p, active: !!p.active })))}`);
  await put(`,"overview":${JSON.stringify(o)}`);
  await put(`,"headlines":${JSON.stringify(headlines)}`);
  await put(`,"runs":[`);
  for (let i = 0; i < runs.length; i++) {
    const answers = await runAnswers(env, runs[i].id);
    await put(`${i ? ',' : ''}${JSON.stringify({ ...runs[i], answers })}`);
  }
  await put(`]`);
  await put(`,"audits":${JSON.stringify(audits.map((a) => ({ ...a, data: parse(a.data, null) })))}`);
  await put(`,"clarity_days":${JSON.stringify(clarity.map((c) => ({ ...c, data: parse(c.data, null) })))}`);
  await put(`,"rivals":${JSON.stringify(rivals.map((r) => ({ ...r, checks: parse(r.checks, {}), has_screenshot: !!r.has_screenshot })))}`);
  await put(`,"reports":${JSON.stringify(reports)}`);
  await put(`,"walkthroughs":${JSON.stringify(walks.map((w) => ({ ...w, items: parse(w.items, []) })))}`);
  await put(`,"questions":${JSON.stringify(questions.map((q) => ({ ...q, answerable: !!q.answerable })))}`);
  await put(`,"work_log":${JSON.stringify(work)}`);
  await put(`,"description_checks":${JSON.stringify(descs)}`);
  await put(`,"qa_notes":${JSON.stringify(notes)}}`);
}

export const exportName = (slug, day) => `insights-${slug || 'all-clients'}-${day}.json`;

// The download: one client (brands has one entry) or all of them.
export function exportResponse(env, brands, { overview, all: everyone = false, headers = {}, day }) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const put = (s) => writer.write(enc.encode(s));
  const done = (async () => {
    try {
      await put(`{"exported_at":${JSON.stringify(new Date().toISOString())},"about":${JSON.stringify(ABOUT)},"clients":[`);
      for (let i = 0; i < brands.length; i++) {
        if (i) await put(',');
        await writeBrand(env, brands[i], put, { overview });
      }
      await put(`]}`);
      await writer.close();
    } catch (e) {
      console.error('[insights] export', e);
      await writer.abort(e);
    }
  })();
  return {
    done,
    response: new Response(readable, {
      headers: {
        ...headers,
        'content-type': 'application/json; charset=utf-8',
        'content-disposition': `attachment; filename="${exportName(everyone ? '' : brands[0]?.slug, day)}"`,
        'cache-control': 'no-store',
      },
    }),
  };
}
