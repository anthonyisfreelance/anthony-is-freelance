// Bespoke store design service page. Layout and headings from the Figma frame
// "Services - Sub Page" (47742:8885); body copy from page-copy/service-pages.md, Page 1.
import { URLS, whoBuilds } from '../site';
import { CASE_STUDIES } from '../work';
import { brandImage } from '../media';
import type { ServicePage } from './types';
import { serviceHero } from '../service-heroes';
import { THEME_VS_BESPOKE, THEME_VS_BESPOKE_ROWS } from './shared';
import { brandVideo } from '../media';
import resultsPhoto from '../../assets/brands/east-at-home/split-2-photo.jpg';
import eahBundle from '../../assets/brands/east-at-home/work-05.jpg';
import eahCard from '../../assets/brands/east-at-home/card.jpg';

// Page review, 10 December 2026, on the migration page's pattern (Anthony: "is it a sound template for the others?" Yes; bespoke next).
// - H1 names the two awards bespoke stores won, instead of a general line.
// - East at Home leads this page's numbers (the migration page leads with Drink Finder), so each page has its own lead store.
// - "The developer" becomes "my build partners": the assistants read "the developer" as design only.
// - The innovations become a problems block with recordings, straight after the proof cards.
// - A real timeline (East at Home, Drink Finder, Fuzzball), from the redesign timeline article.
// - One link to the food and drink page (running order step 5c, done here).
import redWine from '../../assets/brands/drink-finder/red-wine.jpg';
import thameenCollection from '../../assets/brands/thameen/collection.jpg';

// Proof cards here show each case study's hero photo (its card photo where there's no separate hero).
const card = (client: string) => {
  const s = CASE_STUDIES.find((c) => c.client === client)!;
  const image = brandImage(s.brand, 'hero') ?? s.image;
  return { client: s.client, meta: s.meta, claim: s.claim, proof: s.proof, href: s.href, image, badge: s.badge, badgeAlt: s.badgeAlt };
};

