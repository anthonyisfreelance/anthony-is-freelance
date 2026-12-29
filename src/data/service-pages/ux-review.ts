// Shopify UX review, as its own page (29 December 2026). HIDDEN for Anthony's review: `noindex` keeps it out of
// search and the sitemap, and nothing links to it. A first draft, not signed off.
//
// Why it exists (Anthony, 29 December 2026): a UX review is a product with a price and a deliverable, and UX design is
// a service; the UX design page ranks for the review but does not sell it. He also wants the page to say what a
// generic AI audit cannot do: it does not know the brand or the users.
//
// DO NOT LAUNCH before the service pages test is read on 1 February 2027 (claude/service-pages-test-plan-2026-12-20.md).
// The UX design page is a control in that test, and it was 1st on Google for "shopify ux review" on 20 December 2026,
// with its price in the AI Overview. Launching this page means a planned swap, not two pages after one search:
//   - the review content on the UX design page (what it covers, the comparison table, the audit FAQ) moves here or links here;
//   - the UX design page's "Book a UX review" buttons point here;
//   - the article /articles/shopify-ux-review/ links here, and its line that the review is not sold on its own is corrected
//     (it has been, from £800 + VAT, since the UX design page said so);
//   - redirect map row, the hub, the menu, the footer and llms.txt.
//
// Every line is a fact from the UX design page (ux.ts), the UX review article or a case study. Gaps left for him:
// how long a review takes, and exactly what access he asks for.
// The hero photo is the UX design page's for now. The section under the hero shows real review boards (29 December 2026).
import { URLS } from '../site';
import type { ServicePage } from './types';
import { serviceHero } from '../service-heroes';
import { card, ROUTING_EYEBROW, PRICE_NOTE, ALL_ARTICLES, ARTICLE } from './shared';
import { versioned } from '../media';
// Real review material, from the UX review article (its files, so the two stay the same).
import ga4 from '../../assets/articles/shopify-ux-review/Shopify-UX-Review-GA4-dashboard.webp';
import board from '../../assets/articles/shopify-ux-review/Shopify-UX-Review-Hero.webp';
import drinkFinderBoard from '../../assets/articles/shopify-ux-review/drinkfind-ux-review-poster.jpg';
import fuzzballBoard from '../../assets/articles/shopify-ux-review/fuzzball-ux-review-poster.jpg';

const BOOK = { label: 'Book a UX review', href: '#start-a-project' };

