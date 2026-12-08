// Services hub content. Structure from Figma (Services frame); copy from
// page-copy/services-hub.md where Figma has placeholders or out-of-date facts.
import { URLS } from './site';

// First frame of the hero video (public/video/services/service-hero-*.mp4), so the switch is seamless.
import hero from '../assets/site/services/service-hero-poster.jpg';
import { SERVICE_HEROES } from './service-heroes';
import projektityyny from '../assets/brands/projektityyny/card.jpg';
import fuzzball from '../assets/brands/fuzzball/card.jpg';
import thameen from '../assets/brands/thameen/bottles.jpg';
// Situation guide photos: none of them appears anywhere else on the hub (Anthony, 8 December 2026).
import hartnackCard from '../assets/brands/hartnack-and-co/card.jpg';
// Anthony's pick (8 December 2026), cropped in a little from his original (80% of its width, 16:9).
import drinkFinderGin from '../assets/brands/drink-finder/gin.jpg';
import drinkFinderCard from '../assets/brands/drink-finder/card.jpg';
import whistlefishPrint from '../assets/brands/whistlefish/showcase-photo.jpg';
// Anthony's pick (8 December 2026): the tikka masala photo already in the East at Home case study.
import eastAtHomeCurry from '../assets/brands/east-at-home/curry.jpg';
import subscriptionsPhoto from '../assets/brands/fuzzball/split-1-photo.jpg';

export const HUB_META = {
  title: 'Shopify Website Design Services UK | Anthony is Freelance',
  description:
    'Shopify website design services in the UK, from theme customisation to bespoke stores. By Anthony Bliss, winner of two UK eCommerce Awards in 2026.',
  path: URLS.services,
};

export const HUB_HERO = {
  eyebrow: 'Shopify website design services',
  heading: 'For Shopify and Shopify Plus brands',
  intro:
    "My Shopify website design services help UK DTC brands on Shopify and Shopify Plus sell more, with stores that are easy to use and look as good as the products in them. There are eight, from a theme customisation to a fully bespoke store, and each one below shows who it's for, what it costs and where it has worked.",
  image: hero,
  trust: [
    { text: 'UK eCommerce Website of the Year 2026', raised: true },
    { text: '20+ years of brand and ecommerce experience' },
    { text: '4× shortlisted, UK eCommerce Awards 2026' },
    { text: '5.0 on Google', raised: true, google: true },
  ],
};