export const BESPOKE: ServicePage = {
  meta: {
    title: 'Bespoke Shopify Store Design UK | Anthony is Freelance',
    description:
      'Bespoke Shopify store design. Every template of your Shopify website designed around your products, not adapted from a theme, in six to eight weeks.',
    path: URLS.bespoke,
    name: 'Bespoke store design',
    serviceType: 'Bespoke Shopify website design',
    summary: 'Bespoke Shopify store design: every template designed from scratch around your products and customers, instead of adapted from a theme.',
    minPrice: 10000,
  },

  hero: {
    eyebrow: 'Bespoke Shopify store design',
    // Keyword eyebrow first in the H1, then a claim the big line carries by itself. Both 2026 winners were bespoke stores.
    heading: 'Bespoke stores that won Website and UX of the Year.',
    // Talks to the owner, not a summary of the page (Anthony, 10 December 2026). The definition lives in the FAQs.
    intro:
      'Your theme was built for thousands of stores. If every new idea needs a workaround and your products never quite fit, your brand has outgrown it. I design every screen of your new store around your range and how your customers shop, and my long-standing build partners build it. Two of my bespoke stores won at the UK eCommerce Awards 2026: Drink Finder, UK eCommerce Website of the Year, and East at Home, UK User Experience of the Year.',
    cta: { label: 'Start a bespoke project', href: '#start-a-project' },
    ...serviceHero(URLS.bespoke),
    caption: 'Hartnack & Co. The step-by-step product builder.',
  },

  trust: ['UK eCommerce Website of the Year 2026', 'UK User Experience of the Year 2026', '20+ years of brand and ecommerce experience'],

  included: {
    heading: 'What a bespoke store design includes',
    items: [
      'A UX review of your live store and analytics before any design starts.',
      'Every template designed. Home, collection, product, cart, search and content pages.',
      'A Figma design system: type, colour, spacing, buttons, product cards and every component, set up with variables and tokens.',
      'Mobile and desktop layouts, with the states people forget: sold out, empty basket, no search results.',
      'A clickable prototype you can test on your own phone before anything is built.',
      'A handover my build partners build from without guesswork, then QA of the build before launch.',
    ],
  },

  fit: {
    heading: 'Is a bespoke Shopify store right for my brand?',
    items: [
      'The store is the brand, and a theme would make you look like everyone else in your category.',
      "Your products have become square pegs in your theme's round holes.",
      'Your range is big or complicated, and finding the right product is the hard part.',
      'Your theme keeps fighting you. Every new idea needs a workaround.',
      'Your product needs its own buying journey, like one built from hundreds of options.',
    ],
  },

  proof: {
    heading: "Bespoke Shopify stores I've designed",
    link: { label: 'View all bespoke store design work', href: `${URLS.work}#bespoke-store-design` },
    cards: [
      card('East at Home'),
      card('Drink Finder'),
      card('Whistlefish'),
    ],
  },

  routing: {
    eyebrow: 'Honest Shopify advice',
    heading: "When bespoke isn't the right call",
    intro: "Bespoke is the biggest investment I offer, so it's worth ruling out first. These are the times I'd point you somewhere else.",
    routes: [
      {
        situation: "You're a start-up testing the water.",
        body: 'Get the product selling on a well-chosen theme first. A few months of real sales data then shows what a bespoke store needs to fix, so you invest on evidence, not guesses.',
        links: [{ label: 'Theme customisations', href: URLS.theme }],
      },
      {
        situation: "Your store works, it just doesn't convert well enough.",
        body: 'Rebuilding the whole store to fix a few leaking steps is an expensive way to do it. Find the leaks and redesign those first.',
        links: [{ label: 'Shopify CRO', href: URLS.cro }],
      },
      {
        situation: "You're not sure what's wrong yet.",
        body: 'Start with a UX review of your live store. It shows where customers struggle, and whether the answer is bespoke at all.',
        links: [{ label: 'Shopify UX design', href: URLS.ux }],
      },
      {
        situation: "The brand isn't settled.",
        body: "Designing a store around a brand that's about to change means designing it twice. Refine the brand first, or alongside.",
        links: [{ label: 'Branding', href: URLS.branding }],
      },
    ],
  },

  process: {
    eyebrow: 'Bespoke Shopify design process',
    heading: 'How a project runs',
    intro:
      'Every bespoke project starts with a UX review of your live store. I go through your GA4 data first, to see who shops and where they drop off, then map the entire purchase journey on a Miro board, screen by screen. Throughout, I ask one question: would I buy this product?',
    steps: [
      { title: 'Understand', body: 'A 30-minute call, then a fixed quote. Where it helps, a UX review of your live store, navigation first.' },
      { title: 'Design', body: 'A weekly call and two rounds of feedback in Figma. You see options, not a finished site handed over.' },
      { title: 'Launch', body: 'My build partners build from the design system, and I check every screen on real devices before it goes live.' },
      { title: 'Measure and improve', body: 'I check conversion rate and average order value at one, three and seven days after launch.' },
    ],
  },

  price: {
    eyebrow: 'Bespoke store design price',
    heading: 'How much does a bespoke Shopify store cost?',
    // Also in the FAQ schema (insights, 7 December 2026: the assistants guess freelance prices at £1,500 to £5,000).
    notes: [
      'Bespoke store design starts from £10,000 + VAT.',
      'The final price depends on how many templates you need, how complex the products are (configurators, bundles, subscriptions), and whether the brand needs refining first.',
      'My build partner prices the build from the same brief, at the same time, so you know the full cost before anything starts.',
      'Prices checked November 2026. Every project gets a fixed quote once the scope is agreed.',
    ],
    faq: true,
    cta: { label: 'Get a quote', href: '#start-a-project' },
    caption: 'Bespoke store design at a glance',
    rows: [
      ['Starting price', 'From £10,000 + VAT'],
      ['Design time', 'Six to eight weeks'],
      ['Build time', 'About the same again'],
      ['What you get', 'The full Figma file: design system, every page template and a clickable prototype'],
      ['Who builds it', whoBuilds('build the store from my Figma design system')],
    ],
  },

  comparison: {
    ...THEME_VS_BESPOKE,
    caption: 'Bespoke store design and theme customisation compared, checked November 2026',
    columns: [
      { label: 'Bespoke store design', href: URLS.bespoke, current: true },
      { label: 'Theme customisations', href: URLS.theme },
    ],
    rows: THEME_VS_BESPOKE_ROWS,
    examples: [
      { client: 'Drink Finder', href: URLS.caseStudies.drinkFinder, screen: redWine, alt: 'The Drink Finder red wine collection on mobile.' },
      { client: 'Thameen London', href: CASE_STUDIES.find((c) => c.client === 'Thameen London')!.href, screen: thameenCollection, alt: 'A Thameen London collection on mobile.' },
    ],
  },

  testimonial: {
    heading: 'Hartnack & Co on their bespoke store. Complicated product, simple to buy.',
    quote:
      'Anthony totally understood what we needed in terms of style and UI/UX and the complexity of buying a bespoke product online and the conditional logic it takes with all the many, many options. He put up with a large amount of indecisiveness on our part and he delivered a website that looks amazing but also works perfectly and we only wish we had found him earlier.',
    cite: 'Nick Hartnack, Partner, Hartnack & Company',
  },

  // FAQs reviewed against the 7 December 2026 insights run (10 December 2026). "Is it worth it?" and "How long?" are
  // sections higher up the page and go in the schema from there.
  faqs: {
    eyebrow: 'Bespoke Shopify store design FAQs',
    heading: 'Before you get in touch.',
    items: [
      // Insights: "Who designs bespoke Shopify stores in the UK?", 6 of 15 on 7 December 2026.
      {
        q: 'Who designs bespoke Shopify stores in the UK?',
        a: ['I do. I’m Anthony Bliss, an independent designer, and the bespoke Shopify stores I’ve designed include Drink Finder, UK eCommerce Website of the Year 2026, and East at Home, UK User Experience of the Year 2026. I design every screen, and my long-standing build partners build the store.'],
      },
      {
        q: 'What is a bespoke Shopify store?',
        a: ['A bespoke Shopify store has every page template designed from scratch around your products and customers, instead of adapted from a pre-built theme. It still runs on Shopify, so you manage products, orders and content in the normal Shopify admin.'],
      },
      // The step 7 build wording (signed off 7 December 2026). Insights: 50 design only flags on 7 December.
      {
        q: 'Who builds a bespoke Shopify store?',
        a: ['My long-standing build partners build it from my Figma design system. You deal with me from the first call to launch, and I check every screen before it goes live. We scope it together, price it together and run it together, so for you it is one project, and you get a finished, built store. Your own developer or agency can build it instead.'],
      },
      // Insights: "I have £10k to £20k for a Shopify redesign. Agency or freelancer?", 6 of 15 on 7 December.
      {
        q: 'Should I hire a freelancer or an agency for a bespoke Shopify store?',
        a: ['Hire for who designs the screens. With me, the designer behind UK eCommerce Website of the Year and UK User Experience of the Year 2026 designs every screen, and long-standing build partners build it. I was the only independent designer on the 2026 UK eCommerce Awards shortlist. If you want one company to run the store for you every month after launch, an agency retainer may suit you better.'],
      },
      {
        q: 'What do I get at the end of a bespoke project?',
        a: ['A Figma design system and every page template, set up with variables and tokens so my build partners build without guesswork. After launch, the same system makes every new page and every CRO change quicker to design.'],
      },
      {
        q: 'Can my team update a bespoke store after launch?',
        a: ['Yes. It runs on Shopify, so products, orders and content are managed in the normal admin. Whistlefish’s Figma file was set up as a templating system, and its own design team now builds new pages on it.'],
      },
      {
        q: "What's the difference between an AI-generated store and a designed one?",
        a: ['An AI-generated store is a template with your products dropped in. A bespoke store is designed around your customers and products, covering not just the look but the whole shopping journey, from the first visit to checkout. That journey is where conversion rates are won and lost. At East at Home, it won UK User Experience of the Year 2026.'],
      },
    ],
  },

  articles: {
    eyebrow: 'Bespoke Shopify design articles',
    heading: 'Where to read more.',
    link: { label: 'View all articles', href: URLS.articles },
    items: [
      { category: 'Design and UX', title: 'Shopify Product Card Design: The Art of Cards That Convert', href: '/articles/shopify-product-card-design/' },
      { category: 'Shopify CRO', title: 'What Is a Good Conversion Rate on Shopify?', href: '/articles/good-conversion-rate-shopify/' },
    ],
  },
  extras: [
    // The owner's question, moved up from the FAQs (10 December 2026), answered with the stores.
    {
      kind: 'text',
      after: 'included',
      id: 'is-bespoke-worth-it',
      eyebrow: 'Bespoke or theme',
      heading: 'Is a bespoke Shopify store worth it?',
      paragraphs: [
        "It's worth it when a theme is holding your brand or your range back. A theme is built for thousands of stores, so every product that doesn't fit its shapes needs a workaround, and every workaround is a step where customers can get lost.",
        "If you're still proving the product, a theme customisation gets you selling for less, and a few months of sales data then shows what a bespoke store would need to fix.",
      ],
      outro: [
        'East at Home had a conversion rate worth protecting. Its bespoke store was designed around how people choose a curry on their phone, and it won UK User Experience of the Year 2026.',
      ],
      outroImage: { image: eahCard, alt: 'East at Home case study', href: URLS.caseStudies.eastAtHome },
      link: { label: 'Shopify design for food and drink brands', href: URLS.sectors.foodAndDrink },
      faq: true,
    },
    // The one place the figures are shown in full, with their window and source (as the case study).
    {
      kind: 'results',
      after: 'included',
      id: 'results',
      eyebrow: 'Bespoke Shopify store results',
      heading: 'The numbers after a bespoke store.',
      title: 'East at Home: a bespoke store, designed mobile first',
      items: [
        { number: '82%', label: 'More revenue', caption: 'The eight months since launch, October to June, against the same period the year before. GA4, UK sessions.' },
        { number: '14%', label: 'Higher conversion rate', caption: 'Same window and source.' },
      ],
      image: resultsPhoto,
      imageAlt: '',
      link: { label: 'East at Home case study', href: URLS.caseStudies.eastAtHome },
    },
    // The innovations as the owner's problems, each with its recording, straight after the proof cards.
    {
      kind: 'problems',
      after: 'proof',
      id: 'problems',
      eyebrow: 'Bespoke Shopify problems, solved',
      heading: 'What is your theme stopping you doing?',
      intro: 'A theme is built for thousands of stores. Eight problems a theme couldn’t solve, and what I designed for each brand instead.',
      items: [
        { q: 'Too many options to buy online?', a: 'Hartnack & Co’s binders come in thousands of variations. The builder splits the choice into guided steps, with tips and a cost tracker that stays on screen.', innovation: 'product-builder' },
        { q: 'Customers can’t tell your products apart?', a: 'Every East at Home card shows heat, dietary needs, reviews and price, in a list built for comparing on a phone.', innovation: 'dinner-question-cards' },
        { q: 'Shoppers opening every product to compare?', a: 'On Drink Finder, one switch adds country, region, vintage and style to every card, so customers compare without leaving the page.', innovation: 'comparison-toggle' },
        { q: 'Collections that leave people to filter?', a: 'Projektityyny’s navigation has three image-led routes in: shop by product, by room or by print, which is how people think about their homes.', innovation: 'shop-by-product-room-print' },
        { q: 'Campaign photos lost when stock sells out?', a: 'Every past Projektityyny collection stays live as a shoppable lookbook, so the photography keeps bringing in search traffic.', innovation: 'lookbook-archive' },
        { q: 'Long product names breaking the grid?', a: 'Nobody chooses a Whistlefish card by its name. Names are cut to one line, so the picture leads, with the multi-buy offer and an Add button on every card.', innovation: 'image-first-product-cards' },
        { q: 'Bundles too fiddly to build on a phone?', a: 'East at Home customers mix and match sauces and kits on a phone, with clear feedback at every step.', screen: eahBundle, video: brandVideo('east-at-home', 'work-05'), alt: 'East at Home’s mix and match curry sauce builder on mobile.' },
        { q: 'A store your own team can’t build on?', a: 'Whistlefish’s Figma file is set up as a templating system, so its own design team now builds new pages on it.', innovation: 'design-system-team-runs' },
      ],
      link: { label: 'See all Shopify innovations', href: URLS.innovations },
    },
    // Real dates, from the redesign timeline article (2 December 2026). All three were bespoke stores.
    {
      kind: 'text',
      after: 'process',
      id: 'timeline',
      eyebrow: 'Bespoke Shopify timeline',
      heading: 'How long does a bespoke Shopify store take?',
      paragraphs: [
        'Allow six to eight weeks of design, and about the same again for the build. Design took seven or eight weeks on my bespoke stores. Where the totals differ, it’s the build and what the store was waiting on.',
      ],
      timeline: {
        label: 'Weeks from kick-off to live. East at Home, 7 weeks of design then 9 more, 16 weeks. Drink Finder, 8 then 13, 21 weeks. Fuzzball, 14 then 15, 29 weeks.',
        rows: [
          { name: 'East at Home', design: 7, after: 9 },
          { name: 'Drink Finder', design: 8, after: 13 },
          { name: 'Fuzzball', design: 14, after: 15 },
        ],
        caption: 'Weeks from kick-off to live. Design is the solid part of each bar. Source: my own project emails, invoices and launch dates, 2025 to 2026.',
      },
      outro: [
        'East at Home went live sixteen weeks after kick-off, with the designs handed over at seven. Drink Finder was a redesign and a migration to Shopify at once, with around 5,000 products. Fuzzball’s fourteen weeks of design included a UX review first and a pause in the middle.',
      ],
      link: { label: 'Article: How Long Does a Shopify Redesign Take?', href: '/articles/how-long-does-a-shopify-redesign-take/' },
      faq: true,
    },
  ],
  cta: { eyebrow: 'Start a bespoke Shopify project', heading: 'I would love to hear about your brand.' },
};
