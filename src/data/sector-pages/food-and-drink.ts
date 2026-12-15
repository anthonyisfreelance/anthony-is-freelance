// Food and drink sector page (27 November 2026; launched 7 December 2026). The template is SectorPage.astro.
//
// Voice (7 December 2026): first person, as on the rest of the site, and talking to the reader ("you", "your store").
// It was third person from 27 November ("Anthony", "him"); he found that inconsistent with every other page.
// The one exception is the hero intro: its first two sentences name him ("Anthony Bliss designs..."), as at launch,
// because he found that stronger as a brand claim. The intro ends "You get the whole store, designed and built." (he found the longer who-builds-it ending odd in the hero; that detail lives in the prices note and the FAQs). "One call, one brief, one timeline." was cut on 15 December 2026: he said counting lines read as AI. No "him" anywhere.
// Every line is still a fact from the two case studies: no slogans, nothing that couldn't be checked.
// Who builds it: say plainly that the build partner prices from the same brief, at the same time, and that it runs as one project.
// No counting lists (cut 15 December 2026, he said they read as AI), and never count the quotes. Never "separately", "one quote" or "one invoice".
//
// Six rules keep this page off the homepage's broad terms (agreed 27 November 2026):
//   1. "Designer" always has the sector attached. Never "Shopify designer UK" or "Shopify expert".
//   2. "Designer" sits in the title tag, the H1 and the byline link only. H2 eyebrows use sector nouns.
//   3. No "UK" beside "designer".
//   4. Sector first in the page's own URL slug and the title tag.
//   5. One link to the homepage, anchored "freelance Shopify designer", in the byline.
//   6. Links into this page use sector anchors, e.g. "Shopify design for food and drink brands".
//
// Figures appear twice at most: 34% and 82% on their cards and in the results numbers.
import { URLS, GOOGLE_RATING } from '../site';
import { AWARD_LINKS } from '../awards';
import { card } from '../service-pages/shared';
import { brandVideo } from '../media';
import type { SectorPage } from './types';
// The hero loop's first frame (7 December 2026; was the East at Home spices photo). The clip is a whisky swirl.
import heroImage from '../../assets/site/sectors/food-and-drink-hero-poster.jpg';
import resultsImage from '../../assets/brands/drink-finder/margarita.jpg';
import curry from '../../assets/brands/east-at-home/showcase-photo.jpg';
import dfSavings from '../../assets/brands/drink-finder/work-savings-mobile.jpg';
import eahQuantity from '../../assets/brands/east-at-home/work-03.jpg';
import eahBundle from '../../assets/brands/east-at-home/work-05.jpg';
// A still of the bag from the work-04 recording (the case study's own still is the collection it ends on).
import eahBag from '../../assets/brands/east-at-home/bag-mobile.jpg';
import dfMenu from '../../assets/brands/drink-finder/work-menu-mobile.jpg';

