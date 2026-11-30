// When a run finishes, the homepage of whoever it names most is photographed again, so the picture
// beside "Who ChatGPT names" (and on the Competitors tab) is always the leader's, and always fresh.
// The cron takes one a tick. The same business leading several engines' runs is photographed once:
// a picture under two hours old is kept. The client's own homepage is retaken the same way.
import { db, now, brandOf } from './db.js';
import { competitorsOf, checkRival, rivalSites } from './competitors.js';
import { takeScreen, screenInfo, homepageOf } from './screen.js';

const FRESH_MS = 2 * 60 * 60 * 1000;
const fresh = (at) => at && Date.now() - Date.parse(at) < FRESH_MS;

export async function topShots(env, limit = 1) {
  if (env.INSIGHTS_FAKE_AI !== '1' && !env.BROWSER) return [];
  const d = db(env);
  const since = new Date(Date.now() - 2 * 86400000).toISOString();
  const { results: runs } = await d
    .prepare(`SELECT id, brand_id FROM runs WHERE status = 'complete' AND top_shot_at IS NULL AND completed_at > ? ORDER BY completed_at LIMIT ?`)
    .bind(since, limit)
    .all();
  const done = [];
  for (const run of runs) {
    let key = '';
    try {
      const brand = brandOf(await d.prepare(`SELECT * FROM brands WHERE id = ?`).bind(run.brand_id).first());
      const { results: rows } = await d
        .prepare(`SELECT a.id, a.prompt_text, a.grp, a.status, a.citations, s.status AS s_status, s.brand_named, s.brand_position, s.recommended
          FROM answers a LEFT JOIN scores s ON s.answer_id = a.id WHERE a.run_id = ? ORDER BY a.id`)
        .bind(run.id)
        .all();
      const top = brand ? competitorsOf(rows, brand).top : null;
      if (top?.isBrand) {
        key = top.key;
        if (homepageOf(brand) && !fresh((await screenInfo(env, brand.id))?.taken_at)) await takeScreen(env, brand);
      } else if (top) {
        key = top.key;
        const was = (await rivalSites(env, brand.id)).get(top.key);
        const site = top.site || was?.domain || '';
        if (site && !(was?.has_image && fresh(was.checked_at))) await checkRival(env, brand, top.key, top.name, site);
      }
    } catch (e) {
      console.error('[insights] top shot', run.id, e.message);
    }
    await d.prepare(`UPDATE runs SET top_key = ?, top_shot_at = ? WHERE id = ?`).bind(key, now(), run.id).run();
    done.push(run.id);
  }
  return done;
}

// Their sites, kept fresh without pressing anything: one competitor a cron tick, from each client's
// latest finished ChatGPT run, plus whoever leads each other assistant's latest run. The top five with a known website are checked (homepage screenshot,
// schema, llms.txt, robots.txt) once a week. Each check is one Browser Rendering screenshot, about
// 15 seconds of the free 10 minutes a day; the fetches cost nothing.
const WEEK_MS = 7 * 86400000;
const DAY_MS = 86400000;
export async function rivalSweep(env) {
  if (env.INSIGHTS_FAKE_AI !== '1' && !env.BROWSER) return null;
  const d = db(env);
  const { results: latest } = await d
    .prepare(`SELECT r.id, r.brand_id, r.engine FROM runs r JOIN brands b ON b.id = r.brand_id WHERE r.status = 'complete'
      AND r.started_at = (SELECT max(started_at) FROM runs WHERE brand_id = r.brand_id AND engine = r.engine AND status = 'complete')
      ORDER BY r.brand_id, r.engine = 'chatgpt' DESC, r.engine`)
    .all();
  for (const run of latest) {
    const brand = brandOf(await d.prepare(`SELECT * FROM brands WHERE id = ?`).bind(run.brand_id).first());
    if (!brand) continue;
    const { results: rows } = await d
      .prepare(`SELECT a.id, a.prompt_text, a.grp, a.status, a.citations, s.status AS s_status, s.brand_named, s.brand_position, s.recommended
        FROM answers a LEFT JOIN scores s ON s.answer_id = a.id WHERE a.run_id = ? ORDER BY a.id`)
      .bind(run.id)
      .all();
    const sites = await rivalSites(env, brand.id);
    // ChatGPT's top five fill Their sites; every other assistant's leader is the picture on its page.
    const c = competitorsOf(rows, brand);
    const list = run.engine === 'chatgpt' ? c.rivals.slice(0, 5) : c.top && !c.top.isBrand ? [c.top] : [];
    const due = list.find((r) => {
      const was = sites.get(r.key);
      // Checked once a week; a check that got no screenshot (a slow or blocked homepage) is tried again the next day.
      return (r.site || was?.domain) && !(was?.checked_at && Date.now() - Date.parse(was.checked_at) < (was.has_image || was.checks?.shotBlocked ? WEEK_MS : DAY_MS));
    });
    if (!due) continue;
    try {
      await checkRival(env, brand, due.key, due.name, due.site || sites.get(due.key).domain);
      return { brand: brand.id, rival: due.key };
    } catch (e) {
      console.error('[insights] rival sweep', brand.id, e.message);
      return null;
    }
  }
  return null;
}
