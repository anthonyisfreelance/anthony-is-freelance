// The migration page for Google Ads clicks (30 December 2026). HIDDEN: `noindex` keeps it out of search and the
// sitemap, and nothing links to it. A first mock-up for Anthony's review, not signed off.
//
// Why it exists (Anthony, 30 December 2026): the pages the ads land on should be made for the ad click. The live
// migration page carries sections written for search and for internal links. This one is cut down and leads with
// the work, which the agencies he is up against cannot show. The live page is in the service pages test (changed
// 21 December, read on 18 January 2027) and ranks for "shopify migration designer", so it stays exactly as it is.
// The review behind this page: project doc claude/migration-page-review-2026-12-30.md.
//
// Built from MIGRATIONS, so the facts, the figures and most of the wording are the live page's own and change
// with it. A section that is ever taken off the live page drops off this one too.
//
// Running order (Anthony, 30 December 2026, four rounds of his notes on the mock-up): hero, the trust row,
// the three migrations, Jon Wigmore's quote, the Drink Finder numbers ("I think the drink finder numbers need
// to go below the client quote?"), four problems, losing sales and rankings as one section, how it runs, how
// long, price, four questions, the form. A sticky bar as on the UX review page.
//
// His notes, in order:
//   - "I don't think we need the drink finder bits at the top? Straight into case studies." The two Drink
//     Finder desktop recordings came off. The numbers block came off with them and he asked for it back.
//   - "still feels very long. Can we get rid of any of the sections before the process block?" The rankings
//     section is folded into the losing-sales section, and the platforms section is off. Its answer is the
//     live page's own question, back in the FAQs.
//   - "Trust panels are weak. Should these be more visuals?" then "The logos need to be bigger then the text
//     needs sorting out. Perhaps put onto two lines neatly and consistently." then "Merge the two awards so it
//     is 2 x UK ecomerce awards winner..then lost the 2 wins." The row is the Google rating and one awards
//     fact, each with its mark: "2× UK eCommerce Awards winner", with the two wins listed under it.
//   - "the timeline section needs it to be clear that Thameen was a theme customisation and Drink Finder was
//     bespoke. This then needs to be mirrored in the costing section." The chart rows name the route, and the
//     price table has a row for each route with its store and its weeks.
//   - "A few of the opening sentences on these sections don't really make sense?" The price, timeline and
//     problems sections each open on a plain sentence that names its subject and answers its heading.
//   - "should we have ctas and links to other pages?.or ok this page should all the links open the contact
//     form? And all be the same cta all the way down the page?" One call to action, "Get a quote", in the
//     hero, the price section and the sticky bar, each opening the form in place. The links that led away
//     are off: "View all migration work", the Drink Finder link under the numbers and the awards page link
//     on the trust row. The three case study cards still link to their case studies.
//   - The price table "makes it sound like my build partners are second entities, it needs to sound seamless
//     and the best ... They need to know they get the best of both worlds. World class design and world class
//     development from an expert team of independents. I can bring in specialists when needed and have a
//     proven track record." The table is rewritten to that brief, and the who-does-what table, which split
//     every job between "Me" and "My build partners", is off this page.
//
// Left off: the two lists under the hero, "Do I have to rebuild my store?", "Honest Shopify advice" and its
// links to other services, four of the eight problems, the rankings and WooCommerce sections as sections,
// the platforms table, the who-does-what table, the East West Apparel quote section, two questions written
// for search, and the links out to the sector page, the innovations page and the article.
//
// Wording that differs from the live page, all for Anthony to read and change:
//   - hero intro. He read the live intro's first three sentences back and said "Even the description sounds
//     odd when reading it". Rewritten in the voice of the cost table: what you get (the cost table's own
//     line), then what we move and that the old store keeps trading (the live intro's fourth sentence). "A
//     bespoke platform", as the numbers block says, not "a bespoke build". It opened on the live intro's
//     problem sentence ("Your old platform is holding your store back, and moving feels like a risk.") until
//     he asked whether it needs it: it starts on a negative, and nothing after it picks it up. Cut.
//   - process step 3 opens "We build the store" where the live step says "My build partners build the store"
//   - the trust row: "2× UK eCommerce Awards winner" over "Website of the Year 2026" and "User Experience of
//     the Year 2026"
//   - the heading over the three migrations. He asked for one that is "better and more superior. Not
//     apologetic", and turned down "Shopify migrations that beat the stores they replaced." ("Sounds AI and
//     also very bland"). "Award-winning Shopify migrations." was this page's own H1 on 10 December.
//   - "How do I move my store to Shopify without losing sales or rankings?": the live heading plus two words.
//     Its closing paragraph is three sentences from the live rankings section.
//   - the chart's row names
//   - the opening sentences of the problems, timeline and price sections
//   - the price notes and every row of the price table. "Award-winning" stands where he said "world class",
//     because the award is the proof. "One seamless project" is his own line from the hub's developer FAQ
//     (15 December). All four stores named were built by the same build partner (the case studies' credits).
//   - the quote heading, the sticky bar, the closing heading
//   - two lines the 24 December copy audit flagged are cut from kept sections ("found in days, not months" and
//     "takes as long as the store it becomes")
//
// Waiting on Anthony's own facts before anything is added: whether his build partners have moved a store off
// Magento or BigCommerce; what happens to customer passwords, reviews and subscriptions; the launch day checks
// and how long they stay on it; what he needs from the owner.
//
// The ads are not pointed here until he has read it. Redirect map row 137 records the address.
import { URLS, GOOGLE_RATING } from '../site';
import type { ServicePage, Extra } from './types';
import { MIGRATIONS } from './migrations';
import { hubPrice, PRICE_NOTE, QUOTE } from './shared';
import { CASE_STUDIES } from '../work';
import { testimonial, creditLine } from '../testimonials';
import { DATA as DRINK_FINDER } from '../case-studies/drink-finder';

