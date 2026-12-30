// The bespoke page for Google Ads clicks (30 December 2026). HIDDEN: `noindex` keeps it out of search and the
// sitemap, and nothing links to it. A first mock-up for Anthony's review, not signed off.
//
// Why it exists: Anthony, 30 December 2026, after signing off the voice on the migration ad page: "with using
// this structure and the way the copy is better and worded, being superior and confident can you create the
// bespoke page and the redesign page for the ads please". The Bespoke ad group's ads promise "Drink Finder's
// bespoke Shopify store won UK eCommerce Website of the Year 2026." and "East at Home's bespoke store grew
// revenue 82% and won UK User Experience of the Year." The live bespoke page is a control in the service pages
// test until 1 February 2027, so it stays exactly as it is.
//
// Built from BESPOKE, so the facts, the figures and most of the wording are the live page's own and change
// with it. The lines shared with the other ad pages are in ad-pages.ts.
//
// Running order, the migration ad page's: hero, the trust row, the three bespoke stores, East at Home's quote,
// East at Home's numbers, four problems, "Is a bespoke Shopify store worth it?", how a project runs, how long,
// price, four questions, the form. A sticky bar. One call to action on every section: "Get a quote".
//
// Left off: the two lists under the hero, "Honest Shopify advice", the comparison table, the Hartnack & Co quote
// section, four of the eight problems, the Fuzzball bar of the timeline chart (its 29 weeks included a pause the
// cut closing lines explained), three questions written for search, the article cards and every link that led
// away. The three case study cards still link to their case studies.
//
// Wording that differs from the live page, all for Anthony to read and change:
//   - hero description: the shared "You get" sentence, then the live intro's own point about designing every
//     screen around the range. The H1 is the live one.
//   - the heading over the three stores, "Award-winning bespoke Shopify stores.": two of the three won in 2026
//   - the quote heading, "East at Home on their bespoke store."
//   - the problems eyebrow ("Bespoke Shopify UX", as the live migration page's since 21 December) and the
//     openers of the problems, worth-it and timeline sections: each names its subject and answers its heading
//   - process step 3 opens "We build" where the live step says "My build partners build"
//   - the price notes and every row of the price table (the migration ad page's signed-off rows)
//   - "Who builds a bespoke Shopify store?": the live answer without "You deal with me from the first call to
//     launch", which he asked not to see again (30 December 2026)
//   - the sticky bar and the closing heading (his own homepage line)
//
// The Bespoke ad group is not pointed here until he has read it. Redirect map row 138 records the address.
import { URLS } from '../site';
import type { ServicePage, Extra } from './types';
import { BESPOKE } from './bespoke';
import { PRICE_NOTE } from './shared';
import { AD_TRUST, BOTH_AWARDS_LINE, COUNT, NEXT_LEVEL, QUOTE, WHAT_YOU_GET, YOUR_TEAM, YOU_GET, buildQuoted, fromPrice, liveExtra, trackRecord } from './ad-pages';
import { DATA as EAST_AT_HOME } from '../case-studies/east-at-home';

/** A section of the live bespoke page, by kind and id, so its wording here is the live page's own. */
const live = <K extends Extra['kind']>(kind: K, id: string) => liveExtra(BESPOKE, kind, id);

// East at Home leads this page, as it leads the live one: the owner's words, then the numbers.
const quote: Extra | undefined = EAST_AT_HOME.testimonial && {
  kind: 'quote',
  after: 'included',
  id: 'east-at-home-quote',
  heading: 'East at Home on their bespoke store.',
  quote: EAST_AT_HOME.testimonial.quote,
  cite: EAST_AT_HOME.testimonial.cite,
  logo: 'east-at-home',
  link: QUOTE,
};

const liveResults = live('results', 'results');
const results: Extra | undefined = liveResults && { ...liveResults, link: QUOTE };

// Four of the live page's eight problems, one row on desktop, one from each of four stores: Hartnack & Co's
// builder, East at Home's cards, Drink Finder's comparison switch and Whistlefish's design system.
const KEEP_PROBLEMS = ['Too many options', 'Customers can’t tell', 'Shoppers opening', 'A store your own team'];
const allProblems = live('problems', 'problems');
const keptProblems = (allProblems?.items ?? []).filter((it) => KEEP_PROBLEMS.some((k) => it.q.startsWith(k)));
const problems: Extra | undefined = allProblems && {
  ...allProblems,
  after: 'included',
  eyebrow: 'Bespoke Shopify UX',
  intro: `A theme couldn’t solve these ${COUNT[keptProblems.length]} problems for my clients. This is what I designed for each brand instead.`,
  items: keptProblems,
  link: QUOTE,
};

