// Beauty and fragrance sector page (29 December 2026). HIDDEN for Anthony's review: `unlisted` keeps it noindex and
// out of the sitemap, and nothing links to it. A first draft on the food and drink page's pattern, not signed off.
// The template is SectorPage.astro.
//
// Before it launches (claude/sector-pages-launch-plan.md, running order step 8):
//   - Noted. Aromas and Dr David Jack are still unlisted case studies with placeholder figures and quotes. They go
//     live first, with the clients' and eComplete's approval, or they come off this page.
//   - Remove `unlisted`, add the page to MEGA.services.sectors and the footer's "By sector" column in site.ts, and to llms.txt.
//   - Redirect map: its row and a Changes line.
//
// Voice and rules as the food and drink page: first person, talking to the reader; the hero intro alone names him.
// No "him". No counting lines, no givens. "My build partners", never "the developer". Cartmasters is not named on
// sector pages; eComplete is, because it built two of these stores (his point, 27 November 2026).
// "Designer" keeps the sector attached and sits in the title and the H1 only. No "UK" beside "designer".
//
// Every line is a fact from the four case studies, the Thameen London testimonial or the redesign timeline article.
// Figures twice at most: 38% on the Dr Lipp card and in the results; 28% and 15% in the results and one FAQ.
// The theme Thameen London uses is not named here: its name is on Anthony's list of words he does not use.
import { URLS } from '../site';
import { AWARD_LINKS } from '../awards';
import { card, hiddenCard } from '../service-pages/shared';
import { brandVideo } from '../media';
import type { SectorPage } from './types';
import heroImage from '../../assets/brands/thameen/showcase-photo.jpg';
import resultsImage from '../../assets/brands/dr-lipp/showcase-photo.jpg';
import naSearch from '../../assets/brands/noted-aromas/work-08.jpg';
import naQuiz from '../../assets/brands/noted-aromas/work-07.jpg';
import naCard from '../../assets/brands/noted-aromas/work-04.jpg';
import thOverlays from '../../assets/brands/thameen/work-04.jpg';
import ddjMenu from '../../assets/brands/dr-david-jack/innovations/two-businesses-one-menu.jpg';
import ddjConcern from '../../assets/brands/dr-david-jack/work-04.jpg';
import ddjSamples from '../../assets/brands/dr-david-jack/work-06.jpg';
import dlSections from '../../assets/brands/dr-lipp/work-03.jpg';