type Kind<K extends Extra['kind']> = Extract<Extra, { kind: K }>;
/** A section of the live migration page, by kind and id, so its wording here is the live page's own. */
const live = <K extends Extra['kind']>(kind: K, id: string) =>
  (MIGRATIONS.extras ?? []).find((x): x is Kind<K> => x.kind === kind && 'id' in x && x.id === id);

// The trust row: the Google rating, which opens the reviews in place, then the two 2026 wins as one fact,
// carrying the organiser's winner badge (the one on the case study cards). The wins do not link to the awards
// page here: this page keeps one call to action, and the Drink Finder card under the row carries the proof.
const winnerBadge = CASE_STUDIES.find((c) => c.client === 'Drink Finder')?.badge;
const wins = [
  { text: '2× UK eCommerce Awards winner', lines: ['Website of the Year 2026', 'User Experience of the Year 2026'], badge: winnerBadge },
];

// The live results block, under the quote: Drink Finder's own words, then Drink Finder's numbers.
const liveResults = live('results', 'results');
const results: Extra | undefined = liveResults && { ...liveResults, link: undefined };

// Jon Wigmore, in the excerpt the Drink Finder case study uses, from "Ant was" on. The sentence with his own
// figures is on the testimonials page only: he calls the 34% gross revenue, and the site's wording is website sales.
const caseStudyQuote = DRINK_FINDER.testimonial?.quote ?? '';
const quoteFrom = caseStudyQuote.indexOf('Ant was');
const quote: Extra = {
  kind: 'quote',
  after: 'included',
  id: 'drink-finder-quote',
  heading: 'Drink Finder on their move to Shopify.',
  quote: quoteFrom > 0 ? caseStudyQuote.slice(quoteFrom) : caseStudyQuote,
  cite: creditLine(testimonial('drink-finder')),
  logo: 'drink-finder',
};

// Four of the live page's eight problems, one row on desktop: two from Drink Finder, one each from the
// WooCommerce and the headless migration.
const KEEP_PROBLEMS = ['Too many products', 'Shoppers opening', 'Customers clicking', 'A store your team'];
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
const allProblems = live('problems', 'problems');
const keptProblems = (allProblems?.items ?? []).filter((it) => KEEP_PROBLEMS.some((k) => it.q.startsWith(k)));
const problems: Extra | undefined = allProblems && {
  ...allProblems,
  after: 'included',
  intro: `A migration is the moment to fix what your customers dislike about your current store. My clients' old stores had these ${COUNT[keptProblems.length].toLowerCase()} problems, and this is what I designed to fix each one.`,
  items: keptProblems,
  link: undefined,
};

// Losing sales and losing rankings as one section. The live sales section without its closing lines (the
// Drink Finder numbers and the quote are above) and its link to the sector page, under the live heading
// plus "or rankings". Its closing paragraph is the live rankings section's own: the answer's first sentence,
// the SEO specialist point and the closing line. The redirects are already the second point of the list.
const liveSales = live('text', 'move-without-losing-sales');
const liveRankings = live('text', 'google-rankings');
const firstSentence = (t = '') => (t.includes('. ') ? `${t.slice(0, t.indexOf('. '))}.` : t);
const rankingsLines = [
  firstSentence(liveRankings?.paragraphs?.[0]),
  liveRankings?.list?.find((li) => li.title?.startsWith('An SEO specialist'))?.body,
  ...(liveRankings?.outro ?? []),
].filter(Boolean);
const sales: Extra | undefined = liveSales && {
  ...liveSales,
  heading: 'How do I move my store to Shopify without losing sales or rankings?',
  list: liveSales.list?.map((li) => (li.title === 'Measure it straight away.' ? { ...li, body: 'I compare conversion with the old store at one, three and seven days after launch.' } : li)),
  outro: rankingsLines.length ? [rankingsLines.join(' ')] : undefined,
  link: undefined,
  faq: false,
};

