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
// Running order: hero, trust facts, Drink Finder on desktop, the numbers, Jon Wigmore's quote, the three
// migrations, four problems, losing sales, rankings, platforms, how it runs, how long, price, three questions,
// the form. A sticky bar as on the UX review page.
//
// Left off: the two lists under the hero, "Do I have to rebuild my store?", "Honest Shopify advice" and its
// links to other services, four of the eight problems, the East West Apparel quote section, three questions
// written for search, and the links out to the sector page, the innovations page and the article.
//
// Wording that differs from the live page, all for Anthony to read and change:
//   - hero intro: the live intro's first three sentences, naming the platforms the ads name
//   - trust facts: the award and the 34%, each linked to its proof
//   - "The store after the migration.": the heading, and two lines taken from the case study's alt text
//   - the quote heading, the platforms heading and its WooCommerce line, the sticky bar, the closing heading
//   - two lines the 24 December copy audit flagged are cut from kept sections ("found in days, not months" and
//     "takes as long as the store it becomes")
//
// Waiting on Anthony's own facts before anything is added: whether his build partners have moved a store off
// Magento or BigCommerce; what happens to customer passwords, reviews and subscriptions; the launch day checks
// and how long they stay on it; what he needs from the owner.
//
// The ads are not pointed here until he has read it. Redirect map row 137 records the address.
import { URLS } from '../site';
import type { ServicePage, Extra } from './types';
import { MIGRATIONS } from './migrations';
import { brandImage, brandVideo } from '../media';
import { testimonial, creditLine } from '../testimonials';
import { DATA as DRINK_FINDER } from '../case-studies/drink-finder';

const B = 'drink-finder';

type Kind<K extends Extra['kind']> = Extract<Extra, { kind: K }>;
/** A section of the live migration page, by kind and id, so its wording here is the live page's own. */
const live = <K extends Extra['kind']>(kind: K, id: string) =>
  (MIGRATIONS.extras ?? []).find((x): x is Kind<K> => x.kind === kind && 'id' in x && x.id === id);

// The store itself, straight under the hero: two desktop recordings from the Drink Finder case study.
const desktop = [
  { name: 'work-website-scroll-desktop', title: 'Drink Finder on desktop', body: 'From the homepage to the red wine collection and a product page.', alt: 'Drink Finder on desktop, from the homepage to the red wine collection and a product page.' },
  { name: 'split-desktop-4', title: 'The top 10 wines', body: 'Each bottle ranked with a numbered badge.', alt: 'The Drink Finder top 10 wines on desktop, each bottle ranked with a numbered badge.' },
].flatMap((d) => {
  const image = brandImage(B, d.name);
  return image ? [{ title: d.title, body: d.body, alt: d.alt, image, video: brandVideo(B, d.name) }] : [];
});
const store: Extra = {
  kind: 'media',
  after: 'trust',
  id: 'the-store',
  ratio: 'screen',
  eyebrow: 'Drink Finder',
  heading: 'The store after the migration.',
  items: desktop,
};

// The live results block, moved up under the store.
const results = live('results', 'results');

// Jon Wigmore, in the excerpt the Drink Finder case study uses, from "Ant was" on. The sentence with his own
// figures is on the testimonials page only: he calls the 34% gross revenue, and the site's wording is website sales.
const caseStudyQuote = DRINK_FINDER.testimonial?.quote ?? '';
const quoteFrom = caseStudyQuote.indexOf('Ant was');
const quote: Extra = {
  kind: 'quote',
  after: 'trust',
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
  intro: `A migration is the moment to fix what customers disliked about the old store. ${COUNT[keptProblems.length]} problems the old platforms had, and what I designed to fix each one.`,
  items: keptProblems,
  link: undefined,
};

// The live section, without its closing lines (the store and the quote are above) and its link to the sector page.
const liveSales = live('text', 'move-without-losing-sales');
const sales: Extra | undefined = liveSales && {
  ...liveSales,
  list: liveSales.list?.map((li) => (li.title === 'Measure it straight away.' ? { ...li, body: 'I compare conversion with the old store at one, three and seven days after launch.' } : li)),
  outro: undefined,
  link: undefined,
  faq: false,
};

const liveRankings = live('text', 'google-rankings');
const rankings: Extra | undefined = liveRankings && { ...liveRankings, faq: false };

// Three of the four migration ad groups name a platform, so the platforms get one section: the live answer on
// Magento and BigCommerce, the table of platforms he has designed migrations from, and the WooCommerce line.
const woo = live('text', 'woocommerce-to-shopify');
const otherPlatforms = MIGRATIONS.faqs?.items.find((f) => f.q.startsWith('Can you migrate my store from Magento'));
const platforms: Extra | undefined = woo && otherPlatforms && {
  kind: 'text',
  after: 'included',
  id: 'platforms',
  eyebrow: 'Shopify migration platforms',
  heading: 'Can you migrate my store from Magento, WooCommerce or BigCommerce to Shopify?',
  paragraphs: otherPlatforms.a,
  table: woo.table,
  outro: ["Moving from WooCommerce? Your plugins don't come with you. Each one is replaced by a Shopify feature or an app, and I keep apps to a minimum."],
  link: woo.link,
};

// The live section and its chart, without the project dates and the link to the article.
const liveTimeline = live('text', 'timeline');
const timeline: Extra | undefined = liveTimeline && {
  ...liveTimeline,
  paragraphs: ['As a theme customisation, allow six to ten weeks from start to a live store, build included. As a bespoke design, allow six to eight weeks of design and about the same again for the build. Big catalogues and long order histories add build time.'],
  outro: undefined,
  link: undefined,
  faq: false,
};

// Three of the live questions. The like-for-like line comes from the live page's "Honest Shopify advice".
const KEEP_FAQS = ['Do you build the store', 'Should I hire a freelancer', 'Should I redesign when I migrate'];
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
    intro:
      'Your old platform is holding the store back, and moving feels like a risk. I design your new Shopify store around how your customers shop, so the move fixes what held you back. My long-standing build partners bring your products, customers and orders across from Magento, WooCommerce, BigCommerce or a bespoke build, and redirect every old link.',
  },
  trust: [
    { text: 'Winner: UK eCommerce Website of the Year 2026', href: URLS.awards },
    { text: 'Drink Finder: 34% more website sales', href: URLS.caseStudies.drinkFinder },
    'Your old store trades until launch',
  ],
  proof: MIGRATIONS.proof && { ...MIGRATIONS.proof, first: true },
  routing: undefined,
  process: { ...MIGRATIONS.process, intro: undefined },
  testimonial: undefined,
  price: {
    ...MIGRATIONS.price,
    // The two time rows are the section above this one.
    rows: MIGRATIONS.price.rows.filter(([label]) => label !== 'Design time' && label !== 'Build time'),
    faq: false,
  },
  faqs: MIGRATIONS.faqs && { ...MIGRATIONS.faqs, items: faqItems },
  extras: [store, results && { ...results, after: 'trust' as const }, quote, problems, sales, rankings, platforms, timeline].filter((x): x is Extra => !!x),
  cta: { eyebrow: 'Start your Shopify migration', heading: 'Ready to move your store to Shopify?' },
  flow: { noLists: true },
  sticky: {
    heading: 'Moving your store to Shopify?',
    line: 'By the designer behind UK eCommerce Website of the Year 2026. Your old store trades until launch.',
    button: 'Get a quote',
  },
};
