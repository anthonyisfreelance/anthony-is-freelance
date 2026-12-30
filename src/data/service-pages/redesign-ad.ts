// The redesign page for Google Ads clicks (30 December 2026). HIDDEN: `noindex` keeps it out of search and the
// sitemap, and nothing links to it. A first mock-up for Anthony's review, not signed off.
//
// Why it exists: Anthony, 30 December 2026, after signing off the voice on the migration ad page: "with using
// this structure and the way the copy is better and worded, being superior and confident can you create the
// bespoke page and the redesign page for the ads please". The Redesign ad group's ads promise "East at Home's
// redesign grew revenue 82% and won UK User Experience of the Year 2026." and "Drink Finder sold 34% more
// online with its new store. Website of the Year 2026." Until this page the group landed on the homepage.
//
// There is no live redesign page, so this one is put together from facts and wording already on the site:
//   - the three cards are the work page's own records (East at Home, Drink Finder, Fuzzball). All three are
//     in the redesign timeline article, and each card's claim carries its figure, window and source.
//   - East at Home's quote, numbers and three of the four problems come from the live bespoke page
//   - the process is the bespoke page's; the three bars of the chart are the live migration and bespoke
//     pages' own (the redesign timeline article's figures)
//   - the three questions are the homepage's own answers
//   - the lines shared with the other ad pages are in ad-pages.ts
// A redesign is priced and timed as the route it takes, a theme customisation or a bespoke design, so the
// timeline and the cost table show both routes, each with the store that took it, as on the migration ad page.
//
// Running order, the migration ad page's: hero, the trust row, three redesigns, East at Home's quote, East at
// Home's numbers, four problems, how a project runs, how long, price, three questions, the form. A sticky
// bar. One call to action on every section: "Get a quote". The three case study cards link to their case
// studies; nothing else leads away.
//
// New wording, all for Anthony to read and change:
//   - the H1 line, on the pattern of the migration page's H1 he chose on 21 December (it talks to the owner
//     and names the awards as the reason to pick him). Both 2026 winners were redesigns: East at Home, and
//     Drink Finder, which was a redesign and a migration at once.
//   - the hero description, the heading over the cards, the quote heading, the results heading and title
//   - the problems heading is the food and drink page's ("Which of these is costing your store orders?")
//   - the timeline and price headings and their opening sentences, and the route rows of the price table
//   - the sticky bar; the closing heading is his own homepage line
//
// The Redesign ad group is not pointed here until he has read it. Redirect map row 139 records the address.
import { URLS } from '../site';
import type { ServicePage, Extra } from './types';
import { BESPOKE } from './bespoke';
import { MIGRATIONS } from './migrations';
import { card, PRICE_NOTE } from './shared';
import { FAQS as HOME_FAQS } from '../home';
import { AD_TRUST, BOTH_AWARDS_LINE, COUNT, NEXT_LEVEL, QUOTE, WHAT_YOU_GET, YOUR_TEAM, YOU_GET, buildQuoted, fromPrice, liveExtra, trackRecord } from './ad-pages';
import { DATA as EAST_AT_HOME } from '../case-studies/east-at-home';
import heroPhoto from '../../assets/brands/east-at-home/feature-photo.jpg';

// East at Home leads: the owner's words, then the numbers (the live bespoke page's results block).
const quote: Extra | undefined = EAST_AT_HOME.testimonial && {
  kind: 'quote',
  after: 'included',
  id: 'east-at-home-quote',
  heading: 'East at Home on their redesign.',
  quote: EAST_AT_HOME.testimonial.quote,
  cite: EAST_AT_HOME.testimonial.cite,
  logo: 'east-at-home',
  link: QUOTE,
};

const liveResults = liveExtra(BESPOKE, 'results', 'results');
const results: Extra | undefined = liveResults && {
  ...liveResults,
  eyebrow: 'Shopify redesign results',
  heading: 'The numbers after a redesign.',
  title: 'East at Home: a mobile-first redesign',
  link: QUOTE,
};

// Four problems from the live bespoke page, one row on desktop: East at Home's cards and bundle builder,
// Drink Finder's comparison switch and Whistlefish's image-first cards.
const KEEP_PROBLEMS = ['Customers can’t tell', 'Shoppers opening', 'Long product names', 'Bundles too fiddly'];
const allProblems = liveExtra(BESPOKE, 'problems', 'problems');
const keptProblems = (allProblems?.items ?? []).filter((it) => KEEP_PROBLEMS.some((k) => it.q.startsWith(k)));
const problems: Extra | undefined = allProblems && {
  ...allProblems,
  after: 'included',
  eyebrow: 'Shopify redesign UX',
  heading: 'Which of these is costing your store orders?',
  intro: `A redesign is the moment to fix what your customers dislike about your current store. My clients’ stores had these ${COUNT[keptProblems.length]} problems, and this is what I designed to fix each one.`,
  items: keptProblems,
  link: QUOTE,
};

