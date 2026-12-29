// The insights database (Cloudflare D1, binding INSIGHTS_DB).
//
// The worker creates and upgrades its own tables: there are no migration commands to run. The
// first request after a deploy checks the schema version row and applies any steps it hasn't had.
// To change the tables, add a step to STEPS (never edit one that has shipped).
//
// Times are ISO strings in UTC. Counts and tokens are integers. Lists (names to match, cited links,
// scorer output) are JSON text.

export const STEPS = [
  // 1: phase 1, the AI visibility tracker.
  [
    `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS brands (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      match_names TEXT NOT NULL DEFAULT '[]',
      match_domains TEXT NOT NULL DEFAULT '[]',
      facts TEXT NOT NULL DEFAULT '',
      flags TEXT NOT NULL DEFAULT '[]',
      groups TEXT NOT NULL DEFAULT '{}',
      launch_date TEXT,
      ga4_property TEXT NOT NULL DEFAULT '',
      uk_only INTEGER NOT NULL DEFAULT 0,
      asks_per_week INTEGER NOT NULL DEFAULT 3,
      run_weekday INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS prompts (
      id INTEGER PRIMARY KEY,
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      grp TEXT NOT NULL,
      position INTEGER NOT NULL,
      text TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS prompts_brand ON prompts (brand_id, active, position)`,
    `CREATE TABLE IF NOT EXISTS runs (
      id INTEGER PRIMARY KEY,
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      kind TEXT NOT NULL,
      week TEXT,
      engine TEXT NOT NULL,
      country TEXT NOT NULL,
      attempts INTEGER NOT NULL,
      total INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'running',
      started_at TEXT NOT NULL,
      completed_at TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS runs_brand ON runs (brand_id, started_at)`,
    `CREATE TABLE IF NOT EXISTS answers (
      id INTEGER PRIMARY KEY,
      run_id INTEGER NOT NULL REFERENCES runs(id),
      brand_id INTEGER NOT NULL,
      prompt_id INTEGER NOT NULL,
      prompt_text TEXT NOT NULL,
      grp TEXT NOT NULL,
      attempt INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      tries INTEGER NOT NULL DEFAULT 0,
      engine TEXT NOT NULL,
      model TEXT,
      text TEXT,
      citations TEXT NOT NULL DEFAULT '[]',
      searches INTEGER NOT NULL DEFAULT 0,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      error TEXT,
      claimed_at TEXT,
      asked_at TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS answers_queue ON answers (status, id)`,
    `CREATE INDEX IF NOT EXISTS answers_run ON answers (run_id, prompt_id, attempt)`,
    // One score per answer: the rule layer (brand named, domain cited, cited domains) and the model
    // layer (who is recommended, in order, and the framing flags with evidence). status: done, or
    // pending (queued for the model layer, for example after Re-score), or partial (the rule layer
    // only, because the model call failed; retried up to three times).
    `CREATE TABLE IF NOT EXISTS scores (
      answer_id INTEGER PRIMARY KEY REFERENCES answers(id),
      run_id INTEGER NOT NULL,
      version TEXT NOT NULL,
      status TEXT NOT NULL,
      tries INTEGER NOT NULL DEFAULT 0,
      brand_named INTEGER NOT NULL DEFAULT 0,
      brand_position INTEGER,
      domain_cited INTEGER NOT NULL DEFAULT 0,
      cited_domains TEXT NOT NULL DEFAULT '[]',
      recommended TEXT NOT NULL DEFAULT '[]',
      above TEXT NOT NULL DEFAULT '[]',
      flags TEXT NOT NULL DEFAULT '[]',
      model TEXT,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      error TEXT,
      scored_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS scores_queue ON scores (status, tries)`,
    `CREATE INDEX IF NOT EXISTS scores_run ON scores (run_id)`,
  ],
  // 2: a phone screenshot of each brand's homepage, for the summary (screen.js).
  [
    `CREATE TABLE IF NOT EXISTS shots (
      brand_id INTEGER PRIMARY KEY REFERENCES brands(id),
      url TEXT NOT NULL,
      type TEXT NOT NULL,
      image BLOB NOT NULL,
      taken_at TEXT NOT NULL
    )`,
  ],
  // 3: the colour behind the top of the page, so the phone's status bar matches it, as Safari does.
  [`ALTER TABLE shots ADD COLUMN tint TEXT`],
  // 4: reports (phase 2, reports.js). Each keeps its own copy of the numbers in `data`.
  [
    `CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY,
      token TEXT NOT NULL UNIQUE,
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      run_id INTEGER NOT NULL,
      before_run_id INTEGER,
      data TEXT NOT NULL,
      recommendations TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      withdrawn_at TEXT,
      recipient_name TEXT NOT NULL DEFAULT '',
      recipient_email TEXT NOT NULL DEFAULT '',
      drive_file_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      approved_at TEXT,
      sent_at TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS reports_brand ON reports (brand_id, created_at)`,
  ],
  // 5: GA4 audits with Search Console (phase 3, audit.js). A brand gets its Search Console property
  // (sc-domain:example.com or a URL prefix) and the GA4 event it is judged on: empty for a shop
  // (purchases), or a lead event such as generate_lead. An audit keeps its totals in `data`.
  // A GA4 report points at its audit (audit_id; run_id is 0 for these).
  [
    `ALTER TABLE brands ADD COLUMN gsc_site TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE brands ADD COLUMN ga4_goal TEXT NOT NULL DEFAULT ''`,
    `CREATE TABLE IF NOT EXISTS audits (
      id INTEGER PRIMARY KEY,
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS audits_brand ON audits (brand_id, created_at)`,
    `ALTER TABLE reports ADD COLUMN audit_id INTEGER`,
  ],
  // 6: competitors' sites (competitors.js): the last check of each one, with a phone screenshot.
  [
    `CREATE TABLE IF NOT EXISTS rivals (
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      rkey TEXT NOT NULL,
      name TEXT NOT NULL,
      domain TEXT NOT NULL,
      checks TEXT NOT NULL DEFAULT '{}',
      type TEXT,
      image BLOB,
      tint TEXT,
      checked_at TEXT NOT NULL,
      PRIMARY KEY (brand_id, rkey)
    )`,
  ],
  // 7: Microsoft Clarity (clarity.js). The brand's Clarity project id (for links only; the token is
  // a Cloudflare secret), one saved snapshot a day, and phone screenshots of the pages it flags.
  [
    `ALTER TABLE brands ADD COLUMN clarity_project TEXT NOT NULL DEFAULT ''`,
    `CREATE TABLE IF NOT EXISTS clarity_days (
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      day TEXT NOT NULL,
      data TEXT NOT NULL,
      fetched_at TEXT NOT NULL,
      PRIMARY KEY (brand_id, day)
    )`,
    `CREATE TABLE IF NOT EXISTS page_shots (
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      url TEXT NOT NULL,
      type TEXT,
      image BLOB,
      tint TEXT,
      taken_at TEXT NOT NULL,
      PRIMARY KEY (brand_id, url)
    )`,
  ],
  // 8: the brand's cover image for the Overview (cover.js): its lifestyle image, taken from the
  // address in Settings or the image the homepage shares (og:image), kept here because the pages
  // only show images from this site.
  [
    `ALTER TABLE brands ADD COLUMN cover_url TEXT NOT NULL DEFAULT ''`,
    `CREATE TABLE IF NOT EXISTS covers (
      brand_id INTEGER PRIMARY KEY REFERENCES brands(id),
      src TEXT NOT NULL,
      type TEXT NOT NULL,
      image BLOB NOT NULL,
      fetched_at TEXT NOT NULL
    )`,
  ],
  // 9: the Overview's headline and standfirst per issue (headline.js): the written draft, or
  // Anthony's own words once he edits it. An issue is the latest run plus the latest audit.
  [
    `CREATE TABLE IF NOT EXISTS headlines (
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      ikey TEXT NOT NULL,
      title TEXT NOT NULL,
      standfirst TEXT NOT NULL,
      source TEXT NOT NULL,
      model TEXT,
      created_at TEXT NOT NULL,
      PRIMARY KEY (brand_id, ikey)
    )`,
  ],
  // 10: the whole homepage, top to bottom, for the Overview's scrolling phone (screen.js); and
  // per brand, searches and sites to leave out of the advice (one per line, set in Settings).
  [`ALTER TABLE shots ADD COLUMN tall BLOB`, `ALTER TABLE shots ADD COLUMN tall_type TEXT`, `ALTER TABLE brands ADD COLUMN ignore_list TEXT NOT NULL DEFAULT ''`],
  // 11: QA notes (qa.js): notes Anthony leaves on any admin page while checking it, kept here and
  // never on GitHub (the pages show client data). target: where on the page, as the comment tool
  // describes it. brand_slug: the client the page belongs to, '' for pages that aren't one client's.
  [
    `CREATE TABLE IF NOT EXISTS qa_notes (
      id INTEGER PRIMARY KEY,
      path TEXT NOT NULL,
      brand_slug TEXT NOT NULL DEFAULT '',
      target TEXT NOT NULL DEFAULT '{}',
      text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      done_at TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS qa_notes_open ON qa_notes (status, created_at)`,
  ],
  // 12: the client view (client.js): the tabs this client doesn't see, set in Settings (JSON list
  // of client paths, for example ["behaviour"]). Empty: every tab with data behind it.
  [`ALTER TABLE brands ADD COLUMN client_hidden TEXT NOT NULL DEFAULT '[]'`],
  // 13: the site walkthrough (walkthrough.js): a dated checklist per client, each check working,
  // to fix or doesn't apply, with a note. items is a JSON list of { key, label, status, note }.
  [
    `CREATE TABLE IF NOT EXISTS walkthroughs (
      id INTEGER PRIMARY KEY,
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      done_on TEXT NOT NULL,
      items TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS walkthroughs_brand ON walkthroughs (brand_id, done_on)`,
  ],
  // 14: the client's private link (client.js): /c/<client_token>/ opens the client view with no
  // login. Empty until Anthony makes one; a new one replaces it, and off empties it.
  [`ALTER TABLE brands ADD COLUMN client_token TEXT NOT NULL DEFAULT ''`, `CREATE INDEX IF NOT EXISTS brands_client_token ON brands (client_token)`],
  // 15: questions the client asks about their report (chat.js), with the answer given. source:
  // 'client' (counts towards the month) or 'preview' (Anthony's own). note: why an answer was
  // replaced with "ask Anthony", if it was.
  [
    `CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY,
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      asked_at TEXT NOT NULL,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      answerable INTEGER NOT NULL DEFAULT 1,
      source TEXT NOT NULL,
      model TEXT,
      note TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS questions_brand ON questions (brand_id, asked_at)`,
  ],
  // 16: what an enquiry is worth to a service business, in whole pounds, set by Anthony from what
  // the client tells him. 0 means not set: no value is shown anywhere.
  [`ALTER TABLE brands ADD COLUMN enquiry_value INTEGER NOT NULL DEFAULT 0`],
  // 17: the work log: dated lines of what was done for a client, for "Since last issue".
  [
    `CREATE TABLE IF NOT EXISTS work_log (id INTEGER PRIMARY KEY AUTOINCREMENT, brand_id INTEGER NOT NULL, done_on TEXT NOT NULL, text TEXT NOT NULL, created_at TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS work_log_brand ON work_log (brand_id, done_on)`,
  ],
  // 18: one goal per client, measured by one of the Overview's numbers (work.js).
  [
    `ALTER TABLE brands ADD COLUMN goal_text TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE brands ADD COLUMN goal_metric TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE brands ADD COLUMN goal_target INTEGER`,
    `ALTER TABLE brands ADD COLUMN goal_by TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE brands ADD COLUMN goal_start INTEGER`,
    `ALTER TABLE brands ADD COLUMN goal_start_on TEXT NOT NULL DEFAULT ''`,
  ],
  // 19: Anthony's check of how the AI describes a client: right, or wrong with what is true.
  [`CREATE TABLE IF NOT EXISTS desc_checks (brand_id INTEGER NOT NULL, key TEXT NOT NULL, status TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', checked_on TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (brand_id, key))`],
  // 20: the homepage of whoever is named most, retaken when each run finishes (topshot.js): the
  // whole page for a competitor too, so it scrolls; and which business it was, on the run.
  [
    `ALTER TABLE rivals ADD COLUMN tall BLOB`,
    `ALTER TABLE rivals ADD COLUMN tall_type TEXT`,
    `ALTER TABLE runs ADD COLUMN top_key TEXT`,
    `ALTER TABLE runs ADD COLUMN top_shot_at TEXT`,
  ],
  // 21: how each site the answers cite is sorted, by hand (sources.js): a competitor's own site,
  // somewhere to get listed, or nothing to do. A site with no row is sorted by rule.
  [`CREATE TABLE IF NOT EXISTS sources (brand_id INTEGER NOT NULL, domain TEXT NOT NULL, kind TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (brand_id, domain))`],
  // 22: the web searches an assistant ran before each answer, in its own words (a JSON list).
  [`ALTER TABLE answers ADD COLUMN queries TEXT`],
  // 23: a run that ended with fewer than half its answers isn't a result (runner.js RUN_ENDED).
  // The ones already saved as complete are marked the same way, so no page reads them.
  [`UPDATE runs SET status = CASE WHEN EXISTS (SELECT 1 FROM answers a WHERE a.run_id = runs.id AND a.status = 'cancelled') THEN 'cancelled' ELSE 'failed' END
    WHERE status = 'complete' AND total > 0 AND (SELECT count(*) FROM answers a WHERE a.run_id = runs.id AND a.status IN ('done', 'none')) * 2 < total`],
  // 24: answers scored by rule only don't count either (runner.js RUN_ENDED), so a run already
  // saved as complete on mostly rule-only scores is marked failed. Re-score brings it back.
  [`UPDATE runs SET status = 'failed'
    WHERE status = 'complete' AND total > 0 AND (SELECT count(*) FROM answers a WHERE a.run_id = runs.id AND (a.status = 'none'
      OR (a.status = 'done' AND EXISTS (SELECT 1 FROM scores s WHERE s.answer_id = a.id AND s.status = 'done')))) * 2 < total`],
  // 25: the whole page, top to bottom, for the page on the Overview's shop floor (clarity.js), so
  // it scrolls like the homepage does.
  [`ALTER TABLE page_shots ADD COLUMN tall BLOB`, `ALTER TABLE page_shots ADD COLUMN tall_type TEXT`],
  // 26: Shopify (shopify.js): the store's address on the brand, and each day's order totals.
  [
    `ALTER TABLE brands ADD COLUMN shopify_domain TEXT NOT NULL DEFAULT ''`,
    `CREATE TABLE IF NOT EXISTS shopify_days (
      brand_id INTEGER NOT NULL,
      day TEXT NOT NULL,
      data TEXT NOT NULL,
      saved_at TEXT NOT NULL,
      PRIMARY KEY (brand_id, day)
    )`,
  ],
  // 27: a store's token, kept when its owner presses Install on Anthony's app (shopify.js).
  [
    `CREATE TABLE IF NOT EXISTS shopify_tokens (
      brand_id INTEGER PRIMARY KEY,
      shop TEXT NOT NULL,
      token TEXT NOT NULL,
      scope TEXT NOT NULL DEFAULT '',
      saved_at TEXT NOT NULL
    )`,
  ],
  // 28: cited sites sorted by AI as well as by hand (sources.js autoSort); a hand mark always wins.
  // brands.sources_sorted_at says when its sites were last sorted, so each new run is sorted once.
  [`ALTER TABLE sources ADD COLUMN who TEXT NOT NULL DEFAULT 'hand'`, `ALTER TABLE brands ADD COLUMN sources_sorted_at TEXT`],
  // 29: the prompt finder (promptfinder.js). A find runs in steps from the cron; its ideas wait on
  // the Prompts page until they're added to the list or dropped.
  [
    `CREATE TABLE IF NOT EXISTS prompt_finds (
      id INTEGER PRIMARY KEY,
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      status TEXT NOT NULL,
      step TEXT NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      error TEXT,
      claimed_at TEXT,
      started_at TEXT NOT NULL,
      finished_at TEXT,
      updated_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS prompt_finds_brand ON prompt_finds (brand_id, id)`,
    `CREATE TABLE IF NOT EXISTS prompt_ideas (
      id INTEGER PRIMARY KEY,
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      find_id INTEGER NOT NULL,
      position INTEGER NOT NULL,
      text TEXT NOT NULL,
      stage TEXT NOT NULL,
      why TEXT NOT NULL DEFAULT '',
      evidence TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS prompt_ideas_brand ON prompt_ideas (brand_id, status, position)`,
  ],
  // 30: intents. An idea is one thing a buyer wants to know, worded up to three ways; each wording
  // added becomes a prompt tagged with the intent, so the AI page can add its answers up.
  [`ALTER TABLE prompt_ideas ADD COLUMN wordings TEXT NOT NULL DEFAULT '[]'`, `ALTER TABLE prompts ADD COLUMN intent TEXT`],
  // 31: a review of the whole list: a verdict (keep, reword, drop) on each prompt already tracked.
  [`ALTER TABLE prompt_ideas ADD COLUMN verdict TEXT`, `ALTER TABLE prompt_ideas ADD COLUMN prompt_text TEXT`],
  // 32: how often the scheduled run comes round: every 1, 2 or 4 weeks (brands.active still
  // switches it off altogether).
  [`ALTER TABLE brands ADD COLUMN run_every INTEGER NOT NULL DEFAULT 2`],
  // 33: who buys from the client: up to five customer groups in priority order, a JSON list. The
  // prompt finder words questions for them and Pick the best takes their topics first.
  [`ALTER TABLE brands ADD COLUMN buyers TEXT NOT NULL DEFAULT '[]'`],
  // 34: the day Google Analytics started counting differently (a new site, consent, a new tag), and
  // why, as JSON { on, what }. GA4 changes across that day are not shown (audit.js countingView).
  [`ALTER TABLE brands ADD COLUMN counting_change TEXT NOT NULL DEFAULT ''`],
  // 35: content gaps (gaps.js), Anthony's own page. A scan reads the questions and saves its report;
  // a gap is kept across scans by its title (key) with its status (new, picked, done, dismissed);
  // replies he posts are logged so he can see which stay up. His notes live in meta (gaps_work).
  [
    `CREATE TABLE IF NOT EXISTS gap_scans (
      id INTEGER PRIMARY KEY,
      status TEXT NOT NULL,
      why TEXT NOT NULL,
      week TEXT,
      data TEXT NOT NULL DEFAULT '{}',
      error TEXT,
      started_at TEXT NOT NULL,
      finished_at TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS gaps (
      id INTEGER PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      scan_id INTEGER NOT NULL,
      total INTEGER NOT NULL DEFAULT 0,
      data TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS gap_replies (
      id INTEGER PRIMARY KEY,
      url TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      posted_on TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'up',
      checked_on TEXT,
      created_at TEXT NOT NULL
    )`,
  ],
  // 36: store snapshots (snapshot.js): what a new enquiry's website runs on, by the lead's token in
  // the documents admin. src is form (an enquiry) or hand (the button on the Leads page); status
  // moves queued, read, done or failed; day is the UK day it ran, for the daily cap. The pictures
  // sit in rows of their own, as a whole-page picture nearly fills a row.
  [
    `CREATE TABLE IF NOT EXISTS snapshots (
      lead_token TEXT PRIMARY KEY,
      url TEXT NOT NULL,
      src TEXT NOT NULL DEFAULT 'form',
      status TEXT NOT NULL,
      tries INTEGER NOT NULL DEFAULT 0,
      error TEXT,
      data TEXT NOT NULL DEFAULT '{}',
      day TEXT,
      told_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS snapshot_shots (
      lead_token TEXT NOT NULL,
      kind TEXT NOT NULL,
      type TEXT NOT NULL,
      image BLOB NOT NULL,
      PRIMARY KEY (lead_token, kind)
    )`,
  ],
  // 37: the enquiry email waits for its snapshot (29 December 2026). notice holds what the form sent, as JSON, for
  // the few minutes until the email goes, and is wiped as it is sent; notify_by is when the email goes regardless.
  [
    `ALTER TABLE snapshots ADD COLUMN notice TEXT`,
    `ALTER TABLE snapshots ADD COLUMN notify_by TEXT`,
    `ALTER TABLE snapshots ADD COLUMN notice_tries INTEGER NOT NULL DEFAULT 0`,
  ],
  // 38: the link-up with docs, steps 2 to 4 (pictures.js, pack.js; 29 December 2026). A client is tied to its
  // docs project by the quote's key. `pictures` holds the same pages photographed at each stage (before,
  // launch, d30, d90, now), one row per stage, page and device; a row with status 'find' is a stage still
  // waiting for its pages to be found. `picture_pages` is the site and the pages every stage uses.
  [
    `ALTER TABLE brands ADD COLUMN docs_key TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE brands ADD COLUMN picture_pages TEXT NOT NULL DEFAULT '{}'`,
    `ALTER TABLE brands ADD COLUMN needs_approval INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE brands ADD COLUMN pack_told_at TEXT`,
    `CREATE INDEX IF NOT EXISTS brands_docs_key ON brands (docs_key)`,
    `CREATE TABLE IF NOT EXISTS pictures (
      brand_id INTEGER NOT NULL REFERENCES brands(id),
      stage TEXT NOT NULL,
      page TEXT NOT NULL,
      device TEXT NOT NULL,
      url TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      tries INTEGER NOT NULL DEFAULT 0,
      error TEXT,
      type TEXT,
      image BLOB,
      queued_at TEXT NOT NULL,
      taken_at TEXT,
      PRIMARY KEY (brand_id, stage, page, device)
    )`,
    `CREATE INDEX IF NOT EXISTS pictures_status ON pictures (status, queued_at)`,
  ],
];