// Prices as set in the Figma frame. One format everywhere: "From £X + VAT".
export const ALL_SERVICES = [
  {
    name: 'Branding',
    slug: 'branding',
    href: URLS.branding,
    ...SERVICE_HEROES[URLS.branding],
    price: 3000,
    body: 'Branding is for brands that got the product out with a basic identity and now need it to look as good as the product. I can do full rebrands or brand refinements. Recent logo and identity work is on the branding page.',
    serviceType: 'Ecommerce brand identity',
  },
  {
    name: 'UX design',
    slug: 'ux-design',
    href: URLS.ux,
    ...SERVICE_HEROES[URLS.ux],
    // UX is built into theme and bespoke projects; only the standalone review is priced (30 October 2026).
    price: undefined,
    priceNote: 'Included with design projects. UX review from £800 + VAT',
    body: "Shopify UX design is for big ranges and complex products, where finding the right product is the hard part. Whistlefish's store routes shoppers in by occasion and recipient, so a big range of cards stays easy to browse.",
    serviceType: 'Shopify UX design',
  },
  {
    name: 'Bespoke store design',
    slug: 'bespoke-store-design',
    href: URLS.bespoke,
    ...SERVICE_HEROES[URLS.bespoke],
    price: 10000,
    body: "Bespoke store design is for brands that have outgrown their theme and have data to make informed decisions for a bespoke user journey. Hartnack & Co's bespoke store includes a product configurator that handles hundreds of option combinations, something no theme could do.",
    serviceType: 'Bespoke Shopify website design',
  },
  {
    // Off the hub for now (comment, 21 October 2026). Delete `hidden` to bring it back.
    hidden: true,
    name: 'Shopify Plus design',
    slug: 'shopify-plus-design',
    href: URLS.plus,
    // Jing Tea image to come.
    image: undefined,
    price: 10000,
    body: 'Shopify Plus design is for high-volume brands already on Plus, or moving to it. Jing Tea runs on a Plus store I designed.',
    serviceType: 'Shopify Plus website design',
  },
  {
    name: 'Shopify CRO',
    slug: 'shopify-cro',
    href: URLS.cro,
    ...SERVICE_HEROES[URLS.cro],
    price: 3000,
    body: 'Shopify CRO is for stores with steady traffic and a conversion rate that has stalled. At East at Home, conversion rose 14% from October to June against the year before, and the store won UK User Experience of the Year 2026.',
    serviceType: 'Shopify conversion rate optimisation',
  },
  {
    name: 'Migrations',
    slug: 'migrations',
    href: URLS.migrations,
    ...SERVICE_HEROES[URLS.migrations],
    price: 5000,
    body: "Migrations are for brands on Magento, WooCommerce, BigCommerce, Wix or a custom platform that's holding back checkout, speed or day-to-day running. After Drink Finder moved to Shopify, website sales rose 34% from September to February against the year before, and the store won UK eCommerce Website of the Year 2026.",
    serviceType: 'Shopify migration design',
  },
  {
    name: 'Subscriptions',
    slug: 'subscriptions',
    href: URLS.subscriptions,
    ...SERVICE_HEROES[URLS.subscriptions],
    price: 3000, // from £3,000 as CRO changes; theme and bespoke subscription work price with those projects (1 November 2026)
    body: "Subscription design is for brands where repeat purchase is the business model, from quizzes to build-a-box flows. Fuzzball's conversion rate rose 63% in the 12 months after launch.",
    serviceType: 'Shopify subscription design',
  },
  {
    name: 'Theme customisations',
    slug: 'theme-customisations',
    href: URLS.theme,
    ...SERVICE_HEROES[URLS.theme],
    price: 5000,
    body: 'Theme customisations are for brands that need to move quickly, or want to see how far a premium theme goes before going bespoke. Thameen London, a luxury fragrance house stocked in Harrods, runs on one.',
    serviceType: 'Shopify theme customisation',
  },
  {
    // Built into every project, never sold or priced on its own (brief, 11 October 2026).
    name: 'AI search visibility',
    slug: 'ai-search-visibility',
    href: URLS.aiSearch,
    ...SERVICE_HEROES[URLS.aiSearch],
    price: undefined,
    priceNote: 'Included with design projects',
    body: 'AI search visibility is built into every store I design, bespoke or theme, so AI assistants like ChatGPT can find, read and recommend it.',
    serviceType: 'Shopify AI search visibility design',
  },
];

export const SERVICES_LIST = ALL_SERVICES.filter((s) => !('hidden' in s && s.hidden));

export const formatPrice = (n: number) => `From £${n.toLocaleString('en-GB')} + VAT`;

export const SERVICES_GRID = {
  eyebrow: 'Shopify web design',
  heading: 'Eight services, and how they have got results',
  intro: "Each of the eight Shopify design services below says who it's for, how it's priced and where it has worked.",
  note: 'Prices checked November 2026. Every project gets a fixed quote once the scope is agreed.',
};

