// Site-wide facts. One source for the header, footer and schema.

export const SITE = 'https://anthonyis.uk';

export const ENTITY = {
  person: {
    id: `${SITE}/#anthony-bliss`,
    name: 'Anthony Bliss',
    jobTitle: 'Freelance Shopify designer',
    // As on the About page and LinkedIn (29 October 2026): taught at Somerset, a University of Plymouth partner college.
    alumniOf: ['Somerset College of Arts and Technology', 'University of Plymouth'],
    description:
      'Anthony Bliss is a freelance Shopify designer in Falmouth, Cornwall, with over 20 years in brand and ecommerce design, including just over three years on Dyson product launches. He designs bespoke Shopify and Shopify Plus stores for DTC brands, with UX and conversion rate optimisation built in.',
    // Skills carried over from the WordPress schema (knowsAbout and hasOccupation skills), brought up to
    // date with the eight services. Well-known topics link to Wikipedia so search engines can't mistake them.
    knowsAbout: [
      { name: 'Shopify', sameAs: 'https://en.wikipedia.org/wiki/Shopify' },
      { name: 'Shopify Plus' },
      { name: 'Shopify website design' },
      { name: 'Ecommerce design' },
      { name: 'User experience design', sameAs: 'https://en.wikipedia.org/wiki/User_experience_design' },
      { name: 'User interface design', sameAs: 'https://en.wikipedia.org/wiki/User_interface_design' },
      { name: 'Conversion rate optimisation', sameAs: 'https://en.wikipedia.org/wiki/Conversion_rate_optimization' },
      { name: 'Shopify migration' },
      { name: 'Shopify subscriptions' },
      { name: 'Shopify theme customisation' },
      { name: 'Brand identity design' },
      { name: 'Design systems' },
      { name: 'Figma', sameAs: 'https://en.wikipedia.org/wiki/Figma_(software)' },
      { name: 'AI search visibility' },
    ],
    skills: ['Shopify design', 'UX design', 'UI design', 'Conversion rate optimisation', 'Ecommerce strategy', 'Brand design', 'Design systems', 'Figma prototyping'],
  },
  // Wins only, with the organiser's category names (awards page). Shortlists stay on the awards page.
  awards: ['UK eCommerce Website of the Year 2026 (UK eCommerce Awards), for Drink Finder', 'UK User Experience of the Year 2026 (UK eCommerce Awards), for East at Home'],
  business: {
    id: `${SITE}/#business`,
    name: 'Anthony is Freelance',
    legalName: 'Anthonyis Limited',
    companyNumber: '10575474',
    // Shown on the privacy page only, not the footer (Anthony, 2 November 2026). From the Companies House
    // officers page; it's the accountant's address. [CONFIRM] it matches the registered office.
    registeredOffice: 'Unit 3 Building B, Green Court, Truro Business Park, Threemilestone, Truro, Cornwall, TR4 9LF',
    telephone: '+441326702184',
    telephoneDisplay: '01326702184',
    email: 'hello@anthonyis.uk',
    // The award-led description approved for the WordPress schema and Knowledge Graph (12 October 2026).
    description: 'Freelance Shopify designer in Falmouth, Cornwall, UK, and designer of Drink Finder, UK eCommerce Website of the Year 2026. Bespoke Shopify store design, UX/UI and conversion rate optimisation for DTC brands, with 20+ years of design experience.',
    alternateName: 'Anthonyis Limited',
    // Anthonyis Limited was incorporated in 2017 (Companies House), as in the WordPress schema.
    foundingDate: '2017',
    // The starting price for a project, matching the homepage and the Clutch profile's minimum
    // project size. Was "From £800 + VAT" (the UX review), which assistants repeated as his
    // starting price (Anthony, 1 December 2026). The UX review price stays on the UX page.
    priceRange: 'From £5,000 + VAT',
    locality: 'Falmouth',
    region: 'Cornwall',
    country: 'GB',
    // Matches the contact page: Monday to Friday, 9am to 4pm, UK time.
    hours: { days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '16:00' },
  },
  website: {
    id: `${SITE}/#website`,
    name: 'Anthony is Freelance',
  },
  // Profiles that describe this same business, for Google and AI search to join up (24 October 2026).
  // Keep only profiles that are active and match the site's name, address and phone.
  sameAs: [
    'https://www.linkedin.com/in/anthony-is-freelance/',
    'https://g.page/anthonyis-freelance',
    'https://clutch.co/profile/anthony-freelance',
    'https://www.designrush.com/agency/profile/anthony-is-freelance',
    'https://find-and-update.company-information.service.gov.uk/company/10575474',
  ],
  companiesHouse: 'https://find-and-update.company-information.service.gov.uk/company/10575474',
  googleReviews: 'https://g.page/anthonyis-freelance',
};

