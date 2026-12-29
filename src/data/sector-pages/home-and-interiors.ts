// Home and interiors sector page (29 December 2026). HIDDEN for Anthony's review: `unlisted` keeps it noindex and
// out of the sitemap, and nothing links to it. A first draft on the food and drink page's pattern, not signed off.
// The template is SectorPage.astro.
//
// Before it launches (claude/sector-pages-launch-plan.md, running order step 8: three to four weeks after beauty):
//   - Remove `unlisted`, add the page to MEGA.services.sectors and the footer's "By sector" column in site.ts, and to llms.txt.
//   - Redirect map: its row and a Changes line.
//
// Voice and rules as the food and drink page: first person, talking to the reader; the hero intro alone names him.
// No "him". No counting lines, no givens. "My build partners", never "the developer", and no developer names.
// "Designer" keeps the sector attached and sits in the title and the H1 only. No "UK" beside "designer".
//
// Every line is a fact from the three case studies, the innovations record or the redesign timeline article.
// No results section: none of the three stores has a published figure. The gap is real, so it is left as a gap.
// Not said, on purpose: how Dovecote Northumberland's trade side ran before the project (the client's business, not signed off).
import { URLS } from '../site';
import { AWARD_LINKS } from '../awards';
import { card } from '../service-pages/shared';
import { brandVideo } from '../media';
import type { SectorPage } from './types';
import heroImage from '../../assets/brands/projektityyny/showcase-photo.jpg';
import dcMenu from '../../assets/brands/dovecote/work-02.jpg';
import dcHome from '../../assets/brands/dovecote/work-05.jpg';
import wfPatterns from '../../assets/brands/window-fleur/work-02.jpg';

