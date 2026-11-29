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
