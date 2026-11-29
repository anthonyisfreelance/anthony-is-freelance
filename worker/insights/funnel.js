// The funnel: how many visits reach each step, for the whole site, by channel and by country.
//
// Every figure is a count of visits (GA4 sessions) that included the step's event, so the steps
// share one unit and read down as "of 100 visits, 12 added something to the basket". Nothing is
// scored or estimated: a step GA4 doesn't record shows as "not tracked", and the tracking check
// says so in plain words, for Anthony to flag to the client.
//
// A shop: visits, looked at a product, added to basket, reached checkout, ordered.
// A service: visits, started a form (only when GA4 records it), sent an enquiry.

export const FUNNEL_RULES = {
  // A channel or country needs this many visits for its rates to show: fewer, and one order
  // swings the rate.
  minVisits: 50,
  // Rows shown by channel and by country; the rest are added up as "Everything else".
  channels: 7,
  countries: 5,
  // A later step reached by more visits than the step before it (by over this much) means the
  // earlier step is under-counted.
  overCount: 1.1,
  // Below this many visits the tracking check says nothing.
  minSessions: 200,
};

export function stepsFor(goal) {
  if (goal.shop) {
    return [
      { key: 'visits', label: 'Visits', event: null },
      { key: 'viewed', label: 'Looked at a product', event: 'view_item' },
      { key: 'basket', label: 'Added to basket', event: 'add_to_cart' },
      { key: 'checkout', label: 'Reached checkout', event: 'begin_checkout' },
      { key: 'ordered', label: 'Ordered', event: 'purchase' },
    ];
  }
  return [
    { key: 'visits', label: 'Visits', event: null },
    { key: 'form', label: 'Started a form', event: 'form_start', optional: true },
    { key: 'sent', label: 'Sent an enquiry', event: goal.event || null },
  ];
}

// GA4's channel groups, in plain words.
const CHANNELS = {
  'Organic Search': 'Search',
  'Paid Search': 'Paid search',
  'Organic Social': 'Social',
  'Paid Social': 'Paid social',
  Direct: 'Direct',
  Email: 'Email',
  Referral: 'Other websites',
  'Organic Shopping': 'Shopping',
  'Paid Shopping': 'Paid shopping',
  'Organic Video': 'Video',
  'Paid Video': 'Paid video',
  Display: 'Display ads',
  'Cross-network': 'Paid, mixed',
  'Paid Other': 'Paid, other',
  Affiliates: 'Affiliates',
  SMS: 'Text messages',
  'Mobile Push Notifications': 'App notifications',
  Unassigned: 'Unknown',
};
export const channelName = (g) => CHANNELS[g] || g || 'Unknown';

const empty = (steps) => Object.fromEntries(steps.map((s) => [s.key, 0]));

// One row (whole site, a channel or a country) in each period: { now: {visits, ...}, before }.
function rowsBy(totals, byEvent, dim, steps, name = (v) => v) {
  const out = new Map();
  const get = (k) => {
    if (!out.has(k)) out.set(k, { name: k, now: empty(steps), before: null });
    return out.get(k);
  };
  const slot = (row, range) => {
    if (range !== 'before') return row.now;
    row.before = row.before || empty(steps);
    return row.before;
  };
  for (const r of totals || []) slot(get(name(r[dim])), r.range).visits += r.sessions || 0;
  for (const r of byEvent || []) {
    const step = steps.find((s) => s.event && s.event === r.eventName);
    if (step) slot(get(name(r[dim])), r.range)[step.key] += r.sessions || 0;
  }
  return [...out.values()];
}

// The biggest rows by visits, with the rest added together.
function topWithRest(rows, n, steps, restName = 'Everything else') {
  const sorted = [...rows].sort((a, b) => b.now.visits - a.now.visits);
  const top = sorted.slice(0, n);
  const rest = sorted.slice(n);
  if (!rest.length) return top;
  const add = (k) => (rest.some((r) => r[k]) ? rest.reduce((acc, r) => (r[k] ? Object.fromEntries(steps.map((s) => [s.key, acc[s.key] + r[k][s.key]])) : acc), empty(steps)) : null);
  return [...top, { name: restName, now: add('now'), before: add('before'), rest: true }];
}