// The live section and its chart, without the project dates and the link to the article. Each bar names the
// route its store took, so the two time ranges in the paragraph and the two prices below read as one pair.
// The route is in brackets after the client (Anthony, 30 December 2026: "it is the client name and then a
// category. not one long sentence").
const ROUTE: Record<string, string> = { 'Thameen London': 'theme customisation', 'Drink Finder': 'bespoke design' };
const liveTimeline = live('text', 'timeline');
const timeline: Extra | undefined = liveTimeline && {
  ...liveTimeline,
  timeline: liveTimeline.timeline && {
    ...liveTimeline.timeline,
    label: 'Weeks from kick-off to live. Thameen London, a theme customisation, design and build together, 7 weeks. Drink Finder, a bespoke design, 8 weeks of design then 13 more, 21 weeks.',
    rows: liveTimeline.timeline.rows.map((r) => (ROUTE[r.name] ? { ...r, name: `${r.name} (${ROUTE[r.name]})` } : r)),
  },
  paragraphs: ['A Shopify migration takes six to ten weeks as a theme customisation, design and build together. As a bespoke design, allow six to eight weeks of design and about the same again for the build. Big catalogues and long order histories add build time.'],
  outro: undefined,
  link: undefined,
  faq: false,
};

// The hub's price sentence with a small f, to follow "Design".
const fromPrice = (name: string) => hubPrice(name).replace(/^From/, 'from');

// Four of the live questions. The like-for-like line comes from the live page's "Honest Shopify advice".
const KEEP_FAQS = ['Do you build the store', 'Should I hire a freelancer', 'Should I redesign when I migrate', 'Can you migrate my store from Magento'];
const likeForLike = MIGRATIONS.routing?.routes.find((r) => r.situation.startsWith('You want a like-for-like copy'))?.body;
const faqItems = (MIGRATIONS.faqs?.items ?? [])
  .filter((f) => KEEP_FAQS.some((k) => f.q.startsWith(k)))
  .map((f) => (likeForLike && f.q.startsWith('Should I redesign when I migrate') ? { ...f, a: [...f.a, likeForLike] } : f));

export const MIGRATIONS_AD: ServicePage = {
  ...MIGRATIONS,
  meta: {
    ...MIGRATIONS.meta,
    title: 'Shopify Migration Service | Anthony is Freelance',
    path: URLS.migrationsAd,
    noindex: true,
  },
  hero: {
    ...MIGRATIONS.hero,
    cta: QUOTE,
    intro:
      'You get award-winning design and Shopify development from an expert team of independents. We move your products, customers and orders across from Magento, WooCommerce, BigCommerce or a bespoke platform, and your old store keeps trading until launch day.',
  },
  trust: [GOOGLE_RATING, ...wins],
  proof: MIGRATIONS.proof && { ...MIGRATIONS.proof, heading: 'Award-winning Shopify migrations.', link: undefined, first: true },
  routing: undefined,
  process: {
    ...MIGRATIONS.process,
    intro: undefined,
    table: undefined,
    // One team's voice, as the hero and the cost table: "We build", not "My build partners build".
    steps: MIGRATIONS.process.steps.map((st) => (st.title === 'Launch' ? { ...st, body: st.body.replace('My build partners build the store and move your products, customers and orders.', 'We build the store and move your products, customers and orders across.') } : st)),
  },
  testimonial: undefined,
  price: {
    ...MIGRATIONS.price,
    notes: [
      `The design for a Shopify migration starts ${fromPrice('Theme customisations')} as a theme customisation, or ${fromPrice('Bespoke store design')} as a bespoke design.`,
      'We quote the build and the move alongside it, from the same brief, at the same time.',
      PRICE_NOTE,
    ],
    // The two routes, each with the store that took it and its weeks, as the chart in the section above. Then
    // the team, written to his brief of 30 December: one team, the best of both, specialists, a track record.
    rows: [
      ['Theme customisation', `Design ${fromPrice('Theme customisations')}. Thameen London took this route and was live in seven weeks`],
      ['Bespoke design', `Design ${fromPrice('Bespoke store design')}. Drink Finder took this route and was live in 21 weeks`],
      ['What you get', 'Award-winning design and Shopify development from an expert team of independents'],
      ['Your team', 'I design every screen and my long-standing build partners build it. We run the design and build as one seamless project, and I bring in specialists when a project needs them'],
      ['Track record', 'Together we designed and built the three migrations on this page. Drink Finder won UK eCommerce Website of the Year 2026'],
    ],
    faq: false,
  },
  faqs: MIGRATIONS.faqs && { ...MIGRATIONS.faqs, items: faqItems },
  extras: [quote, results, problems, sales, timeline].filter((x): x is Extra => !!x),
  cta: { eyebrow: 'Start your Shopify migration', heading: 'Ready to move your store to Shopify?' },
  flow: { noLists: true },
  sticky: {
    heading: 'Moving your store to Shopify?',
    line: 'By the designer behind UK eCommerce Website of the Year 2026. Your old store trades until launch.',
    button: 'Get a quote',
  },
};
