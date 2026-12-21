// Migrations. Copy: page-copy/service-pages.md, Page 3.
import { URLS, whoBuilds } from '../site';
import type { ServicePage } from './types';
import { serviceHero } from '../service-heroes';
import { card, caseStudyHref, hubPrice, ROUTING_EYEBROW, PRICE_NOTE, QUOTE } from './shared';
import { brandVideo } from '../media';
import resultsPhoto from '../../assets/brands/drink-finder/split-photo.jpg';
import dfMenu from '../../assets/brands/drink-finder/work-menu-mobile.jpg';
import dfSearch from '../../assets/brands/drink-finder/work-search-mobile.jpg';
import dfSavings from '../../assets/brands/drink-finder/work-savings-mobile.jpg';
import ewaCards from '../../assets/brands/east-west-apparel/work-02.jpg';
import ewaHome from '../../assets/brands/east-west-apparel/work-01.jpg';
import thameenHome from '../../assets/brands/thameen/work-01.jpg';

// Page review, 10 December 2026 (Anthony: "build this out and deploy it"). What changed and why:
// - H1 names the award this kind of project won, instead of "Award-winning" on every service page.
// - "The developer" became "my build partners" throughout: the assistants read "the developer" as design only.
// - Each fact is said once or twice, not five times (redirects, the old store trading, the 34%). The 34% and 32%
//   sit in the results block and on the Drink Finder card, as on the food and drink page.
// - Platforms named with proof: WooCommerce (East West Apparel), a bespoke platform (Drink Finder), headless (Thameen London).
// - A real timeline, and the innovations as a problems block with recordings (the food and drink page's pattern).
// - Later the same day: problems block moved up under the proof, the platforms table into the WooCommerce section,
//   who does what into the process (fewer, lighter sections in the middle of the page).

