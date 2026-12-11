// Shopify UX design. Copy: page-copy/service-pages.md, Page 6.
// Lives at the existing /freelance-ux-ui-designer/ URL for now ([CONFIRM] the doc's move to
// /shopify-website-design/shopify-ux-design/ with a 301).
import { URLS, whoBuilds } from '../site';
import type { ServicePage } from './types';
import { serviceHero } from '../service-heroes';
// Lifestyle hero from Drive services/<service>/hero-lifestyle.jpg
import { card, ROUTING_EYEBROW, PRICE_NOTE, QUOTE, ALL_ARTICLES, ARTICLE } from './shared';

export const UX: ServicePage = {
  meta: {
    title: 'Shopify UX Design and UX Reviews | Anthony is Freelance',
    description:
      'Shopify UX design and UX reviews that start with your navigation and your data. By the designer behind UK User Experience of the Year 2026.',
    path: URLS.ux,
    name: 'Shopify UX design',
    serviceType: 'Shopify UX design',
    minPrice: 800,
  },
  hero: {
    eyebrow: 'Shopify UX designer',
    heading: 'Easy to find, easy to buy.',
    intro:
      'Shopify UX design helps decide how customers find, compare and buy your products before anything is styled. I start with a UX review of your live store: your GA4 data first, to see who shops and where they drop off, then the entire purchase journey mapped on a Miro board, screen by screen. Then I design the fixes in Figma, with wireframes first, when it is needed. UX design is built into every theme customisation and bespoke store, and a UX review of your live store on its own starts from £800 + VAT. East at Home won UK User Experience of the Year 2026.',
    cta: { label: 'Book a UX review', href: '#start-a-project' },
    ...serviceHero(URLS.ux),
    caption: 'Whistlefish. The collection drill-down on mobile.',
  },
  trust: ['UK User Experience of the Year 2026', 'The navigation is where a good site is won and lost', 'I use your real data, not made-up personas'],
  included: {
    heading: 'Shopify UX review: what it covers',
    items: [
      'Your analytics. Who shops, on which devices, and where they drop off.',
      'Navigation and collections. How many routes lead to each product, and whether they match how people actually shop.',
      "Product cards and product pages. What customers need to decide, and whether it's there.",
      'Trust. Your reviews, delivery information and returns, as a first-time customer sees them.',
      'Cart and checkout. Every step and every extra decision.',
      'You get a Miro board of real screenshots from your store, annotated, then a call to walk through it and agree what to fix first.',
    ],
  },
  fit: {
    heading: "Ecommerce UX design: who it's for",
    items: [
      'Your range is big, and customers struggle to find the right product.',
      'Your products are complex, and choosing is the hard part.',
      "You're planning a redesign and want it based on evidence.",
    ],
  },
  proof: {
    heading: 'Key Shopify UX design projects',
    link: { label: 'View all Shopify UX design work', href: `${URLS.work}#shopify-ux-design` },
    // Running order step 5c (11 December 2026): one link to the food and drink page beside the East at Home and
    // Drink Finder cards. Sector anchor, never "Shopify designer".
    sectorLink: { label: 'Shopify design for food and drink brands', href: URLS.sectors.foodAndDrink },
    cards: [card('East at Home'), card('Whistlefish'), card('Drink Finder')],
  },
  routing: {
    eyebrow: ROUTING_EYEBROW,
    heading: "When Shopify UX design isn't the right call",
    routes: [
      { situation: 'You just need the store to look current.', body: 'If the journey already works, a refresh on a premium theme is quicker.', links: [{ label: 'Theme customisations', href: URLS.theme }] },
      { situation: 'You know exactly which step loses sales.', body: 'Go straight to fixing and measuring that step.', links: [{ label: 'Shopify CRO', href: URLS.cro }] },
      { situation: "The journey is fine, the brand isn't.", body: "When customers find what they want but the store doesn't feel like you, it's a brand job.", links: [{ label: 'Branding', href: URLS.branding }] },
    ],
  },
  process: {
    eyebrow: 'Shopify UX design process',
    heading: 'How a project runs',
    intro:
      'No two UX projects run the same way. Inside a theme or bespoke project, the review shapes everything I design. On its own, as a UX audit of your live store, it gives you a prioritised list of fixes, some you can make yourself, so the budget goes where it counts. Either way, I ask one question throughout: would I buy this?',
    steps: [
      { title: 'Understand', body: 'A call, a fixed quote, then a UX review of the analytics and then the purchase journey mapped out on a Miro board.' },
      { title: 'Design', body: 'We create a document of fixes and tweaks, some you can do yourself. Some will need design time. We can work through a priority order to suit your budget.' },
      { title: 'Launch', body: "The work feeds a theme customisation, a bespoke design or your developer's list, and I check it before launch." },
      { title: 'Measure and improve', body: 'I check conversion rate and average order value at one, three and seven days after launch.' },
    ],
  },
  innovations: {
    eyebrow: 'Shopify UX innovations',
    heading: 'Making the right product easy to find.',
    intro: "Most of these start in the navigation, because that's where customers go first.",
    items: [
      { client: 'Whistlefish', title: 'Image-first product cards', body: 'Product names truncated on purpose, because nobody buys a greeting card for its name.' },
      { client: 'East at Home', title: 'Product cards that answer dinner questions', body: 'Every card shows spice level, dietary needs and flavour, in a list built for comparing on mobile.' },
      { client: 'Projektityyny', title: 'Shop by product, room or print', body: 'Three image-led routes in from the navigation match how people think about their homes.' },
    ],
  },
  testimonial: {
    heading: 'Whistlefish on their Shopify UX. Found it, bought it.',
    quote:
      "The new UX and UI were exceptional — customers could find products and complete purchases effortlessly, while the clean, professional design made browsing intuitive and trustworthy. Using Figma as a templating system meant all of our building blocks worked seamlessly together, and we've since been able to carry that framework into our own design team, making adjustments easily while staying true to the original vision.",
    cite: 'Will Manders, Head of Ecommerce, Whistlefish',
  },
  price: {
    eyebrow: 'UX design price',
    heading: 'How much does Shopify UX design cost?',
    notes: [PRICE_NOTE],
    cta: QUOTE,
    caption: 'UX design at a glance',
    rows: [
      ['Starting price', 'Included in theme customisations and bespoke stores. A UX review on its own from £800 + VAT'],
      ['Design time', 'Two to three weeks from review to design.'],
      ['Build time', "Depends on where the work goes: a theme customisation, a bespoke design or your developer's priority list."],
      ['What you get', 'A UX review on a Miro board, then the fixes designed in Figma'],
      ['Who builds it', whoBuilds('build what I design')],
    ],
  },
  comparison: {
    eyebrow: 'UX review on its own vs in a design project',
    heading: 'Which suits your store?',
    caption: 'A standalone Shopify UX review and UX inside a design project compared, checked November 2026',
    columns: [
      { label: 'UX review on its own', href: URLS.ux, current: true },
      { label: 'UX in a design project', href: URLS.services },
    ],
    rows: [
      ['Price', 'From £800 + VAT', 'Included in theme customisations, from £5,000 + VAT, and bespoke stores, from £10,000 + VAT'],
      ['What you get', 'An annotated Miro board of your store and a prioritised list of fixes', 'The fixes designed into the new store in Figma'],
      ['Who makes the fixes', 'You, your team or your developer, in priority order, some without any design time', 'The developer builds from the design, and I check it before launch'],
      ['Best when', "You want to know what's wrong before committing a bigger budget", "You're ready to redesign, and want the evidence behind every decision"],
    ],
  },
  faqs: {
    eyebrow: 'Shopify UX design questions',
    heading: 'Before you get in touch.',
    items: [
      // "Audit" is the word most agencies and buyers use for this (29 November 2026).
      { q: 'Is a Shopify UX review the same as a UX audit?', a: ['Yes. Some agencies call it a Shopify audit or a UX audit. Mine is a UX review of your live store: your GA4 data first, then the whole purchase journey mapped screen by screen on a Miro board, and a prioritised list of fixes. On its own it starts from £800 + VAT.'] },
      { q: "What's the difference between UX and CRO?", a: ["Less than most people think. Both are about the shopping experience, and most fixes from a UX review lift conversion too. The difference is focus: CRO measures the steps that lose sales in conversion rate and order value, while UX looks at the whole journey, including finding products, joining the email list and coming back later. A customer who doesn't buy today but remembers you is still a win, which is why I avoid stressful, time-pressured tactics."] },
      { q: 'Do you use personas?', a: ['I start from your real data instead: analytics, reviews and how customers actually move through the store. Invented personas are guesses, and a review built on guesses tends to confirm them.'] },
      { q: "Do the small details really matter?", a: ["The small things carry the store. I iterate a single button many times before it goes into the design system, and product cards get more time than any hero. For a timber merchant, I swapped the shopping basket icon for a flatbed trolley, because nobody puts a length of oak in a basket. It's those little touches that can make all the difference."] },
    ],
  },
  articles: {
    eyebrow: 'Shopify UX articles',
    heading: 'Where to read more.',
    link: ALL_ARTICLES,
    items: [ARTICLE.uxReview, ARTICLE.productComparisons],
  },
  extras: [
    {
      kind: 'text',
      after: 'trust',
      id: 'navigation-first',
      eyebrow: 'Why navigation first',
      heading: 'Shopify UX starts with your navigation',
      paragraphs: [
        "Years of watching session recordings taught me that customers go straight to the navigation. The navigation is your store. If customers can't find the right product, the product page doesn't matter, however good it is. So the navigation is the first thing I review, and the part I most enjoy getting right.",
      ],
    },
  ],
  cta: { eyebrow: 'Book a Shopify UX review', heading: 'Send me your store URL.' },
};