export const BEAUTY_AND_FRAGRANCE: SectorPage = {
  meta: {
    title: 'Beauty and Fragrance Shopify Designer | Anthony is Freelance',
    description:
      'Anthony Bliss designs Shopify stores for beauty and fragrance brands, including Thameen London, Dr Lipp, Noted. Aromas and Dr David Jack.',
    path: URLS.sectors.beautyAndFragrance,
    name: 'Beauty and fragrance brands',
    serviceName: 'Shopify design for beauty and fragrance brands',
    serviceType: 'Beauty and fragrance ecommerce website design',
    audience: 'Beauty and fragrance brands',
    unlisted: true,
  },
  hero: {
    heading: 'Shopify designer for beauty and fragrance brands',
    intro:
      'Anthony Bliss, the designer behind the UK eCommerce Website of the Year and the UK User Experience of the Year 2026, designs Shopify stores for beauty and fragrance brands. Thameen London is stocked in Harrods. Noted. Aromas has more than a million customers. You get the whole store, designed and built.',
    cta: { label: 'Start a beauty or fragrance project', href: '#start-a-project' },
    image: heroImage,
    imageAlt: '',
    // Cost, time and who builds it, each linked to its proof, as on the food and drink page.
    trust: [
      { text: 'Design from £5,000 + VAT', href: '#services' },
      { text: 'Thameen London: live in seven weeks', href: '/articles/how-long-does-a-shopify-redesign-take/' },
      { text: 'Design and build, one project', href: '#questions' },
    ],
  },
  work: {
    eyebrow: 'Beauty and fragrance Shopify websites',
    heading: 'Stocked in Harrods. Bought by more than a million customers.',
    // hiddenCard: these two case studies are still unlisted. Swap to card() once they are live.
    cards: [card('Thameen London'), card('Dr Lipp'), hiddenCard('Noted. Aromas'), hiddenCard('Dr David Jack')],
    // Every value is stated in the store's case study. Plain text, so search and AI tools can quote what was designed.
    facts: [
      {
        client: 'Thameen London',
        rows: [
          { label: 'Sells', value: 'Luxury fragrance, with Extraits de Parfum from £200, stocked in Harrods and boutiques worldwide' },
          { label: 'Project', value: 'Off a headless set-up and onto a premium Shopify theme, chosen with the team and customised until it looked bespoke' },
          { label: 'Designed for it', value: 'An editorial collection with add to bag on every card, and a cart, search and overlays styled like the rest of the store' },
          { label: 'Timeline', value: 'Live seven weeks after kick-off, design and build together' },
        ],
      },
      {
        client: 'Dr Lipp',
        rows: [
          { label: 'Sells', value: 'Cult beauty, best known for its multi-use balm' },
          { label: 'Project', value: 'A re-theme on Shopify, with a refined design system and a full library of Shopify 2.0 sections' },
          { label: 'Designed for it', value: 'A menu with the products inside each section, and product pages that set out usage, ingredients and how to use' },
          { label: 'Timeline', value: 'Live in May 2024. The team builds new pages from the theme editor' },
        ],
      },
      {
        client: 'Noted. Aromas',
        rows: [
          { label: 'Sells', value: 'Designer-inspired perfumes and aftershaves, made in the UK, to more than a million customers' },
          { label: 'Project', value: 'A bespoke Shopify store, designed with eComplete, who built it' },
          { label: 'Designed for it', value: 'A menu, search and filters built around who a scent is for, the occasion and the scent family, cards with every size and its saving, and a fragrance quiz' },
          { label: 'Timeline', value: 'Mobile and desktop designs signed off in under seven weeks' },
        ],
      },
      {
        client: 'Dr David Jack',
        rows: [
          { label: 'Sells', value: 'Doctor-led skincare, with six aesthetic clinics in London, Edinburgh and the Cotswolds' },
          { label: 'Project', value: 'A bespoke Shopify store for the shop and the clinics, designed with eComplete, who built it' },
          { label: 'Designed for it', value: 'A header split between Skincare and Clinics, a colour for each skin concern, a free samples picker and treatment pages with every way to book' },
          { label: 'Timeline', value: 'Build-ready designs eight weeks after kick-off' },
        ],
      },
    ],
    note: 'UK eCommerce Awards 2026: four shortlistings and two wins, for Drink Finder and East at Home. I was the only independent designer on the shortlist.',
    noteLink: { label: 'See the winners on the organiser’s site', href: AWARD_LINKS.winners },
    awardsLink: { label: 'See the full awards record', href: URLS.awards },
    link: { label: 'View all Shopify success stories', href: URLS.work },
  },
  results: {
    eyebrow: 'Beauty Shopify redesign results',
    heading: 'What a redesign did for Dr Lipp.',
    image: resultsImage,
    imageAlt: '',
    // Window and source as the Dr Lipp case study states them.
    groups: [
      {
        title: 'Dr Lipp: a re-theme on Shopify',
        items: [
          { number: '38%', label: 'Higher conversion rate', caption: '5 May 2024 to 3 February 2025 vs the previous period. Shopify data.' },
          { number: '28%', label: 'More orders', caption: 'Same window and source.' },
          { number: '15%', label: 'More sales', caption: 'Same window and source.' },
        ],
      },
    ],
  },
  problems: {
    // The buyer's problem first, as a question, then what was designed for a named store. Every answer is a fact from a case study.
    eyebrow: 'Beauty and fragrance Shopify UX',
    heading: 'Which of these is costing your store orders?',
    intro: 'Eight problems beauty and fragrance stores run into, and what I designed to fix each one.',
    items: [
      { q: 'Shoppers can’t find their scent?', a: 'Noted. Aromas’ menu and search sort the range by who a scent is for, the occasion and the scent family. The routes are there before a letter is typed.', screen: naSearch, video: brandVideo('noted-aromas', 'work-08'), alt: 'Search on the Noted. Aromas mobile store, with gender, occasion and scent family groups above the bestsellers.' },
      { q: 'Shoppers who don’t know where to start?', a: 'Noted. Aromas’ quiz asks one question per screen, then shows three matches that add straight to the basket.', screen: naQuiz, video: brandVideo('noted-aromas', 'work-07'), alt: 'The Noted. Aromas fragrance quiz on mobile, ending on three matched fragrances.' },
      { q: 'Customers opening every product to check sizes?', a: 'Every Noted. Aromas card shows each size with its price and saving, and adds to the basket in one more tap.', screen: naCard, video: brandVideo('noted-aromas', 'work-04'), alt: 'A Noted. Aromas product card on mobile, with 5ml, 50ml and 100ml sizes, each with its price and saving.' },
      { q: 'A premium theme that still looks like a theme?', a: 'Thameen London’s cart, search and overlays are styled like the rest of the store, so nothing drops back to the theme default.', screen: thOverlays, video: brandVideo('thameen', 'work-04'), alt: 'The Thameen London store on mobile, with its cart and overlays styled to match the brand.' },
      { q: 'Shop and clinic fighting for one menu?', a: 'Dr David Jack’s header splits into Skincare and Clinics. Each side opens its own menu, and the other is always one tap away.', screen: ddjMenu, video: brandVideo('dr-david-jack', 'two-businesses-one-menu'), alt: 'The Dr David Jack mobile menu switching between its Skincare and Clinics sides.' },
      { q: 'Hard to match a product to a skin concern?', a: 'On Dr David Jack each of the four concerns has a colour, and it follows the shopper from the menu to the product page.', screen: ddjConcern, video: brandVideo('dr-david-jack', 'work-04'), alt: 'Dr David Jack’s Shop by Concern on mobile, with a coloured line beside each skin concern.' },
      { q: 'Free samples slowing down checkout?', a: 'Dr David Jack’s picker opens as a product goes in the bag. Choose two samples from six, and checkout stays live the whole time.', screen: ddjSamples, video: brandVideo('dr-david-jack', 'work-06'), alt: 'Choosing two free samples from six on the Dr David Jack mobile store.' },
      { q: 'Need a developer for every campaign page?', a: 'Dr Lipp’s team builds new pages and campaigns from a library of sections in the theme editor, without the design drifting.', screen: dlSections, video: brandVideo('dr-lipp', 'work-03'), alt: 'The library of Dr Lipp Shopify 2.0 sections on mobile.' },
    ],
    link: { label: 'See all Shopify innovations', href: URLS.innovations },
  },
  logos: {
    eyebrow: 'Ecommerce brands',
    heading: 'Beauty and fragrance, and far beyond.',
    line: 'Dyson and Wrangler, Thameen London and Dr Lipp in beauty and fragrance, and Drink Finder, East at Home, Whistlefish and Wide Fit Shoes. Every logo opens the work.',
    logos: [
      { name: 'Dyson', slug: 'dyson', href: URLS.dyson },
      { name: 'Wrangler', slug: 'wrangler', href: URLS.wrangler },
      { name: 'Thameen London', slug: 'thameen', href: '/work/thameen-london/' },
      { name: 'Dr Lipp', slug: 'dr-lipp', href: '/work/dr-lipp/' },
      { name: 'Drink Finder', slug: 'drink-finder', href: URLS.caseStudies.drinkFinder },
      { name: 'East at Home', slug: 'east-at-home', href: URLS.caseStudies.eastAtHome },
      { name: 'Whistlefish', slug: 'whistlefish', href: '/work/whistlefish/' },
      { name: 'Wide Fit Shoes', slug: 'wide-fit-shoes', href: '/work/wide-fit-shoes/' },
    ],
  },
  services: {
    eyebrow: 'Beauty and fragrance Shopify website design',
    heading: 'Award-winning design, priced up front.',
    items: [
      { name: 'Bespoke store design', body: 'Every template designed around how your customers choose. Noted. Aromas and Dr David Jack are bespoke stores.' },
      { name: 'Migrations', body: 'A Shopify migration, redesigned on the way. Thameen London moved off a headless set-up and went live in seven weeks.' },
      { name: 'Theme customisations', body: 'A premium theme customised until it looks bespoke, as Thameen London’s and Dr Lipp’s were.' },
      { name: 'Shopify CRO', body: 'Quick add, size savings, samples and basket thresholds, designed around the first order.' },
    ],
    note: 'The starting prices here are for the design. My build partner prices the build from the same brief, at the same time, and can join the first call. From there we run the design and build as one project. Email runs on Klaviyo, and apps are kept to a minimum.',
  },
  faqs: {
    eyebrow: 'Beauty and fragrance Shopify FAQs',
    heading: 'What brands ask before they start.',
    // The buyer questions the food and drink page answers, with beauty and fragrance proof. Not yet checked against an
    // insights run: there are no beauty prompts in the tracker (29 December 2026).
    items: [
      {
        q: 'Who designs Shopify stores for UK beauty and fragrance brands?',
        a: ['I do. I’m Anthony Bliss, a freelance designer based in Cornwall, and I designed the Shopify stores for Thameen London, Dr Lipp, Noted. Aromas and Dr David Jack. In 2026 two of my other stores won UK eCommerce Website of the Year and UK User Experience of the Year.'],
      },
      {
        q: 'How much does a beauty or fragrance Shopify website cost?',
        a: ['Design starts from £5,000 + VAT for a theme customisation or a Shopify migration, and £10,000 + VAT for a bespoke store. My build partner prices the build from the same brief, at the same time as I price the design.'],
      },
      {
        q: 'Should a beauty brand hire a freelancer or an agency?',
        a: ['Hire for who designs the screens. I design every screen myself, my long-standing build partners build it, and I check every screen before launch. We price the design and build together and run them as one project. Agencies also bring me in to lead the design: Noted. Aromas and Dr David Jack were designed with eComplete, who built both.'],
      },
      {
        q: 'Can a luxury brand use a Shopify theme without looking off the shelf?',
        // Nour Abdel-Motaal’s words are from the testimonial (src/data/testimonials.ts).
        a: ['Yes. Thameen London sells Extraits de Parfum from £200 on a premium Shopify theme. I chose the theme with the team, then customised it until it looked bespoke, down to the cart, search and overlays. In the words of Nour Abdel-Motaal, General Manager, the journey is “truly reflective of Thameen’s luxury positioning.”'],
      },
      {
        q: 'Can a beauty brand migrate off headless Shopify?',
        a: ['Yes. Thameen London moved off a headless set-up the team found hard to manage and update, onto a premium Shopify theme. It went live seven weeks after kick-off, and the team now runs its own content.'],
      },
      {
        q: 'Will a redesign lift a beauty store’s conversion rate?',
        a: ['It did for Dr Lipp. After the re-theme, orders rose 28% and sales 15%, from launch in May 2024 to February 2025 against the previous period (Shopify data). A redesign isn’t always the answer: a UX review shows where the store loses people first.'],
      },
      {
        q: 'How do you help shoppers choose a fragrance online?',
        a: ['Noted. Aromas is the example. eComplete’s CRO review pointed at product discovery as the gap, so discovery led the design. The menu, search and filters sort the range by who a scent is for, the occasion and the scent family, and a quiz takes a shopper who knows nothing to three matches.'],
      },
      {
        q: 'Can one Shopify store sell skincare and take clinic bookings?',
        a: ['Yes. Dr David Jack runs its skincare shop and six clinics from one Shopify store. Skincare and Clinics each get half of the header, every treatment page opens with the price and Book now, and one overlay shows all four ways to book.'],
      },
      {
        q: 'How long does a beauty Shopify store take?',
        // Dates from the timelines article and the two bespoke case studies.
        a: ['Thameen London went live seven weeks after kick-off, design and build together, on a premium theme. Noted. Aromas’ bespoke designs were signed off in under seven weeks, and Dr David Jack’s were build-ready in eight. As a guide, a bespoke store takes six to eight weeks to design, with the build about the same again.'],
      },
    ],
  },
  cta: {
    eyebrow: 'Start a beauty or fragrance project',
    heading: 'What’s holding your store back?',
    intro: 'Tell me what you sell and where your store is now. A few lines is plenty to start.',
  },
  sticky: {
    heading: 'Need help with your beauty or fragrance store?',
    line: 'Designed for Thameen London, Dr Lipp, Noted. Aromas and Dr David Jack. Yours could be next.',
  },
};