// The enquiry form's spam check (Cloudflare Turnstile). This is the public half of the key pair and
// belongs in the page; the secret half is the worker's TURNSTILE_SECRET and never goes in the repo.
export const TURNSTILE_SITEKEY = '0x4AAAAAAGCKK8ZDXY-ZBn6Y';

// Existing live URLs, so links keep working through the move.
// Who builds the stores. One wording so every page says the same thing (28 November 2026).
// No counts or dates, so nothing needs keeping up to date.
// No developer names on sales pages (1 December 2026). The "Built by" credit on each case study names who built it.
export const BUILD_PARTNERS = 'my long-standing build partners';
// Brought into line with the signed-off build wording (step 7, 7 December 2026) on 10 December 2026: he is there from first call to launch.
export const BUILD_CLOSE = 'You deal with me from the first call to launch, and I check every screen before it goes live, so for you it is one project. Your own developer or agency can build it instead.';
/** The "Who builds it" row: the partners, this page's job, then the shared close. */
export const whoBuilds = (job: string) => `My long-standing build partners ${job}. ${BUILD_CLOSE}`;

export const URLS = {
  home: '/',
  services: '/shopify-website-design/',
  branding: '/freelance-brand-designer/',
  ux: '/freelance-ux-ui-designer/',
  bespoke: '/shopify-website-design/bespoke-shopify-store-builds/',
  plus: '/shopify-website-design/shopify-plus-design/', // new page, URL from the service pages doc [CONFIRM]
  migrations: '/shopify-website-design/shopify-migration/',
  theme: '/shopify-website-design/shopify-theme-customisation/',
  cro: '/shopify-website-design/shopify-conversion-rate-optimisation/',
  subscriptions: '/shopify-website-design/shopify-subscriptions/',
  aiSearch: '/shopify-website-design/shopify-ai-search-design/',
  // Hidden for review (29 December 2026): the UX review as its own page. Noindex and linked from nowhere.
  uxReview: '/shopify-website-design/shopify-ux-review/',
  // Hidden (30 December 2026): the migration page for Google Ads clicks. Noindex and linked from nowhere.
  migrationsAd: '/shopify-website-design/shopify-migration-service/',
  // Hidden (30 December 2026): the bespoke and redesign pages for Google Ads clicks, as the migration one.
  bespokeAd: '/shopify-website-design/bespoke-shopify-design-service/',
  redesignAd: '/shopify-website-design/shopify-store-redesign-service/',
  work: '/work/',
  innovations: '/innovations/',
  awards: '/awards/', // new page, the full award record
  awardsStory: '/articles/shortlisted-uk-ecommerce-awards-2026/',
  testimonials: '/testimonials/',
  articles: '/articles/',
  about: '/about/',
  contact: '/contact/',
  contactThanks: '/contact/thanks/', // noindex, where the form lands without JavaScript
  privacy: '/privacy-policy/', // new page (29 October 2026)
  dyson: '/work/dyson/', // earlier work, new page (1 November 2026)
  wrangler: '/work/wrangler/', // earlier work, new page (1 November 2026)
  // Sector pages (food and drink launched 7 December 2026). Links in use sector anchors, never "Shopify designer".
  sectors: {
    foodAndDrink: '/shopify-website-design/food-and-drink-shopify-designer/',
    // Hidden for review (29 December 2026): noindex and linked from nowhere until it launches.
    beautyAndFragrance: '/shopify-website-design/beauty-and-fragrance-shopify-designer/',
    homeAndInteriors: '/shopify-website-design/home-and-interiors-shopify-designer/',
  },
  caseStudies: {
    drinkFinder: '/work/drink-finder/',
    eastAtHome: '/work/east-at-home/',
    wideFitShoes: '/work/wide-fit-shoes/',
  },
};

// The Google rating, worded once for every tile on the site: the G, stars and 5.0 on one line, "on Google"
// beneath, no review count (hero 13 November 2026, everywhere 14 November 2026).
// The tile links to the testimonials page, which opens in the side panel (see PrivacyDialog).
export const GOOGLE_RATING = { google: true, stars: true, text: '5.0', note: 'on Google', href: URLS.testimonials, reviews: true } as const;

export const ANNOUNCEMENT = {
  text: 'Winner, UK eCommerce Website of the Year, UK eCommerce Awards 2026',
  href: URLS.caseStudies.drinkFinder,
};