// The chart: one theme customisation and two bespoke designs, each bar from the live page that shows it.
const migrationBars = liveExtra(MIGRATIONS, 'text', 'timeline')?.timeline;
const bespokeBars = liveExtra(BESPOKE, 'text', 'timeline')?.timeline;
const bar = (rows: NonNullable<typeof migrationBars>['rows'] | undefined, name: string, route: string) =>
  (rows ?? []).filter((r) => r.name === name).map((r) => ({ ...r, name: `${name} (${route})` }));
const bars = [
  ...bar(migrationBars?.rows, 'Thameen London', 'theme customisation'),
  ...bar(bespokeBars?.rows, 'East at Home', 'bespoke design'),
  ...bar(bespokeBars?.rows, 'Drink Finder', 'bespoke design'),
];
const timeline: Extra = {
  kind: 'text',
  after: 'process',
  id: 'timeline',
  eyebrow: 'Shopify redesign timeline',
  heading: 'How long does a Shopify redesign take?',
  paragraphs: ['A Shopify redesign takes six to ten weeks as a theme customisation, design and build together. As a bespoke design, allow six to eight weeks of design and about the same again for the build.'],
  timeline: {
    label: 'Weeks from kick-off to live. Thameen London, a theme customisation, design and build together, 7 weeks. East at Home, a bespoke design, 7 weeks of design then 9 more, 16 weeks. Drink Finder, a bespoke design, 8 then 13, 21 weeks.',
    rows: bars,
    caption: migrationBars?.caption,
  },
  link: QUOTE,
};

// Three of the homepage's own questions, answers unchanged.
const KEEP_FAQS = ['Do you build the store', 'Should I hire a freelance Shopify designer', 'What’s the difference between a bespoke build', "What's the difference between a bespoke build"];
const faqItems = HOME_FAQS.items.filter((f) => KEEP_FAQS.some((k) => f.q.startsWith(k))).map(({ q, a }) => ({ q, a }));

export const REDESIGN_AD: ServicePage = {
  ...BESPOKE,
  meta: {
    title: 'Shopify Store Redesign Service | Anthony is Freelance',
    description: 'Shopify store redesign by Anthony Bliss, the designer behind UK eCommerce Website of the Year and UK User Experience of the Year 2026.',
    path: URLS.redesignAd,
    name: 'Redesigns',
    serviceType: 'Shopify store redesign',
    summary: 'Shopify store redesign: a live Shopify store redesigned around its customers, as a theme customisation or a bespoke design.',
    noindex: true,
  },
  hero: {
    eyebrow: 'Shopify store redesign',
    heading: 'Redesign your store with the designer behind Website and UX of the Year.',
    intro: `${YOU_GET} I redesign your Shopify store around how your customers shop, as a theme customisation or a bespoke design.`,
    cta: QUOTE,
    image: heroPhoto,
    imageAlt: '',
  },
  trust: AD_TRUST,
  proof: {
    heading: 'Award-winning Shopify redesigns.',
    link: QUOTE,
    first: true,
    cards: [card('East at Home'), card('Drink Finder'), card('Fuzzball')],
  },
  routing: undefined,
  process: {
    ...BESPOKE.process,
    eyebrow: 'Shopify redesign process',
    intro: undefined,
    link: QUOTE,
    // One team's voice, as the hero and the cost table: "We build", not "My build partners build".
    // A redesign is a theme customisation or a bespoke design, so the step says "the store", not "the design system".
    steps: BESPOKE.process.steps.map((st) => (st.title === 'Launch' ? { ...st, body: st.body.replace('My build partners build from the design system', 'We build the store') } : st)),
  },
  testimonial: undefined,
  comparison: undefined,
  articles: undefined,
  price: {
    eyebrow: 'Shopify redesign price',
    heading: 'What does a Shopify redesign cost?',
    notes: [
      `The design for a Shopify redesign starts ${fromPrice('Theme customisations')} as a theme customisation, or ${fromPrice('Bespoke store design')} as a bespoke design.`,
      buildQuoted(),
      PRICE_NOTE,
    ],
    cta: QUOTE,
    caption: 'Shopify redesigns at a glance',
    // The two routes, each with the store that took it and its weeks, as the chart in the section above. Then the team.
    rows: [
      ['Theme customisation', `Design ${fromPrice('Theme customisations')}. Thameen London took this route and was live in seven weeks`],
      ['Bespoke design', `Design ${fromPrice('Bespoke store design')}. East at Home took this route and was live in 16 weeks`],
      WHAT_YOU_GET,
      YOUR_TEAM,
      // Named, not "the stores on this page": the chart adds Thameen London and a problem names Whistlefish.
      trackRecord('Together we designed and built East at Home, Drink Finder and Fuzzball. East at Home won UK User Experience of the Year 2026 and Drink Finder won UK eCommerce Website of the Year 2026'),
    ],
    faq: false,
  },
  faqs: { eyebrow: 'Shopify redesign FAQs', heading: 'Before you get in touch.', items: faqItems, link: QUOTE },
  extras: [quote, results, problems, timeline].filter((x): x is Extra => !!x),
  cta: { eyebrow: 'Start a Shopify redesign', heading: NEXT_LEVEL },
  flow: { noLists: true },
  sticky: { heading: 'Redesigning your Shopify store?', line: BOTH_AWARDS_LINE, button: 'Get a quote' },
};