// The funnel from the audit's rows. events: { eventName, sessions, range } for the whole site;
// totals: the site's visits { now, before }; the rest from funnelRequests (by channel, by country).
export function funnelOf({ goal, events, totals, channelTotals, channelEvents, countryTotals = null, countryEvents = null, compare = false }) {
  const steps = stepsFor(goal);
  const site = (range) => {
    const o = empty(steps);
    o.visits = range === 'before' ? totals.before?.sessions || 0 : totals.now.sessions || 0;
    for (const s of steps) if (s.event) o[s.key] = (events || []).filter((r) => r.eventName === s.event && (range === 'before' ? r.range === 'before' : r.range !== 'before')).reduce((n, r) => n + (r.sessions || 0), 0);
    return o;
  };
  const all = { now: site('now'), before: compare ? site('before') : null };
  // A step is tracked when its event shows up at all in the period. An optional step that isn't
  // tracked (a service's form start) is left out rather than shown as missing.
  const tracked = Object.fromEntries(steps.map((s) => [s.key, !s.event ? true : all.now[s.key] > 0]));
  const shown = steps.filter((s) => tracked[s.key] || !s.optional);
  const channels = topWithRest(rowsBy(channelTotals, channelEvents, 'sessionDefaultChannelGroup', shown, channelName), FUNNEL_RULES.channels, shown);
  const countries = countryTotals ? topWithRest(rowsBy(countryTotals, countryEvents, 'country', shown), FUNNEL_RULES.countries, shown, 'Everywhere else') : null;
  return { shop: goal.shop, steps: shown, tracked, all, channels, countries, check: funnelCheck(shown, all.now, tracked, goal) };
}

// Is each step recorded, and do the steps make sense in order? Plain lines for the report.
export function funnelCheck(steps, now, tracked, goal) {
  const R = FUNNEL_RULES;
  const lines = [];
  if ((now.visits || 0) < R.minSessions) return { level: 'ok', lines };
  const missing = steps.filter((s) => s.event && !tracked[s.key]);
  if (goal.shop) {
    for (const s of missing) lines.push(`${s.label} isn't tracked: GA4 records no ${s.event} events.`);
    const seen = steps.filter((s) => s.event && tracked[s.key]);
    for (let i = 1; i < seen.length; i++) {
      const a = seen[i - 1];
      const b = seen[i];
      if (now[a.key] > 0 && now[b.key] > now[a.key] * R.overCount) {
        lines.push(
          b.key === 'checkout'
            ? `More visits reach checkout (${now[b.key]}) than add to basket (${now[a.key]}). Some people skip the basket with Buy it now or Shop Pay, but this many means add to basket is under-counted.`
            : `More visits reach "${b.label.toLowerCase()}" (${now[b.key]}) than "${a.label.toLowerCase()}" (${now[a.key]}), so "${a.label.toLowerCase()}" is under-counted.`,
        );
      }
    }
  } else if (!goal.event) {
    lines.push('No enquiry is tracked: GA4 has no key event for a form being sent. Mark the form\'s event as a key event in GA4.');
  } else if (!tracked.sent) {
    lines.push(`Enquiries aren't recorded: GA4 has no "${goal.event}" events in this period.`);
  }
  const allShopSteps = goal.shop && ['viewed', 'basket', 'checkout'].every((k) => !tracked[k]);
  const level = !lines.length ? 'ok' : allShopSteps || (!goal.shop && (!goal.event || !tracked.sent)) ? 'bad' : 'care';
  return { level, lines };
}

// A rate as a share of visits, or null when there's too little to go on or the step isn't tracked.
export function stepRate(row, key, tracked = true) {
  if (!row || !tracked || !(row.visits >= FUNNEL_RULES.minVisits)) return null;
  return (row[key] / row.visits) * 100;
}

// The biggest drop between two tracked steps that follow each other, as a share of the first.
export function biggestDrop(f) {
  const seen = f.steps.filter((s) => f.tracked[s.key]);
  let worst = null;
  for (let i = 1; i < seen.length; i++) {
    const a = seen[i - 1];
    const b = seen[i];
    const from = f.all.now[a.key];
    if (!from) continue;
    const lost = Math.max(0, 1 - f.all.now[b.key] / from);
    if (!worst || lost > worst.lost) worst = { from: a, to: b, lost };
  }
  return worst;
}