export const NAV = [
  { label: 'Shopify Services', href: URLS.services },
  { label: 'Shopify Success Stories', href: URLS.work },
  { label: 'Articles', href: URLS.articles },
];

export const FOOTER_COLUMNS = [
  {
    title: 'Services',
    links: [
      { label: 'Branding', href: URLS.branding },
      { label: 'UX design', href: URLS.ux },
      { label: 'Bespoke store design', href: URLS.bespoke },
      { label: 'Shopify CRO', href: URLS.cro },
      { label: 'Migrations', href: URLS.migrations },
      { label: 'Subscriptions', href: URLS.subscriptions },
      { label: 'Theme customisations', href: URLS.theme },
      { label: 'AI search visibility', href: URLS.aiSearch },
    ],
  },
  // Sector pages: their own column, straight after Services (7 December 2026). narrow: only as wide as its links.
  { title: 'By sector', narrow: true, links: [{ label: 'Food and drink', href: URLS.sectors.foodAndDrink }] },
  {
    title: 'Work',
    links: [
      { label: 'Shopify success stories', href: URLS.work },
      { label: 'Shopify innovations', href: URLS.innovations },
      { label: 'Awards', href: URLS.awards },
      { label: 'Client testimonials', href: URLS.testimonials },
    ],
  },
  {
    title: 'Articles',
    links: [
      { label: 'All Shopify Articles', href: URLS.articles },
      {
        label: 'How to Increase Conversion Rates on Your Shopify Store',
        href: '/articles/how-to-increase-conversion-rates-on-your-shopify-store/',
      },
      {
        label: 'Product Comparisons for Shopify Stores: How Better UX Boosts Conversions',
        href: '/articles/product-comparisons-for-shopify-stores-how-better-ux-boosts-conversions/',
      },
      {
        label: '25 Biggest Brands Using Shopify in 2026',
        href: '/articles/25-biggest-brands-using-shopify-in-2025/',
      },
    ],
  },
];

// [CONFIRM] which profiles are active. The design shows Facebook twice.
// Footer profile links (24 October 2026). Named text links, not icons, so each one tells people and
// crawlers what it is. Only profiles that back up who I am: the person, reviews, and the directories
// AI answers cite for Shopify designers. Social channels come back only once they're active.
export const SOCIAL = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/anthony-is-freelance/' },
  { label: 'Google reviews', href: 'https://g.page/anthonyis-freelance' },
  { label: 'Clutch', href: 'https://clutch.co/profile/anthony-freelance' },
  { label: 'DesignRush', href: 'https://www.designrush.com/agency/profile/anthony-is-freelance' },
];

// Mega menu. Same data drives the desktop panels and the compact/mobile menu.
export const MEGA = {
  services: {
    label: 'Shopify Services',
    viewAll: { label: 'View all services', href: URLS.services },
    columns: [
      [
        // Shopify Plus off for now (comment, 21 October 2026). Four and four.
        { label: 'Branding', href: URLS.branding },
        { label: 'UX design', href: URLS.ux },
        { label: 'Bespoke store design', href: URLS.bespoke },
        { label: 'Theme customisations', href: URLS.theme },
      ],
      [
        { label: 'Shopify CRO', href: URLS.cro },
        { label: 'Migrations', href: URLS.migrations },
        { label: 'Subscriptions', href: URLS.subscriptions },
        { label: 'AI search visibility', href: URLS.aiSearch },
      ],
    ],
    // Sector pages. Desktop: their own column after the two service columns. Phone: after the services list.
    sectors: { label: 'By sector', links: [{ label: 'Food and drink', href: URLS.sectors.foodAndDrink }] },
  },
  work: {
    label: 'Shopify Success Stories',
    viewAll: { label: 'View all success stories', href: URLS.work },
    links: [
      { label: 'Shopify innovations', href: URLS.innovations },
      { label: 'Awards', href: URLS.awards },
      { label: 'Client testimonials', href: URLS.testimonials },
    ],
  },
  articles: {
    label: 'Articles',
    viewAll: { label: 'View all articles', href: URLS.articles },
    latestLabel: 'Latest articles',
    mostReadLabel: 'Most read',
  },
} as const;

// Microsoft Clarity project id (Clarity > Settings > Overview, or the code in the project's address).
// Loads only on anthonyis.uk, and only after Accept on the cookie banner (src/components/Clarity.astro).
// Empty means Clarity stays off.
export const CLARITY_PROJECT = 'xlyvky40fd';
