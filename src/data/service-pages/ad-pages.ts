// Shared lines for the hidden Google Ads pages (30 December 2026): migrations-ad.ts, bespoke-ad.ts and
// redesign-ad.ts. They live in one place so the same claim reads the same on all three.
//
// The voice was signed off by Anthony on the migration ad page's cost table that day ("superior, confident
// but actually factually correct"), and he asked for the other ad pages in the same structure and wording:
//   - the strongest true fact, said plainly: a named client, a result, a time, an award with its year
//   - one team, "an expert team of independents": he designs, his long-standing build partners build, and
//     specialists join when a project needs them. Never the build partners as a second entity.
//   - prices are for the design ("Design from £5,000 + VAT"), and the build is quoted alongside it
//   - one call to action on every section, "Get a quote", which opens the form in place
// "One seamless project" is his own line from the hub's developer FAQ (15 December 2026).
//
// Every store named in a "together we" line was built by the same build partner (the case studies' "Built by"
// credits). Whistlefish has no such credit, so no line here or on the pages claims it.
import { GOOGLE_RATING } from '../site';
import { CASE_STUDIES } from '../work';
import { hubPrice, QUOTE } from './shared';
import type { ServicePage, Extra } from './types';

type Kind<K extends Extra['kind']> = Extract<Extra, { kind: K }>;
/** A section of a live service page, by kind and id, so an ad page's wording is the live page's own. */
export const liveExtra = <K extends Extra['kind']>(page: ServicePage, kind: K, id: string) =>
  (page.extras ?? []).find((x): x is Kind<K> => x.kind === kind && 'id' in x && x.id === id);

// The trust row: the Google rating, which opens the reviews in place, then the two 2026 wins as one fact,
// carrying the organiser's winner badge (the one on the case study cards). The wins do not link to the awards
// page: an ad page keeps one call to action, and the award winners' cards under the row carry the proof.
const winnerBadge = CASE_STUDIES.find((c) => c.client === 'Drink Finder')?.badge;
export const AD_TRUST: ServicePage['trust'] = [
  GOOGLE_RATING,
  { text: '2× UK eCommerce Awards winner', lines: ['Website of the Year 2026', 'User Experience of the Year 2026'], badge: winnerBadge },
];

/** The hero description's first sentence, and the cost table's "What you get" row. */
export const YOU_GET = 'You get award-winning design and Shopify development from an expert team of independents.';
export const WHAT_YOU_GET: [string, string] = ['What you get', 'Award-winning design and Shopify development from an expert team of independents'];
export const YOUR_TEAM: [string, string] = ['Your team', 'I design every screen and my long-standing build partners build it. We run the design and build as one seamless project, and I bring in specialists when a project needs them'];
export const trackRecord = (line: string): [string, string] => ['Track record', line];

/** The hub's price sentence with a small f, to follow "Design" or "starts". */
export const fromPrice = (name: string) => hubPrice(name).replace(/^From/, 'from');
/** The second price note. The migration page says "the build and the move". */
export const buildQuoted = (what = 'the build') => `We quote ${what} alongside it, from the same brief, at the same time.`;

/** The sticky bar's line on the pages that lead with both awards. */
export const BOTH_AWARDS_LINE = 'By the designer behind UK eCommerce Website of the Year and UK User Experience of the Year 2026.';
/** His own closing line, from the homepage's form (29 December 2026). */
export const NEXT_LEVEL = 'Ready to take your store to the next level?';

export const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

/** The page's one call to action. */
export { QUOTE };