export const SCHEMA_VERSION = STEPS.length;

// Checked once per worker instance. A failed check is retried on the next request.
let ready = null;

export function db(env) {
  if (!env.INSIGHTS_DB) throw new Error('The insights database is not connected (INSIGHTS_DB binding).');
  return env.INSIGHTS_DB;
}

export async function ensureSchema(env) {
  if (!ready) ready = upgrade(db(env)).catch((e) => { ready = null; throw e; });
  return ready;
}

async function upgrade(d) {
  let version = 0;
  try {
    const row = await d.prepare(`SELECT value FROM meta WHERE key = 'schema'`).first();
    version = Number(row?.value || 0);
  } catch {
    version = 0; // No meta table yet: a new database.
  }
  for (let v = version; v < STEPS.length; v++) {
    await d.batch([
      ...STEPS[v].map((sql) => d.prepare(sql)),
      d.prepare(`INSERT INTO meta (key, value) VALUES ('schema', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(String(v + 1)),
    ]);
  }
  return STEPS.length;
}

export const now = () => new Date().toISOString();

export function parse(text, fallback) {
  if (text == null || text === '') return fallback;
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

// A brand row with its JSON fields read.
// Who buys from a client: up to five short group names, in priority order.
export const MAX_BUYERS = 5;
export function buyersOf(list) {
  const seen = new Set();
  const out = [];
  for (const x of Array.isArray(list) ? list : String(list || '').split(/\r?\n/)) {
    const t = String(x || '').replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const k = t.toLowerCase();
    if (!t || seen.has(k)) continue;
    seen.add(k);
    out.push(t);
    if (out.length >= MAX_BUYERS) break;
  }
  return out;
}

// When GA4 started counting differently: { on: 'YYYY-MM-DD', what } or null.
export function countingOf(v) {
  const on = String(v?.on || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(on)) return null;
  return { on, what: String(v?.what || '').replace(/\s+/g, ' ').trim().slice(0, 300) };
}

export function brandOf(row) {
  if (!row) return null;
  return {
    ...row,
    match_names: parse(row.match_names, []),
    match_domains: parse(row.match_domains, []),
    flags: parse(row.flags, []),
    groups: parse(row.groups, {}),
    buyers: buyersOf(parse(row.buyers, [])),
    counting: countingOf(parse(row.counting_change, null)),
  };
}

export async function getBrand(env, slug) {
  return brandOf(await db(env).prepare(`SELECT * FROM brands WHERE slug = ?`).bind(slug).first());
}

export async function listBrands(env) {
  const { results } = await db(env)
    .prepare(`SELECT b.*, (SELECT count(*) FROM prompts p WHERE p.brand_id = b.id AND p.active = 1) AS prompt_count,
      (SELECT max(started_at) FROM runs r WHERE r.brand_id = b.id) AS last_run
      FROM brands b ORDER BY b.name`)
    .all();
  return results.map(brandOf);
}

export async function getPrompts(env, brandId) {
  const { results } = await db(env)
    .prepare(`SELECT id, grp, position, text FROM prompts WHERE brand_id = ? AND active = 1 ORDER BY position`)
    .bind(brandId)
    .all();
  return results;
}
