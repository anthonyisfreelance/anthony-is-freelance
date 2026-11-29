// Found in AI: the overview of every AI assistant, before each one's own page. One number each, how
// often it names the client, counted the same way as everywhere else and never blended across
// assistants, because each one answers differently.
import { esc } from '../docs/shared.js';
import { competitorsOf } from './competitors.js';
import { engineName } from './engine.js';
import { tabHero } from './hero.js';
import { stat } from './parts.js';

const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const unitOf = (e) => (e === 'google_aio' ? 'AI Overviews' : 'answers');

// items: [{ engine, rows, prevRows }] for each assistant with a finished run, latest first.
export function aiAllTab({ brand, items = [], href = (e) => e }) {
  const list = items.map((it) => ({ ...it, c: competitorsOf(it.rows, brand, it.prevRows) })).filter((x) => x.c.n);
  if (!list.length) return '<p class="empty">No finished runs yet. Each assistant shows here once its first run finishes.</p>';
  const rate = (c) => c.me.rate;
  const n = list.length;
  const leads = list.filter((x) => x.c.me.answers && x.c.place === 1);
  const title = n === 1
    ? (leads.length ? `Named most by ${engineName(list[0].engine)}` : `Not named most by ${engineName(list[0].engine)} yet`)
    : leads.length === n ? `Named most by all ${n} assistants` : leads.length ? `Named most by ${leads.length} of ${n} assistants` : 'Not named most by any assistant yet';
  const sorted = [...list].sort((a, b) => rate(b.c) - rate(a.c));
  const said = (x) => `in ${x.c.me.answers} of ${x.c.n} ${unitOf(x.engine)} (${rate(x.c)}%)`;
  const copy = n === 1
    ? `${engineName(list[0].engine)} named you ${said(list[0])}.`
    : `${engineName(sorted[0].engine)} names you most often, ${said(sorted[0])}. ${engineName(sorted[n - 1].engine)} least, ${said(sorted[n - 1])}.`;
  const stats = list.map(({ engine, c }) => {
    const was = c.me.before?.rate;
    const d = was == null ? null : rate(c) - was;
    const chg = d == null ? null : { text: d ? `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} ${Math.abs(d) === 1 ? 'point' : 'points'} on the run before` : 'Same as the run before', dir: Math.sign(d), cls: d > 0 ? 'good' : d < 0 ? 'bad' : '' };
    const place = c.me.answers ? `${c.tied?.length ? 'Joint ' : ''}${ordinal(c.place)} of ${c.field}.` : 'Not named.';
    const lead = c.top && !c.top.isBrand ? ` ${c.top.name} is named most, in ${c.top.answers}.` : '';
    return stat({ value: `${rate(c)}%`, label: engineName(engine), about: 'assistant', chg, caption: `${c.me.answers} of ${c.n} ${unitOf(engine)}. ${place}${lead}`, href: href(engine), linkText: 'Open' });
  });
  return `${tabHero({ eyebrow: 'Every assistant, side by side', title, copy: esc(copy) })}
  <section class="ov-sec ai-all"><dl class="ov-stats">${stats.join('')}</dl>
    <p class="ov-body">Each assistant is asked the same questions, several times, and counted on its own: they answer differently, so the numbers are never added together. Google AI Overviews checks your top Google searches instead.</p></section>`;
}