// Situation guide. `links` are woven into the paragraph where the service is named.
// `proof` is one short line under the paragraph: the client, linked to its case study, then the fact
// as that case study states it (figure, window and source).
export const SITUATIONS = {
  eyebrow: 'Shopify store design services',
  heading: 'Which service is right for your store?',
  intro:
    "Most Shopify brand owners come to me with one of these questions about their store. Each one points to a different service, and the right one depends on your business, so that's where I start.",
  items: [
    {
      quote: 'Do I need a bespoke Shopify store or a theme customisation?',
      photo: hartnackCard,
      // Both routes described by who they suit, bespoke first. Never one as the cheaper stand-in for the
      // other (Anthony, 8 December 2026: the old copy put bespoke down and celebrated themes).
      body: [
        { text: 'A ' }, { text: 'bespoke Shopify store', href: URLS.bespoke },
        { text: ' is for a range, product or brand that needs a shopping journey no theme has. I design it from scratch around how your customers buy and where the business is heading. A ' },
        { text: 'theme customisation', href: URLS.theme }, { text: ' suits a tighter budget, and a premium theme is often a great starting point.' },
      ],
      proof: { client: 'Hartnack & Co', href: '/work/hartnack-and-co/', brand: 'hartnack-and-co', image: 'card', number: undefined, label: 'Hartnack & Co', caption: 'A bespoke store with a product configurator covering hundreds of option combinations.' },
      href: URLS.bespoke,
    },
    {
      quote: "Why can't customers find products on my Shopify store?",
      photo: drinkFinderCard,
      body: [
        { text: "When a range outgrows its navigation, it's a structure problem, not a styling one. " },
        { text: 'Shopify UX design', href: URLS.ux },
        { text: ' starts with a UX review of your live store, sometimes called a UX audit, then sorts the navigation and collections so the range is easy to shop.' },
      ],
      proof: { client: 'Drink Finder', href: URLS.caseStudies.drinkFinder, brand: 'drink-finder', image: 'card', number: '32%', label: 'More Drink Finder customers', caption: 'September to February against the year before. EPoS till data, marketplaces excluded.' },
      href: URLS.ux,
    },
    {
      quote: 'Does my store need a full Shopify redesign?',
      photo: whistlefishPrint,
      photoPosition: 'center 12%',
      body: [
        // The case for a redesign is the data (Anthony, 8 December 2026): it decides the journeys and UX
        // decisions that will mean the most to the customer.
        { text: 'A full Shopify redesign is worth it when you have the data to guide it. Your analytics show where customers get stuck, so every journey and UX decision is made where it will mean the most to them. I start with your numbers and what the business needs, then design a ' },
        { text: 'bespoke store', href: URLS.bespoke }, { text: ' or a ' },
        { text: 'theme customisation', href: URLS.theme }, { text: '.' },
      ],
      // Whistlefish as the bespoke redesign proof (Anthony, 8 December 2026). Wording as the work page states it.
      proof: { client: 'Whistlefish', href: '/work/whistlefish/', brand: 'whistlefish', image: 'card', number: undefined, label: 'Whistlefish', caption: 'A bespoke Shopify 2.0 redesign their own team now builds on. Live April 2025.' },
      href: URLS.bespoke,
    },
    {
      quote: 'Why is my Shopify conversion rate low?',
      photo: eastAtHomeCurry,
      body: [
        { text: 'A low Shopify conversion rate means something in the journey is stopping people buying. Your data shows where, and ' },
        { text: 'Shopify CRO', href: URLS.cro },
        { text: ' finds out why and fixes those steps, without countdown timers or pressure tactics.' },
      ],
      proof: { client: 'East at Home', href: URLS.caseStudies.eastAtHome, brand: 'east-at-home', image: 'card', number: '82%', label: 'More East at Home revenue, and a 14% higher conversion rate', caption: 'October to June against the year before. GA4, UK sessions.' },
      href: URLS.cro,
    },
    {
      quote: 'Is a Shopify migration right for my store?',
      photo: drinkFinderGin,
      body: [
        { text: 'A ' }, { text: 'Shopify migration', href: URLS.migrations },
        // "Brands growing fast should look at Shopify Plus" comes back when the Plus page goes live.
        { text: " is right when your platform, such as Magento, WooCommerce, BigCommerce or Wix, is what holds the business back. I design the new store, so the migration fixes what the old platform couldn't, and your old store trades until launch." },
      ],
      proof: { client: 'Drink Finder', href: URLS.caseStudies.drinkFinder, brand: 'drink-finder', image: 'champagne', position: 'center 22%', number: '34%', label: 'More Drink Finder website sales after moving to Shopify', caption: 'September to February against the year before. EPoS till data, marketplaces excluded.' },
      href: URLS.migrations,
    },
    // Subscriptions replaces the first-store card (8 December 2026): the hub FAQ "Is Shopify's AI store
    // builder good enough?" already answers that one, and nothing linked to #first-store.
    {
      quote: 'How do I get more subscribers on my Shopify store?',
      photo: subscriptionsPhoto,
      photoPosition: 'center 35%',
      body: [
        { text: 'Shopify subscription design', href: URLS.subscriptions },
        { text: ' covers the pages and flows customers use to subscribe: product pages, quizzes, build-a-box journeys and the account pages for pausing or changing an order. I design them so every choice is clear, and it is priced with your CRO, theme or bespoke project.' },
      ],
      proof: { client: 'Fuzzball', href: '/work/fuzzball/', brand: 'fuzzball', image: 'card', number: '63%', label: 'Higher Fuzzball conversion rate', caption: 'August 2025 to August 2026 against the same months a year earlier. GA4.' },
      href: URLS.subscriptions,
    },
  ],
};