// The buyer's own question. The live answer's first paragraph, opening on its subject, and its East at Home
// line. The paragraph on starting with a theme, the thumbnail and the link to the sector page are left off.
const liveWorth = live('text', 'is-bespoke-worth-it');
const worth: Extra | undefined = liveWorth && {
  ...liveWorth,
  paragraphs: liveWorth.paragraphs?.slice(0, 1).map((t) => t.replace(/^It's worth it/, 'A bespoke Shopify store is worth it')),
  outroImage: undefined,
  link: QUOTE,
  faq: false,
};

// The live section and its chart, with the two award winners' bars. The opening sentence names its subject;
// the two sentences under the chart are the live page's own, without the one about Fuzzball.
const liveTimeline = live('text', 'timeline');
const timeline: Extra | undefined = liveTimeline && {
  ...liveTimeline,
  paragraphs: ['A bespoke Shopify store takes six to eight weeks of design, and about the same again for the build.'],
  timeline: liveTimeline.timeline && {
    ...liveTimeline.timeline,
    label: 'Weeks from kick-off to live. East at Home, 7 weeks of design then 9 more, 16 weeks. Drink Finder, 8 then 13, 21 weeks.',
    rows: liveTimeline.timeline.rows.filter((r) => r.name === 'East at Home' || r.name === 'Drink Finder'),
  },
  outro: liveTimeline.outro?.map((t) => t.replace(/\s*Fuzzball’s[^.]*\./, '')),
  link: QUOTE,
  faq: false,
};

// Four of the live questions. The build answer loses the sentence he asked not to see again.
const KEEP_FAQS = ['What is a bespoke Shopify store', 'Who builds a bespoke Shopify store', 'Should I hire a freelancer', 'Can my team update'];
const faqItems = (BESPOKE.faqs?.items ?? [])
  .filter((f) => KEEP_FAQS.some((k) => f.q.startsWith(k)))
  .map((f) => (f.q.startsWith('Who builds') ? { ...f, a: f.a.map((t) => t.replace('You deal with me from the first call to launch, and I check every screen before it goes live.', 'I check every screen before it goes live.')) } : f));

export const BESPOKE_AD: ServicePage = {
  ...BESPOKE,
  meta: {
    ...BESPOKE.meta,
    title: 'Bespoke Shopify Design Service | Anthony is Freelance',
    path: URLS.bespokeAd,
    noindex: true,
  },
  hero: {
    ...BESPOKE.hero,
    cta: QUOTE,
    intro: `${YOU_GET} I design every screen of your new store from scratch, around your range and how your customers shop.`,
  },
  trust: AD_TRUST,
  proof: BESPOKE.proof && { ...BESPOKE.proof, heading: 'Award-winning bespoke Shopify stores.', link: QUOTE, first: true },
  routing: undefined,
  process: {
    ...BESPOKE.process,
    intro: undefined,
    link: QUOTE,
    // One team's voice, as the hero and the cost table: "We build", not "My build partners build".
    steps: BESPOKE.process.steps.map((st) => (st.title === 'Launch' ? { ...st, body: st.body.replace('My build partners build from the design system', 'We build from the design system') } : st)),
  },
  testimonial: undefined,
  comparison: undefined,
  articles: undefined,
  price: {
    ...BESPOKE.price,
    notes: [`The design for a bespoke Shopify store starts ${fromPrice('Bespoke store design')}.`, buildQuoted(), PRICE_NOTE],
    // The route with the store that took it and its weeks, as the chart in the section above. Then the team.
    rows: [
      ['Bespoke design', `Design ${fromPrice('Bespoke store design')}. East at Home took this route and was live in 16 weeks`],
      WHAT_YOU_GET,
      YOUR_TEAM,
      trackRecord('Together we designed and built East at Home and Drink Finder. They won UK User Experience of the Year 2026 and UK eCommerce Website of the Year 2026'),
    ],
    faq: false,
  },
  faqs: BESPOKE.faqs && { ...BESPOKE.faqs, items: faqItems, link: QUOTE },
  extras: [quote, results, problems, worth, timeline].filter((x): x is Extra => !!x),
  cta: { eyebrow: 'Start a bespoke Shopify project', heading: NEXT_LEVEL },
  flow: { noLists: true },
  sticky: { heading: 'Planning a bespoke Shopify store?', line: BOTH_AWARDS_LINE, button: 'Get a quote' },
};