export const MIGRATIONS: ServicePage = {
  meta: {
    title: 'Shopify Migration Services UK | Anthony is Freelance',
    description:
      'Shopify migration services from Magento, WooCommerce, BigCommerce or Wix that fix what held you back. Drink Finder: 34% more website sales in six months.',
    path: URLS.migrations,
    name: 'Migrations',
    serviceType: 'Shopify migration design',
    summary: 'Shopify migration design: a new Shopify store designed around your customers, with your products, customers and orders moved across from WooCommerce, Magento, BigCommerce, Wix or a bespoke platform.',
  },
  hero: {
    eyebrow: 'Shopify migration',
    // Keyword eyebrow first in the H1, then a claim the big line carries by itself (9 December 2026). Drink Finder was a migration and won it.
    // 21 December 2026, Anthony: 'The Shopify migration that won Website of the Year.' read like a case study header. The line now talks to the owner.
    heading: 'Move to Shopify with the designer behind Website of the Year.',
    intro:
      // Talks to the owner (Anthony, 10 December 2026: the old intro read like a summary of the page). The definition lives in the FAQs.
      'Your old platform is holding the store back, and moving feels like a risk. I design your new Shopify store around how your customers shop, so the move fixes what held you back. My long-standing build partners bring your products, customers and orders across from WooCommerce, Magento, Wix or a bespoke build, and redirect every old link. Your old store keeps trading until launch day. That’s how Drink Finder moved to Shopify, and it won UK eCommerce Website of the Year 2026.',
    cta: { label: 'Start a migration project', href: '#start-a-project' },
    ...serviceHero(URLS.migrations),
    caption: 'Drink Finder. The desktop journey after the move to Shopify.',
  },
  trust: ['UK eCommerce Website of the Year 2026', 'Your old store trades until launch', 'Priced as a theme or bespoke project'],
  included: {
    heading: 'What a Shopify migration includes',
    items: [
      'A UX review of your current store, so the move keeps what already works.',
      'A new navigation and collection structure, built around how your customers shop.',
      'The new store designed, as a theme customisation or a bespoke design.',
      'A build brief covering your data, apps and integrations, so nothing is missed in the move.',
      'QA of the new store before the switch, and checks after it.',
    ],
  },
  fit: {
    heading: 'Is a Shopify migration right for my store?',
    items: [
      'Your platform is holding back the checkout, the speed or the day-to-day running of the store.',
      'Your team spends more time fighting the platform than running the shop.',
      'You want the move to improve the store, not just relocate it.',
    ],
  },
  proof: {
    heading: "Shopify migrations I've designed",
    link: { label: 'View all migration work', href: `${URLS.work}#migrations` },
    cards: [card('Drink Finder'), card('East West Apparel'), card('Thameen London')],
  },
  routing: {
    eyebrow: ROUTING_EYEBROW,
    heading: "When a Shopify migration isn't the right call",
    intro: 'Not every move to Shopify needs a designer, and not every problem needs a move.',
    routes: [
      { situation: 'You want a like-for-like copy.', body: "If nothing about the store needs to change, you need a developer, not a designer. I'm happy to point you to one.", links: [] },
      { situation: "You're already on Shopify, on an old theme.", body: "That isn't a migration. Moving to a current premium theme is quicker and cheaper.", links: [{ label: 'Theme customisations', href: URLS.theme }] },
      // TO DO (30 October 2026): hidden until the Shopify Plus page is live. Uncomment to bring it back.
      // { situation: "You're moving because of volume.", body: "If you're outgrowing Shopify's standard plans, check whether you need Plus before designing for it.", links: [{ label: 'Shopify Plus design', href: URLS.plus }] },
      { situation: 'Your old store already converts well.', body: 'Keep what works. A UX review first shows which journeys the new store must protect.', links: [{ label: 'Shopify UX design', href: URLS.ux }] },
      { situation: "The platform isn't the problem. The numbers are.", body: "If the store runs fine and just doesn't sell enough, moving it won't fix that. Find the steps that lose sales and fix those first.", links: [{ label: 'Shopify CRO', href: URLS.cro }] },
    ],
  },
  process: {
    eyebrow: 'Shopify migration process',
    heading: 'How the move runs',
    intro:
      'Every migration project starts with a UX review of your live store. I go through your GA4 data first to see who shops and where they drop off, then map the entire purchase journey on a Miro board, screen by screen. Throughout, I ask one question: would I buy this product?',
    steps: [
      { title: 'Understand', body: 'A call, a fixed quote, and a UX review of the old store: what sells and what the platform stops.' },
      { title: 'Design', body: 'New navigation and collections first, then the store designed with weekly calls.' },
      { title: 'Launch', body: 'My build partners build the store and move your products, customers and orders. Redirects are tested before the switch.' },
      { title: 'Measure and improve', body: 'Conversion compared with the old store at one, three and seven days, then ongoing if you want it.' },
    ],
    // Folded into the process (10 December 2026), so the middle of the page is one section, not two.
    table: {
      heading: 'Who does what in a Shopify migration',
      caption: 'Who does what in a Shopify migration',
      head: ['Task', 'Who'],
      rows: [
        ['Who you deal with, from the first call to launch', 'Me'],
        ['UX review and new store design', 'Me'],
        ['Navigation, collections and URL structure', 'Me, with my build partners'],
        ['Products, customers and order history moved across', 'My build partners'],
        ['301 redirects from every old URL', 'My build partners, from a map we agree'],
        ['Apps, integrations and stock systems', 'My build partners'],
        ['SEO checks before and after launch', 'An SEO specialist I can introduce, where the site relies on organic traffic'],
        ['QA before launch', 'Me and my build partners'],
      ],
    },
  },
  testimonial: {
    heading: 'East West Apparel on their move to Shopify.',
    quote:
      'Ant was great to work with, personable, very professional, accommodating, punctual, creative and intune. I am very pleased with the outcome of our website and the increase in sales because of it. I highly recommend working with him and intend to do so when the time is right again.',
    cite: 'Jamie Lee, Owner, East West Apparel',
  },
  price: {
    eyebrow: 'Shopify migration price',
    heading: 'What does a Shopify migration cost?',
    // Also in the FAQ schema (insights, 7 December 2026: the assistants guess freelance prices at £1,500 to £5,000).
    notes: [
      'A Shopify migration is priced as the design the new store needs: a theme customisation from £5,000 + VAT, or a bespoke design from £10,000 + VAT.',
      'My build partner prices the build and the move from the same brief, at the same time as I price the design.',
      PRICE_NOTE,
    ],
    faq: true,
    cta: QUOTE,
    caption: 'Migrations at a glance',
    rows: [
      ['Starting price', hubPrice('Migrations')],
      ['Design time', 'As a theme customisation, six to ten weeks, build included, or as a bespoke design, six to eight weeks of design and about the same again for the build'],
      ['Build time', 'As a bespoke design, about the same again. Big catalogues and long order histories add build time'],
      ['What you get', 'The new store, designed as a theme customisation or a bespoke design, with a new navigation and collection structure'],
      ['Who builds it', whoBuilds('move your products, customers and orders, and set up the redirects')],
    ],
  },
  // FAQs reviewed against the 7 December 2026 insights run (10 December 2026): the questions buyers put to the assistants,
  // and answers that fix the design only framing ("hands off to a developer", "quoted separately"). Questions answered
  // by a section higher up the page are in the schema from there, not repeated here.
  faqs: {
    eyebrow: 'Shopify migration FAQs',
    heading: 'Before you get in touch.',
    items: [
      // Insights: "Who can handle a migration to Shopify in the UK?", 0 of 15 on 7 December 2026.
      { q: 'Who can handle a Shopify migration in the UK?', a: ['I can. I’m Anthony Bliss, an independent designer, and I designed Drink Finder’s migration from a bespoke platform to Shopify, which won UK eCommerce Website of the Year 2026. I design the new store, my long-standing build partners move your data and set up the redirects, and you deal with me from the first call to launch.'] },
      // The step 7 build wording (signed off 7 December 2026), for a migration.
      { q: 'Do you build the store, or only design it?', a: ['I design every screen, my long-standing build partners build it and move your products, customers and orders across, and I check every screen before launch. We price the design and build together and run them as one project.'] },
      // Insights: price steering towards "a smaller specialist rather than a large, expensive agency", and the £10k to £20k question (6 of 15).
      { q: 'Should I hire a freelancer or an agency for a Shopify migration?', a: ['Hire for who designs the new store and who moves the data. With me, the designer behind UK eCommerce Website of the Year 2026 designs every screen, and long-standing build partners move the data and set up the redirects. I was the only independent designer on the 2026 UK eCommerce Awards shortlist. If you want one company to run the store for you every month after launch, an agency retainer may suit you better.'] },
      { q: 'Should I redesign when I migrate, or move first?', a: ['Redesign on the way. Moving like-for-like and redesigning later means two launches, two rounds of risk to your rankings, and paying twice for the same templates.'] },
      { q: 'Can you migrate my store from Magento, BigCommerce or Wix to Shopify?', a: ["Yes. The design work is the same whichever platform you leave: review what sells, design the new store, and map every old URL to its new home. What changes is how the data moves, and my build partners handle that. The migrations I've designed so far came from WooCommerce, a bespoke platform and a headless set-up."] },
      { q: 'What is a Shopify migration?', a: ['A Shopify migration moves your store, products, customers and order history from another ecommerce platform onto Shopify. The data comes across; the design is rebuilt, because Shopify runs on its own themes. That makes it the best moment to redesign.'] },
    ],
  },
  extras: [
    // The owner's questions in the owner's words (running order step 5b, live 10 December 2026; trimmed the same day so each fact is said once).
    {
      kind: 'text',
      after: 'included',
      id: 'move-without-losing-sales',
      eyebrow: 'Shopify migration planning', // was 'Moving to Shopify without losing sales', which repeated the heading (21 December 2026)
      heading: 'How do I move my store to Shopify without losing sales?',
      paragraphs: [
        "Sales lost in a migration are usually lost in three places: old links that stop working, regulars who can't find what they used to buy, and a store that goes quiet while the move happens. I plan for all three before any design starts.",
      ],
      list: [
        { title: 'Keep what already sells.', body: 'I review your current store and its GA4 data first, so the new store protects the journeys that already sell instead of guessing at them.' },
        { title: 'Every old link goes somewhere.', body: 'Every old URL gets a 301 redirect to its new home, from a map we agree before the build starts.' },
        { title: 'Your store keeps trading.', body: 'The old store stays open while the new one is designed and built. The switch happens on launch day, when your domain is pointed at Shopify.' },
        { title: 'Measure it straight away.', body: 'I compare conversion with the old store at one, three and seven days after launch, so anything that slipped is found in days, not months.' },
      ],
      outro: [
        'This is how Drink Finder migrated from a bespoke platform to Shopify, with more than 5,000 products, for a merchant that has traded for more than 65 years. In Jon Wigmore’s words, the site got a modern upgrade “without alienating our core customers.”',
      ],
      link: { label: 'Shopify design for food and drink brands', href: URLS.sectors.foodAndDrink },
      faq: true,
    },
    // The one place the figures are shown in full, with their window and source (as the case study).
    {
      kind: 'results',
      after: 'included',
      id: 'results',
      eyebrow: 'Shopify migration results',
      heading: 'The numbers after the migration.',
      title: 'Drink Finder: a migration from a bespoke platform to Shopify',
      items: [
        { number: '34%', label: 'More website sales', caption: 'The six months since launch, September to February, against the same period the year before. EPoS till data, marketplaces excluded.' },
        { number: '32%', label: 'More customers', caption: 'Same window and source.' },
      ],
      image: resultsPhoto,
      imageAlt: '',
      flip: true, // photo on the left, to mix it up (Anthony, 10 December 2026)
      link: { label: 'Drink Finder case study', href: URLS.caseStudies.drinkFinder },
    },
    // Moved out of the FAQ list into its own section (service pages test, step 10, 21 December 2026). Laid out as the
    // first section, a short answer then titled points, so it reads as one of the page's main questions. No figure and
    // no recovery time: the page has no rankings proof. Every point is a fact already on the page (process, who does what).
    {
      kind: 'text',
      after: 'included',
      id: 'google-rankings',
      eyebrow: 'Shopify migration SEO',
      heading: 'Will I lose my Google rankings when I move to Shopify?',
      paragraphs: [
        "A Shopify migration won't cost you your Google rankings if the redirects are done properly. Your URLs will change when you move, so every old URL needs a 301 redirect to its new home.",
      ],
      list: [
        { title: 'The new structure is planned around the map.', body: 'I plan the new navigation and collections first, with the redirect map in mind.' },
        { title: 'My build partners set the redirects up.', body: 'Every old URL gets its 301, and the redirects are tested before the switch.' },
        { title: 'An SEO specialist checks it where it matters.', body: 'If your store relies on organic traffic, I can introduce an SEO specialist to check it before and after launch.' },
      ],
      outro: ['Expect some movement for a few weeks after launch.'],
      faq: true,
    },
    {
      kind: 'text',
      after: 'included',
      id: 'rebuild-or-move',
      // Was 'Rebuild or move across'. The service's own phrase, in no visible copy before (service pages test, step 10, 21 December 2026).
      eyebrow: 'Shopify migration design',
      heading: 'Do I have to rebuild my store to move to Shopify?',
      paragraphs: [
        "Your products, customers and order history move across. Your design doesn't. Shopify runs on themes, so the templates from your old platform can't come with you, and the storefront is rebuilt either way.",
        'So the real question is how far to take the new design. A premium theme customised to your brand is the quicker route. A bespoke design, built around your range and your customers, suits a store that has outgrown templates.',
      ],
      outro: [
        'Drink Finder went bespoke, because more than 5,000 products needed a navigation designed from scratch. Thameen London went the other way: off a headless set-up and onto a premium theme, customised until it looked bespoke.',
      ],
      // His ask, 10 December 2026: a Drink Finder thumbnail on the left of this line, the text beside it.
      outroImage: { image: card('Drink Finder').image!, alt: 'Drink Finder case study', href: URLS.caseStudies.drinkFinder },
      faq: true,
    },
    // The innovations as the owner's problems, each with its recording (the food and drink page's block), straight after
    // the proof cards so the most visual part sits higher (10 December 2026). Every answer is a fact from a case study.
    {
      kind: 'problems',
      after: 'proof',
      id: 'problems',
      eyebrow: 'Shopify migration UX', // was 'Shopify migration problems, solved' (21 December 2026)
      heading: 'What is your old platform costing you?',
      intro: 'A migration is the moment to fix what customers disliked about the old store. Eight problems the old platforms had, and what I designed to fix each one.',
      items: [
        { q: 'Too many products to browse on a phone?', a: 'Drink Finder’s mobile menu was designed from scratch for more than 5,000 products. A Spanish Rioja is a few taps from the home screen.', screen: dfMenu, video: brandVideo('drink-finder', 'work-menu-mobile'), alt: 'The Drink Finder mobile menu, listing wine, whisky, rum, gin and more.' },
        { q: 'Search letting customers down?', a: 'Drink Finder’s search suggests popular searches and bottles before you type.', screen: dfSearch, video: brandVideo('drink-finder', 'work-search-mobile'), alt: 'Drink Finder search on mobile, suggesting popular searches and bottles.' },
        { q: 'Shoppers opening every product to compare?', a: 'On Drink Finder, one switch adds country, region, vintage and style to every card, so customers compare without leaving the page.', innovation: 'comparison-toggle' },
        { q: 'Pop-ups blocking the way to checkout?', a: 'The UX review of Drink Finder’s old store found sticky sign-up buttons over the buttons that mattered. The offers moved into one button in the header.', innovation: 'offers-button' },
        { q: 'Multi-buy savings going unnoticed?', a: 'Drink Finder shows one, six and twelve bottle offers as buttons above the price, and the basket shows the next saving.', screen: dfSavings, video: brandVideo('drink-finder', 'work-savings-mobile'), alt: 'A Drink Finder wine page on mobile, with one, six and twelve bottle buttons above the price.' },
        { q: 'Customers clicking in to find their size gone?', a: 'That was the biggest frustration on East West Apparel’s old WooCommerce store. Every card now shows the sizes in stock.', screen: ewaCards, video: brandVideo('east-west-apparel', 'work-02'), alt: 'An East West Apparel product card showing available sizes.' },
        { q: 'A dated design your customers still love?', a: 'East West Apparel kept its raw, independent character, with ecommerce best practice underneath every layout.', screen: ewaHome, video: brandVideo('east-west-apparel', 'work-01'), alt: 'East West Apparel’s homepage on mobile, with torn edges and textured backgrounds.' },
        { q: 'A store your team can’t update?', a: 'Thameen London’s headless store was hard to manage. On Shopify 2.0 and a premium theme, the team runs its own content.', screen: thameenHome, video: brandVideo('thameen', 'work-01'), alt: 'The Thameen London homepage on mobile, built on the Sleek theme.' },
      ],
      link: { label: 'See all Shopify innovations', href: URLS.innovations },
    },
    // The platform the assistants are asked about by name (insights, 7 December 2026: 0 of 14 on the WooCommerce question).
    {
      kind: 'text',
      after: 'proof',
      id: 'woocommerce-to-shopify',
      eyebrow: 'WooCommerce to Shopify migration',
      heading: 'Can you move my WooCommerce store to Shopify?',
      paragraphs: [
        "Yes. Your products, customers and orders move from WooCommerce to Shopify, and my build partners handle the data and the redirects. Your plugins don't come with you. Each one is replaced by a Shopify feature or an app, and I keep apps to a minimum.",
      ],
      table: {
        caption: "Platforms I've designed migrations from",
        head: ['From', 'Client', 'What changed'],
        rows: [
          ['WooCommerce', 'East West Apparel', 'Product cards that show sizes up front, and a design system with its own character'],
          ['Bespoke platform, with Sparkstone stock', 'Drink Finder', "A calmer store for more than 5,000 products, and Shopify's checkout"],
          ['Headless', 'Thameen London', 'Shopify 2.0 on a premium theme that the team now runs themselves'],
        ],
      },
      outro: [
        'East West Apparel moved from WooCommerce to Shopify in 2025. The old store was a dated custom design, and customers clicked into products only to find their size gone. The new one keeps the shop’s raw, independent character on a modular Shopify design system, with the sizes in stock on every product card.',
      ],
      link: { label: 'East West Apparel case study', href: caseStudyHref('East West Apparel') },
      faq: true,
    },
    // Real dates, from the redesign timeline article (2 December 2026).
    {
      kind: 'text',
      after: 'process',
      id: 'timeline',
      eyebrow: 'Shopify migration timeline',
      heading: 'How long does a Shopify migration take?',
      paragraphs: [
        'A Shopify migration takes as long as the store it becomes. As a theme customisation, allow six to ten weeks from start to a live store, build included. As a bespoke design, allow six to eight weeks of design and about the same again for the build. Big catalogues and long order histories add build time.',
      ],
      timeline: {
        label: 'Weeks from kick-off to live. Thameen London, design and build together, 7 weeks. Drink Finder, 8 weeks of design then 13 more, 21 weeks.',
        rows: [
          { name: 'Thameen London', both: 7 },
          { name: 'Drink Finder', design: 8, after: 13 },
        ],
        caption: 'Weeks from kick-off to live. Source: my own project emails, invoices and launch dates, 2025 to 2026.',
      },
      outro: [
        'Thameen London came off a headless set-up onto a premium theme in seven weeks, design and build together. Drink Finder was two jobs at once: a redesign, and a migration from a bespoke platform with around 5,000 products. The UX review started in the week of 24 March 2025, the designs went for sign-off on 16 May, and the store launched on 19 August.',
      ],
      link: { label: 'Article: How Long Does a Shopify Redesign Take?', href: '/articles/how-long-does-a-shopify-redesign-take/' },
      faq: true,
    },
    { kind: 'todo', after: 'faqs', title: 'Articles', note: 'Off until a second migration article is published. Shopify Pricing 2026 can be linked inline from the price section meanwhile.' },
  ],
  cta: { eyebrow: 'Start your Shopify migration', heading: "Tell me where you're moving from." },
};