export const UX_REVIEW: ServicePage = {
  meta: {
    title: 'Shopify UX Review | Anthony is Freelance',
    description:
      'A Shopify UX review of your live store by Anthony Bliss, the designer behind UK User Experience of the Year 2026: your GA4 data first, then the purchase journey, screen by screen.',
    path: URLS.uxReview,
    name: 'Shopify UX review',
    serviceType: 'Shopify UX review',
    minPrice: 800,
    summary: 'A Shopify UX review shows where a live store loses customers and what to fix first, from its GA4 data and the purchase journey mapped screen by screen.',
    noindex: true,
  },
  hero: {
    // The pattern he picked for the migration page (21 December 2026): the keyword eyebrow, then a line that talks
    // to the owner and names the award as the reason.
    eyebrow: 'Shopify UX review',
    heading: 'Get your store reviewed by the designer behind UX of the Year.',
    intro:
      'A Shopify UX review shows where your live store loses customers, and what to fix first. I start with your GA4 data, to see who shops and where they drop off. Then I map the purchase journey on a Miro board, screen by screen, on the devices your customers use, and mark what works as well as what doesn’t. You keep the board, with a prioritised list of fixes. A review starts from £800 + VAT. East at Home won UK User Experience of the Year 2026.',
    cta: BOOK,
    ...serviceHero(URLS.ux),
  },
  trust: ['UK User Experience of the Year 2026', 'Your real data, not made-up personas', 'From £800 + VAT'],
  included: {
    heading: 'What a Shopify UX review covers',
    // The first five are the UX design page's own lines.
    items: [
      'Your analytics. Who shops, on which devices, and where they drop off.',
      'Navigation and collections. How many routes lead to each product, and whether they match how people actually shop.',
      'Product cards and product pages. What customers need to decide, and whether it’s there.',
      'Trust. Your reviews, delivery information and returns, as a first-time customer sees them.',
      'Cart and checkout. Every step and every extra decision.',
      'Design judgement. Whether the brand, type, imagery and buttons hold up on every screen your customers use.',
      'You get a Miro board of real screenshots from your store, annotated, then a call to walk through it and agree what to fix first.',
    ],
  },
  fit: {
    heading: 'Who a Shopify UX review is for',
    items: [
      'Your conversion rate has stalled, and you can’t see why.',
      'Sales dropped after a new theme or a redesign.',
      'You’re planning a redesign and want it based on evidence.',
      'You want to know what’s wrong before committing a bigger budget.',
    ],
  },
  proof: {
    // Above the lists (his ask, 29 December 2026): less text at the top, and a better flow.
    first: true,
    heading: 'Stores that started with a UX review',
    link: { label: 'View all Shopify UX design work', href: `${URLS.work}#shopify-ux-design` },
    cards: [card('East at Home'), card('Drink Finder'), card('Projektityyny')],
  },
  routing: {
    eyebrow: ROUTING_EYEBROW,
    heading: 'When a UX review on its own isn’t the right call',
    routes: [
      { situation: 'You already know the store needs redesigning.', body: 'The review is the first stage of every theme customisation and bespoke store, so it is already in the project.', links: [{ label: 'Theme customisations', href: URLS.theme }, { label: 'Bespoke store design', href: URLS.bespoke }] },
      { situation: 'You know exactly which step loses sales.', body: 'Go straight to fixing and measuring that step.', links: [{ label: 'Shopify CRO', href: URLS.cro }] },
      { situation: 'The journey is fine, the brand isn’t.', body: 'When customers find what they want but the store doesn’t feel like you, it’s a brand job.', links: [{ label: 'Branding', href: URLS.branding }] },
    ],
  },
  process: {
    eyebrow: 'Shopify UX review process',
    heading: 'How a UX review runs',
    intro: 'A UX review has three stages and a call at the end. I ask one question throughout: would I buy this?',
    steps: [
      { title: 'Your data', body: 'A call and a fixed quote. Then your GA4: who uses the store, on which devices, which pages they land on and where they leave the purchase journey.' },
      { title: 'Your journey', body: 'The homepage, collection, product page, cart and checkout mapped on a Miro board, at the screen sizes the data says matter most.' },
      { title: 'Design judgement', body: 'The part data can’t do. Brand, type, imagery, buttons and forms, reviewed on the live store. The board marks what works as well as what doesn’t.' },
      { title: 'Your priorities', body: 'A call to walk through the board and agree what to fix first. Some fixes you can make yourself. The rest come with design and build time against each one.' },
    ],
  },
  price: {
    eyebrow: 'UX review price',
    heading: 'How much does a Shopify UX review cost?',
    notes: [PRICE_NOTE],
    cta: BOOK,
    caption: 'A Shopify UX review at a glance',
    rows: [
      ['Starting price', 'From £800 + VAT'],
      ['What you get', 'An annotated Miro board of your store, which you keep, and a prioritised list of fixes'],
      ['Who makes the fixes', 'You, your team or your developer, in priority order. Some need no design time'],
      ['In a design project', 'The review is the first stage of every theme customisation and bespoke store'],
    ],
  },
  comparison: {
    // The UX design page's own table, so the two pages agree.
    eyebrow: 'UX review on its own vs in a design project',
    heading: 'Which suits your store?',
    caption: 'A standalone Shopify UX review and UX inside a design project compared, checked November 2026',
    columns: [
      { label: 'UX review on its own', href: URLS.uxReview, current: true },
      { label: 'UX in a design project', href: URLS.ux },
    ],
    rows: [
      ['Price', 'From £800 + VAT', 'Included in theme customisations, from £5,000 + VAT, and bespoke stores, from £10,000 + VAT'],
      ['What you get', 'An annotated Miro board of your store and a prioritised list of fixes', 'The fixes designed into the new store in Figma'],
      ['Who makes the fixes', 'You, your team or your developer, in priority order, some without any design time', 'My build partners build from the design, and I check it before launch'],
      ['Best when', 'You want to know what’s wrong before committing a bigger budget', 'You’re ready to redesign, and want the evidence behind every decision'],
    ],
  },
  faqs: {
    eyebrow: 'Shopify UX review questions',
    heading: 'Before you get in touch.',
    items: [
      { q: 'Is a Shopify UX review the same as a UX audit?', a: ['Yes. Some agencies call it a Shopify audit or a UX audit. Mine is a UX review of your live store: your GA4 data first, then the whole purchase journey mapped screen by screen on a Miro board, and a prioritised list of fixes. On its own it starts from £800 + VAT.'] },
      // His point, 29 December 2026: plenty of people will use AI tools for this; he uses them too, and his review is
      // more human and user led than a generic AI overview that does not know the brand or its users.
      { q: 'Is an AI audit of my Shopify store enough?', a: ['It is a quick first look, and I use AI tools in my own reviews. What a generic AI audit doesn’t have is your data or your customers: which devices they shop on, which pages they land on and where they leave. My review starts there, in your GA4, and ends with design judgement about your brand, on your own screens.'] },
      { q: 'How is a UX review different from a checklist audit?', a: ['A checklist audit measures a store against a fixed list: page speed, button visibility, mobile layout. A UX review starts from how your customers actually use your store, maps their journey on the screens they use, and applies design judgement to that store. It also marks what is working, so you keep it.'] },
      { q: 'Do you use personas?', a: ['I start from your real data instead: analytics, reviews and how customers actually move through the store. Invented personas are guesses, and a review built on guesses tends to confirm them.'] },
      { q: 'What happens after a UX review?', a: ['You decide. The list is in priority order, and some fixes you can make yourself. The rest can go to your own developer, or into a theme customisation or a bespoke design with me, where the review has already done the first stage.'] },
    ],
  },
  articles: {
    eyebrow: 'Shopify UX articles',
    heading: 'Where to read more.',
    link: ALL_ARTICLES,
    items: [ARTICLE.uxReview, ARTICLE.productComparisons],
  },
  cta: { eyebrow: 'Book a Shopify UX review', heading: 'Send me your store URL.' },
  // His ask, 29 December 2026: a sticky bar like the sector pages', for a UX review, not "Start a project".
  sticky: {
    heading: 'Want to know where your store loses customers?',
    line: 'A UX review of your live store, from £800 + VAT. By the designer behind UK User Experience of the Year 2026.',
    button: 'Book a UX review',
  },
  extras: [
    {
      // His ask, 29 December 2026: the page needs something visual under the hero, not two lists of bullets.
      // These are real reviews, so the page shows the thing being sold. Captions are facts from the article.
      kind: 'media',
      after: 'trust',
      id: 'inside-a-review',
      eyebrow: 'Inside a Shopify UX review',
      heading: 'What a UX review looks like.',
      intro: 'Real reviews, including the boards for Drink Finder and Fuzzball.',
      link: { label: 'Read how a UX review works', href: '/articles/shopify-ux-review/' },
      items: [
        { title: 'Your GA4, read first', body: 'Devices, landing pages, demographics and the purchase journey: who uses the store, and where they leave.', image: ga4, alt: 'GA4 reports from a Shopify UX review: tech, user demographics and the purchase journey.' },
        { title: 'Your journey, on one board', body: 'Drink Finder’s purchase journey mapped in Miro, at the screen sizes that mattered most.', image: drinkFinderBoard, video: versioned('/video/articles/shopify-ux-review/drinkfind-ux-review.mp4'), alt: 'A Drink Finder whisky page on mobile, on a Miro UX review board.' },
        { title: 'What works, as well as what doesn’t', body: 'Every note sits beside the screen it is about. The board marks the good as well as the bad, so you keep what works.', image: board, alt: 'A Miro board from a Shopify UX review, with sticky note annotations beside mobile screens.' },
        { title: 'Colour-coded, screen by screen', body: 'Fuzzball’s review, with colour-coded annotations across the subscription journey. The board is yours to keep.', image: fuzzballBoard, video: versioned('/video/articles/shopify-ux-review/fuzzball-ux-review.mp4'), alt: 'The Fuzzball homepage on mobile, on a Miro UX review board.' },
      ],
    },
  ],
};