export const RECENT_WORK = {
  eyebrow: 'Shopify design projects',
  heading: 'Three recent stores and what changed.',
  link: { label: 'View all Shopify success stories', href: URLS.work },
  cards: [
    {
      client: 'Projektityyny',
      meta: 'Home · June 2026',
      claim: 'A mobile-first store launch for a Nordic-inspired textiles brand',
      image: projektityyny,
      href: '/work/projektityyny/',
    },
    {
      client: 'Thameen London',
      meta: 'Beauty · March 2026',
      claim: 'Off headless, onto a premium theme the team runs themselves',
      image: thameen,
      href: '/work/thameen-london/',
    },
    {
      client: 'Fuzzball',
      meta: 'Pets · August 2025',
      claim: '63% higher conversion rate after a subscription redesign',
      image: fuzzball,
      href: '/work/fuzzball/',
    },
  ],
};

export const HUB_TESTIMONIAL = {
  eyebrow: 'Shopify design client feedback',
  heading: 'Led by data, not guesswork.',
  quote:
    'We were also impressed by how data driven Anthony was: the first thing he did was do an analysis of our website to identify click rates and where page views were dropping off. This analysis allowed us to figure out where exactly our priorities need to be.',
  cite: 'Jaideep Shah, Director, Zen Maitri · 2025',
};

export const HUB_FAQS = {
  eyebrow: 'Shopify website design FAQs',
  heading: 'Before you choose a service',
  items: [
    {
      q: 'How much does Shopify website design cost?',
      a: ['Shopify website design starts from £5,000 + VAT for a theme customisation and £10,000 + VAT for a bespoke store design. Every project gets a fixed quote once the scope is agreed.'],
    },
    {
      q: 'Does your price include the developer?',
      a: [`You get one fixed quote for the design and one for the build, together, before anything starts. The starting prices on this page are the design quote. I design every screen, my long-standing build partners build it, and I check every screen before launch. Your own team or agency can build it instead.`],
    },
    {
      q: 'What do you need from me before you can quote?',
      a: ["A brief is ideal. If you don't have one, I'll send you a short template to fill in."],
    },
    {
      q: 'What happens if we want to add something mid-project?',
      a: ["New ideas go on a phase-two list, so the current phase stays on time and on budget. If something needs to come in now, I'll tell you what it adds before any work starts."],
    },
    {
      q: 'Do you handle SEO, Klaviyo or loyalty apps?',
      a: ['I design how they look and where they sit. Setup belongs with the developer, and I can introduce specialists for SEO and Klaviyo.'],
    },
    {
      q: "Is Shopify's AI store builder good enough?",
      a: ["For a first store, yes. It gives you a clean, working design in seconds, on the same checkout as every other Shopify store. It works from the few words you type, so it can't know your customers, your range or how your brand should feel. That's the gap a designed store fills."],
    },
    {
      q: 'Do you work with brands outside the UK?',
      a: ["Yes. I'm based in Falmouth, Cornwall, and most clients are UK DTC brands, but I can work with brands anywhere. Everything runs through Figma and regular video calls."],
    },
    {
      q: 'Do you design international Shopify stores?',
      a: ['Yes. I design how shoppers choose their country, and where that selector sits depends on how many of your customers need it: the header, inside the menu or the footer. [Projektityyny](/work/projektityyny/) sells to 50 countries through Shopify Markets, with the selector in the menu and again in the footer. [Wide Fit Shoes](/work/wide-fit-shoes/) runs separate UK and US stores from one design system.'],
    },
    {
      // The hub's one link to a sector page, as a buyer's question (7 December 2026; was a lone link under the
      // "Eight services" heading). No "By sector" section until the second sector page is live.
      q: 'Do you design for food and drink brands?',
      a: [`Yes. Both of my 2026 award winners sell food and drink: Drink Finder, UK eCommerce Website of the Year, and East at Home, UK User Experience of the Year. See [Shopify design for food and drink brands](${URLS.sectors.foodAndDrink}).`],
    },
  ],
};