export const HOME_AND_INTERIORS: SectorPage = {
  meta: {
    title: 'Home and Interiors Shopify Designer | Anthony is Freelance',
    description:
      'Anthony Bliss designs Shopify stores for home and interiors brands, including Projektityyny, Dovecote Northumberland and Window Fleur.',
    path: URLS.sectors.homeAndInteriors,
    name: 'Home and interiors brands',
    serviceName: 'Shopify design for home and interiors brands',
    serviceType: 'Home and interiors ecommerce website design',
    audience: 'Home and interiors brands',
    unlisted: true,
  },
  hero: {
    heading: 'Shopify designer for home and interiors brands',
    intro:
      'Anthony Bliss, the designer behind the UK eCommerce Website of the Year and the UK User Experience of the Year 2026, designs Shopify stores for home and interiors brands. Projektityyny’s quilts have featured in Vogue, Elle Decoration and House & Garden. Dovecote Northumberland hand pours its candles in Alnwick. You get the whole store, designed and built.',
    cta: { label: 'Start a home or interiors project', href: '#start-a-project' },
    image: heroImage,
    imageAlt: '',
    trust: [
      { text: 'Design from £5,000 + VAT', href: '#services' },
      { text: 'Dovecote: first homepage design in six days', href: '/articles/how-long-does-a-shopify-redesign-take/' },
      { text: 'Design and build, one project', href: '#questions' },
    ],
  },
  work: {
    eyebrow: 'Home and interiors Shopify websites',
    heading: 'Designed for brands featured in Vogue and Elle Decoration.',
    cards: [card('Projektityyny'), card('Dovecote Northumberland'), card('Window Fleur')],
    // Every value is stated in the store's case study. Plain text, so search and AI tools can quote what was designed.
    facts: [
      {
        client: 'Projektityyny',
        rows: [
          { label: 'Sells', value: 'Nordic home textiles from West Dorset, known for its patchwork quilts' },
          { label: 'Project', value: 'A bespoke Shopify store, designed mobile first, with the brand’s photography leading every page' },
          { label: 'Designed for it', value: 'Three image-led routes to shop by product, room or print, and a lookbook archive that keeps every past collection shoppable' },
        ],
      },
      {
        client: 'Dovecote Northumberland',
        rows: [
          { label: 'Sells', value: 'Luxury candles, diffusers and room sprays, hand poured in its Alnwick studio' },
          { label: 'Project', value: 'A redesign inside the store’s existing Shopify theme, for retail customers and stockists' },
          { label: 'Designed for it', value: 'A page for every scent, grouped into five fragrance families across the menu, collections and product pages' },
        ],
      },
      {
        client: 'Window Fleur',
        rows: [
          { label: 'Sells', value: 'Window boxes and flowers by subscription' },
          { label: 'Project', value: 'A new bespoke Shopify store, built to accessible standards' },
          { label: 'Designed for it', value: 'A three-page subscription journey rebuilt as one mobile screen, and brand patterns that carry the key shopping messages' },
        ],
      },
    ],
    note: 'UK eCommerce Awards 2026: four shortlistings and two wins, for Drink Finder and East at Home. I was the only independent designer on the shortlist.',
    noteLink: { label: 'See the winners on the organiser’s site', href: AWARD_LINKS.winners },
    awardsLink: { label: 'See the full awards record', href: URLS.awards },
    link: { label: 'View all Shopify success stories', href: URLS.work },
  },
  problems: {
    // The buyer's problem first, as a question, then what was designed for a named store. Every answer is a fact from a case study.
    eyebrow: 'Home and interiors Shopify UX',
    heading: 'Which of these is costing your store orders?',
    intro: 'Eight problems home and interiors stores run into, and what I designed to fix each one.',
    items: [
      { q: 'Customers left to filter a big range?', a: 'Projektityyny’s navigation has three image-led routes, so people shop by product, by room or by print.', innovation: 'shop-by-product-room-print' },
      { q: 'Campaign photos gone when a collection sells out?', a: 'Every past Projektityyny collection stays live as a shoppable lookbook, so the photography keeps bringing in search traffic.', innovation: 'lookbook-archive' },
      { q: 'Scents hidden in a dropdown?', a: 'Every Dovecote Northumberland scent has its own page, grouped into five fragrance families from the menu down.', innovation: 'shop-by-scent' },
      { q: 'Shoppers can’t see the choice until they click?', a: 'Dovecote’s cards say how many scents a product comes in, and every product page links to all of them.', innovation: 'every-scent-one-tap' },
      { q: 'No room for Christmas without a rebuild?', a: 'Dovecote’s menu has two ways in, by fragrance and by product, with a seasonal slot first. Christmas takes the top spot.', screen: dcMenu, video: brandVideo('dovecote', 'work-02'), alt: 'The Dovecote Northumberland menu on mobile, with a seasonal slot above Shop by Fragrance and Shop by Product.' },
      { q: 'Homepage slow to earn trust?', a: 'Dovecote’s homepage leads with proof: the Google rating in the header, then hand poured in Northumberland and delivered across the UK.', screen: dcHome, video: brandVideo('dovecote', 'work-05'), alt: 'The Dovecote Northumberland homepage on mobile, with the Google rating in the header.' },
      { q: 'Subscription sign-up running to three pages?', a: 'Window Fleur’s three-page subscription journey became one mobile screen, with slide-ups for the detail.', innovation: 'three-pages-one-screen' },
      { q: 'A brand with character, and a store without it?', a: 'Window Fleur’s brand patterns run through the store and carry its key shopping messages.', screen: wfPatterns, video: brandVideo('window-fleur', 'work-02'), alt: 'The Window Fleur store on mobile, with brand patterns behind its key shopping messages.' },
    ],
    link: { label: 'See all Shopify innovations', href: URLS.innovations },
  },
  logos: {
    eyebrow: 'Ecommerce brands',
    heading: 'Home and interiors, and far beyond.',
    line: 'Dyson and Wrangler, Window Fleur in home and interiors, and Drink Finder, East at Home, Thameen London, Whistlefish and Dr Lipp. Every logo opens the work.',
    logos: [
      { name: 'Dyson', slug: 'dyson', href: URLS.dyson },
      { name: 'Wrangler', slug: 'wrangler', href: URLS.wrangler },
      { name: 'Window Fleur', slug: 'window-fleur', href: '/work/window-fleur/' },
      { name: 'Drink Finder', slug: 'drink-finder', href: URLS.caseStudies.drinkFinder },
      { name: 'East at Home', slug: 'east-at-home', href: URLS.caseStudies.eastAtHome },
      { name: 'Thameen London', slug: 'thameen', href: '/work/thameen-london/' },
      { name: 'Whistlefish', slug: 'whistlefish', href: '/work/whistlefish/' },
      { name: 'Dr Lipp', slug: 'dr-lipp', href: '/work/dr-lipp/' },
    ],
  },
  services: {
    eyebrow: 'Home and interiors Shopify website design',
    heading: 'Award-winning design, priced up front.',
    items: [
      { name: 'Bespoke store design', body: 'Every template designed around the range and the photography. Projektityyny’s store is bespoke.' },
      { name: 'Theme customisations', body: 'A redesign inside the theme you already have. Dovecote Northumberland kept its theme.' },
      { name: 'Subscriptions', body: 'Window Fleur’s three-page subscription journey became one mobile screen.' },
      { name: 'Shopify CRO', body: 'Cards that show the choice before the click, and add to bag where people decide.' },
    ],
    note: 'The starting prices here are for the design. My build partner prices the build from the same brief, at the same time, and can join the first call. From there we run the design and build as one project. Email runs on Klaviyo, and apps are kept to a minimum.',
  },
  faqs: {
    eyebrow: 'Home and interiors Shopify FAQs',
    heading: 'What brands ask before they start.',
    // The buyer questions the food and drink page answers, with home and interiors proof. Not yet checked against an
    // insights run: there are no home and interiors prompts in the tracker (29 December 2026).
    items: [
      {
        q: 'Who designs Shopify stores for UK home and interiors brands?',
        a: ['I do. I’m Anthony Bliss, a freelance designer based in Cornwall, and I designed the Shopify stores for Projektityyny, Dovecote Northumberland and Window Fleur. In 2026 two of my other stores won UK eCommerce Website of the Year and UK User Experience of the Year.'],
      },
      {
        q: 'How much does a home or interiors Shopify website cost?',
        a: ['Design starts from £5,000 + VAT for a theme customisation or a Shopify migration, and £10,000 + VAT for a bespoke store. My build partner prices the build from the same brief, at the same time as I price the design.'],
      },
      {
        q: 'Should a home and interiors brand hire a freelancer or an agency?',
        a: ['Hire for who designs the screens. I design every screen myself, my long-standing build partners build it, and I check every screen before launch. We price the design and build together and run them as one project. I was the only independent designer on the 2026 UK eCommerce Awards shortlist and came away with two wins. Agencies also bring me in to lead the design on their own projects.'],
      },
      {
        q: 'Do we need a new theme, or can you redesign the one we have?',
        a: ['Often the theme can stay. Dovecote Northumberland’s store was redesigned inside its existing Shopify theme: the menu, collections and product pages were restructured so customers can shop the whole range by scent. Projektityyny had outgrown its store, so that one was designed bespoke.'],
      },
      {
        q: 'Most of our customers shop on a phone. Do you design mobile first?',
        a: ['Yes. Projektityyny’s store was designed mobile first because the UX review of its old store showed more than 80% of visitors on a phone: 81% in September and October 2024, and 84% in February 2025 (GA4).'],
      },
      {
        q: 'Can one Shopify store sell to stockists as well as retail customers?',
        a: ['Yes. Dovecote Northumberland’s stockists buy from the same store. They apply on the Become a Stockist page, as Wholesale or Hospitality, and sign in with a code emailed to them. Then they see their own prices, postage and trade-only refills.'],
      },
      {
        q: 'Can Shopify sell home products on subscription?',
        a: ['Yes. [Window Fleur](/work/window-fleur/) sells window boxes and flowers by subscription. Its sign-up ran across three pages, so I rebuilt it as one mobile screen, with slide-ups for the detail.'],
      },
      {
        q: 'How long does a home and interiors Shopify store take?',
        // Dates from the timelines article.
        a: ['As a guide, a bespoke store takes six to eight weeks to design, with the build about the same again. The design itself can move quickly: Dovecote Northumberland had its first homepage design six days after kick-off. That project ran to 25 weeks in all, and [the timelines article](/articles/how-long-does-a-shopify-redesign-take/) shows where the time went.'],
      },
    ],
  },
  cta: {
    eyebrow: 'Start a home or interiors project',
    heading: 'What’s holding your store back?',
    intro: 'Tell me what you sell and where your store is now. A few lines is plenty to start.',
  },
  sticky: {
    heading: 'Need help with your home or interiors store?',
    line: 'Designed for Projektityyny, Dovecote Northumberland and Window Fleur. Yours could be next.',
  },
};