export const FOOD_AND_DRINK: SectorPage = {
  meta: {
    title: 'Food and Drink Shopify Designer | Anthony is Freelance',
    description:
      'The UK eCommerce Website of the Year 2026 sells wine. The UK User Experience of the Year sells curry sauce. Anthony Bliss designed both stores.',
    // Under the services hub, as the service pages are, so the three sector pages sit in the site's hierarchy (29 November 2026).
    path: URLS.sectors.foodAndDrink,
    name: 'Food and drink brands',
    serviceName: 'Shopify design for food and drink brands',
    serviceType: 'Food and drink ecommerce website design',
    audience: 'Food and drink brands',
  },
  hero: {
    // No eyebrow on sector page H1s: the sector claim is the whole heading (27 November 2026).
    heading: 'Shopify designer for food and drink brands',
    intro:
      'Anthony Bliss designs the UK’s best food and drink stores on Shopify, and the judges agree. In 2026 Drink Finder won UK eCommerce Website of the Year and East at Home won UK User Experience of the Year. You get the whole store, designed and built.',
    cta: { label: 'Start a food and drink project', href: '#start-a-project' },
    image: heroImage,
    video: '/video/sectors/food-and-drink-hero',
    imageAlt: '',
    // What a founder asks first: cost, time and who builds it. The awards, the Google rating and the years are in
    // the bar at the top of every page, so they are not repeated here (7 December 2026). Each fact links to its proof.
    trust: [
      { text: 'Design from £5,000 + VAT', href: '#services' },
      { text: 'East at Home: live in sixteen weeks', href: '/articles/how-long-does-a-shopify-redesign-take/' },
      { text: 'Design and build, one project', href: '#questions' },
    ],
  },
  work: {
    eyebrow: 'Award-winning food and drink Shopify websites',
    heading: 'Judged the best in the UK. Twice.',
    cards: [card('Drink Finder'), card('East at Home')],
    // Every value is stated in the two case studies. Plain text, so search and AI tools can quote what was designed (29 November 2026).
    facts: [
      {
        client: 'Drink Finder',
        rows: [
          { label: 'Sells', value: 'More than 5,000 wines and spirits, from Constantine Stores, a Cornish merchant trading for more than 65 years' },
          { label: 'Sold to', value: 'Retail and trade buyers, from one store' },
          { label: 'Project', value: 'A Shopify migration from a bespoke platform, with a full redesign and a brand refinement' },
          { label: 'Designed for it', value: 'A comparison toggle, multi-buy buttons, an offers button and a mobile menu built around the whole range' },
          { label: 'Recognition', value: 'Winner, UK eCommerce Website of the Year 2026. Shortlisted, Food & Drink eCommerce Website of the Year' },
        ],
      },
      {
        client: 'East at Home',
        rows: [
          { label: 'Sells', value: 'Restaurant-quality curry sauces and spice kits for cooking at home' },
          { label: 'Sold to', value: 'Direct to consumer (DTC), with more than half of shoppers on a phone' },
          { label: 'Project', value: 'A bespoke, mobile-first redesign on Shopify' },
          { label: 'Designed for it', value: 'A mix and match bundle builder, product cards that answer dinner questions and a bag that shows what the next item unlocks' },
          { label: 'Recognition', value: 'Winner, UK User Experience of the Year 2026. Shortlisted, B2C eCommerce Website of the Year' },
        ],
      },
    ],
    // The sector category, from the awards record on /awards/.
    note: 'UK eCommerce Awards 2026: four shortlistings and two wins. I was the only independent designer on the shortlist.',
    noteLink: { label: 'See the winners on the organiser’s site', href: AWARD_LINKS.winners },
    // The link back to /awards/, the page ChatGPT cites for food and drink (launch checklist, 7 December 2026).
    awardsLink: { label: 'See the full awards record', href: URLS.awards },
    link: { label: 'View all Shopify success stories', href: URLS.work },
  },
  results: {
    // Migration is in the heading: the Drink Finder figures come from a move to Shopify (29 November 2026).
    eyebrow: 'Food and drink Shopify migration and redesign',
    heading: 'The numbers behind the awards.',
    image: resultsImage,
    imageAlt: '',
    // Windows and sources from the case studies (signed off with the clients for the awards).
    groups: [
      {
        title: 'Drink Finder: a migration from a bespoke platform to Shopify',
        items: [
          { number: '34%', label: 'More website sales', caption: 'September to February vs a year earlier. EPoS till data.' },
          { number: '32%', label: 'More customers', caption: 'Same window and source.' },
        ],
      },
      {
        title: 'East at Home: a mobile-first redesign on Shopify',
        items: [
          { number: '82%', label: 'More revenue', caption: 'October to June vs a year earlier. GA4, UK sessions.' },
          { number: '14%', label: 'Higher conversion rate', caption: 'Same window and source.' },
        ],
      },
    ],
  },
  strips: {
    afterQuotes: { image: curry, alt: 'Two East at Home curries in steel dishes, from the brand photography.', position: 'center 35%' },
  },
  problems: {
    // The buyer's problem first, as a question, then what was designed for a named store (7 December 2026; his ask:
    // talk to the customer, not "look what I have done"). Replaces the innovation tiles and the features tiles.
    // Every answer is a fact from the two case studies.
    eyebrow: 'Food and drink Shopify problems, solved',
    heading: 'Which of these is costing your store orders?',
    intro: 'Eight problems food and drink stores run into, and what I designed to fix each one.',
    items: [
      { q: 'Too many products to browse on a phone?', a: 'Drink Finder’s mobile menu was designed from scratch around more than 5,000 products, so a Spanish Rioja is a few taps from the home screen.', screen: dfMenu, video: brandVideo('drink-finder', 'work-menu-mobile'), alt: 'The Drink Finder mobile menu, listing wine, whisky, rum, gin and more.' },
      { q: 'Shoppers opening every product to compare?', a: 'On Drink Finder, one switch adds country, region, vintage and style to every card, so they compare without leaving the page.', innovation: 'comparison-toggle' },
      { q: 'Customers can’t tell your products apart?', a: 'Every East at Home card shows heat, dietary needs, reviews and price, in a list built for comparing on a phone.', innovation: 'dinner-question-cards' },
      { q: 'Pop-ups getting in the way of checkout?', a: 'Drink Finder’s offers moved into a button in the header, so nothing covers the buttons that matter.', innovation: 'offers-button' },
      { q: 'Multi-buy offers going unnoticed?', a: 'Drink Finder shows one, six and twelve bottle offers as buttons above the price, and the basket shows the next saving.', screen: dfSavings, video: brandVideo('drink-finder', 'work-savings-mobile'), alt: 'A Drink Finder wine page on mobile, with one, six and twelve bottle buttons above the price.' },
      { q: 'Want bigger orders without the hard sell?', a: 'East at Home shows the saving growing as customers add more pouches, in pounds and per pack. No pressure tactics.', screen: eahQuantity, video: brandVideo('east-at-home', 'work-03'), alt: 'An East at Home curry sauce page on mobile, with pack sizes and their savings.' },
      { q: 'Free delivery threshold not landing?', a: 'East at Home’s bag shows what the next item unlocks: free delivery at £35, then a free recipe book at £50.', screen: eahBag, video: brandVideo('east-at-home', 'work-04'), alt: 'The East at Home bag on mobile, with a two-tier progress bar towards free delivery and a free recipe book.' },
      { q: 'Bundles too fiddly to build on a phone?', a: 'East at Home customers mix and match sauces and kits on a phone, with clear feedback at every step.', screen: eahBundle, video: brandVideo('east-at-home', 'work-05'), alt: 'East at Home’s mix and match curry sauce builder on mobile.' },
    ],
    link: { label: 'See all Shopify innovations', href: URLS.innovations },
  },
  quotes: {
    eyebrow: 'Food and drinks brands',
    heading: 'In their own words.',
    // Word for word from src/data/testimonials.ts. Different lines from the ones on the homepage.
    items: [
      { quote: 'He kept the ‘Drink Finder’ soul intact while significantly smoothing out the user journey.', cite: 'Jon Wigmore, Marketing & E-Commerce, Constantine Stores Ltd, home of Drink Finder · 2026', logo: 'drink-finder', href: `${URLS.testimonials}#drink-finder` },
      { quote: 'When I first saw Anthony’s work I knew that he was the right person for us, my initial hunch turned out to be correct.', cite: 'Ali Zaman, Owner, East at Home · 2026', logo: 'east-at-home', href: `${URLS.testimonials}#east-at-home` },
    ],
  },
  logos: {
    eyebrow: 'Ecommerce brands',
    heading: 'Food and drink, and far beyond.',
    // The logos are images, so this line names the clients for search and AI tools.
    line: 'Dyson and Wrangler, Drink Finder and East at Home in food and drink, and Thameen London, Whistlefish, Wide Fit Shoes and Dr Lipp. Every logo opens the work.',
    // The biggest names first (his ask, 7 December 2026), then food and drink, then the wider list. Same logos and links as the homepage.
    logos: [
      { name: 'Dyson', slug: 'dyson', href: URLS.dyson },
      { name: 'Wrangler', slug: 'wrangler', href: URLS.wrangler },
      { name: 'Drink Finder', slug: 'drink-finder', href: URLS.caseStudies.drinkFinder },
      { name: 'East at Home', slug: 'east-at-home', href: URLS.caseStudies.eastAtHome },
      { name: 'Thameen London', slug: 'thameen', href: '/work/thameen-london/' },
      { name: 'Whistlefish', slug: 'whistlefish', href: '/work/whistlefish/' },
      { name: 'Wide Fit Shoes', slug: 'wide-fit-shoes', href: '/work/wide-fit-shoes/' },
      { name: 'Dr Lipp', slug: 'dr-lipp', href: '/work/dr-lipp/' },
    ],
  },
  services: {
    eyebrow: 'Food and drink Shopify website design',
    heading: 'Award-winning design, priced up front.',
    // Photo, link and price come from the services hub record; only the line is written for this page.
    items: [
      { name: 'Bespoke store design', body: 'Every template designed around the range. East at Home’s bespoke store won UK User Experience of the Year.' },
      { name: 'Migrations', body: 'A Shopify migration, redesigned on the way. Drink Finder’s won UK eCommerce Website of the Year.' },
      { name: 'Theme customisations', body: 'A premium theme reshaped around the products, for brands that need to move quickly.' },
      { name: 'Shopify CRO', body: 'Multi-buy offers, quantity savings and basket thresholds, tested on a live store.' },
    ],
    // The quotes and who builds, in the wording agreed for the site on 1 December 2026 (one fixed quote for the design and
    // one for the build, given together; long-standing build partners), in the third person and without naming the developers.
    note: 'The starting prices here are for the design. My build partner prices the build from the same brief, at the same time, and can join the first call. You see the full cost before anything starts, and we run the design and build as one project. Email runs on Klaviyo, and apps are kept to a minimum. Prices checked November 2026.',
  },
  faqs: {
    eyebrow: 'Food and drink Shopify FAQs',
    heading: 'What brands ask before they start.',
    // Rewritten 7 December 2026 from the insights run of 1 December: the questions buyers put to AI assistants
    // (food and drink, freelance or agency, cost, migration, a stalled conversion rate), answered with the proof.
    items: [
      {
        // The question as buyers put it to AI assistants (insights prompt 32; 0 of 15 on 7 December 2026, the before number).
        q: 'Who designs Shopify stores for UK food and drink brands?',
        a: ['I do. I’m Anthony Bliss, a freelance designer based in Cornwall, and I designed the Shopify stores for Drink Finder, UK eCommerce Website of the Year 2026, and East at Home, UK User Experience of the Year 2026. Both sell food and drink, and Website of the Year is judged against stores from every sector.'],
      },
      {
        q: 'How much does a food and drink Shopify website cost?',
        a: ['Design starts from £5,000 + VAT for a theme customisation or a Shopify migration, and £10,000 + VAT for a bespoke store. My build partner prices the build from the same brief, at the same time, so you know the full cost of design and build before anything starts.'],
      },
      {
        q: 'Should a food and drink brand hire a freelancer or an agency?',
        a: ['Hire for who designs the screens. I design every screen myself, my long-standing build partners build it, and I check every screen before launch. We price the design and build together and run them as one project. I was the only independent designer on the 2026 UK eCommerce Awards shortlist and came away with two wins. Agencies also bring me in to lead the design on their own projects.'],
      },
      {
        q: 'Can a store migrate to Shopify without losing its regulars?',
        a: ['Yes. Drink Finder migrated from a bespoke platform to Shopify in August 2025, after more than 65 years of trading. In Jon Wigmore’s words, the site got a modern upgrade “without alienating our core customers.”'],
      },
      {
        q: 'Our conversion rate has stalled. Will a redesign help?',
        a: ['It did for East at Home. The store already converted well, so the redesign protected that first, then grew the basket. Over the eight months after launch, October to June against the year before, the conversion rate rose 14% (GA4, UK sessions). A redesign isn’t always the answer: a UX review shows where the store loses people first.'],
      },
      {
        // Subscriptions come up in 39 of the 44 food and drink answers in the 7 December 2026 insights run. The proof is
        // Fuzzball, which is cat food, so the answer says so (his joke, 7 December 2026). Figure, window and source as its case study.
        q: 'Do you design Shopify subscriptions for food and drink brands?',
        a: ['Yes, although my best proof is (cat) food and drink. [Fuzzball](/work/fuzzball/) sells cat food on subscription, and after I redesigned its subscription journey the conversion rate rose 63% in the 12 months after launch, against the year before (GA4). Its cards say which products are subscription only, and the cart splits the trial from the repeating order, so nobody subscribes by accident. Coffee, wine and meal kits have the same problems to solve.'],
      },
      {
        q: 'Can Shopify handle a food and drink range of 5,000 products?',
        a: ['Yes. Drink Finder sells more than 5,000 wines and spirits on Shopify. Its mobile navigation was designed from scratch around the range, and search shows popular searches and bottles before anyone types.'],
      },
      {
        q: 'Can one Shopify store sell to retail and wholesale customers?',
        // Jon Wigmore’s words are from his testimonial (src/data/testimonials.ts).
        a: ['Yes. Drink Finder serves retail and trade buyers from one Shopify store. In Jon Wigmore’s words, it handles “the distinct functional requirements for wine vs. spirits”, “wholesale and retail channels” and “complex shipping metrics”.'],
      },
      {
        q: 'How long does a food and drink Shopify store take?',
        // Dates from the timelines article (/articles/how-long-does-a-shopify-redesign-take/), 7 December 2026.
        a: ['East at Home went live sixteen weeks after kick-off, with the designs handed over at seven. Drink Finder was a redesign and a Shopify migration at once, with more than 5,000 products, and went from UX review to launch in under five months. Both won national awards the following year. As a guide, a bespoke store takes six to eight weeks to design, with the build about the same again.'],
      },
    ],
  },
  cta: {
    eyebrow: 'Start a food and drink project',
    heading: 'What’s holding your store back?',
    intro: 'Tell me what you sell and where your store is now. A few lines is plenty to start.',
  },
  sticky: {
    heading: 'Need help with your food and drink store?',
    line: 'The UK’s 2026 Website of the Year and User Experience of the Year both sell food and drink. Yours could be next.',
  },
};
