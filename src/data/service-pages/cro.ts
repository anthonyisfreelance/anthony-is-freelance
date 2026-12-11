// Shopify CRO. Copy: page-copy/service-pages.md, Page 5.
import { URLS, whoBuilds } from '../site';
import type { ServicePage } from './types';
import { serviceHero } from '../service-heroes';
import { ALL_ARTICLES as ARTICLE_RECORDS } from '../articles';
import { card, hubPrice, ROUTING_EYEBROW, PRICE_NOTE, QUOTE, ALL_ARTICLES, ARTICLE } from './shared';

const salesDropArticle = ARTICLE_RECORDS.find((a) => a.href === '/articles/why-sales-drop-after-shopify-redesign/');

export const CRO: ServicePage = {
  meta: {
    title: 'Shopify CRO | Conversion Rate Optimisation | Anthony is Freelance',
    description:
      'Shopify CRO and conversion rate optimisation that starts with your data. At East at Home, conversion rose 14% over eight months. By Anthony Bliss.',
    path: URLS.cro,
    name: 'Shopify CRO',
    serviceType: 'Shopify conversion rate optimisation',
    minPrice: 3000,
  },
  hero: {
    eyebrow: 'Shopify conversion rate optimisation',
    heading: 'Award-winning Shopify CRO.',
    intro:
      'Shopify CRO, short for Shopify conversion rate optimisation, means finding the steps where customers leave your store, redesigning them, and measuring the result against the same period before. I start with your analytics and a UX review, then design the changes and measure them once they’re live. Shopify CRO starts from £3,000 + VAT, quoted after a UX review once we know what it finds. At East at Home, winner of UK User Experience of the Year 2026, conversion rose 14% and revenue 82% over the eight months after launch, against the same months the year before.',
    cta: { label: 'Start a Shopify CRO project', href: '#start-a-project' },
    ...serviceHero(URLS.cro),
    caption: 'East at Home. Quantity savings on the product page.',
  },
  trust: ['Quoted after a UX review', 'From three weeks', 'Works with the analytics you already have'],
  included: {
    heading: 'Shopify CRO: what I look at first',
    items: [
      'Trust. Would I trust this store if I landed on it cold?',
      'The shopping information. When will it arrive, what does delivery cost, and can I send it back?',
      'The navigation. It’s where most customers go first, and it shows how the whole journey holds up.',
      'The product cards. The most-seen part of any store, and the most often rushed.',
      'The cart. Every extra decision in a slide-out cart is a chance to lose the sale. More big brands are going back to a simple cart page.',
    ],
  },
  fit: {
    heading: 'Is Shopify CRO right for my store?',
    items: [
      'Your traffic is steady, but sales haven’t kept up.',
      'Your conversion rate has stalled, or dropped after a change.',
      'You’re happy with how the store looks, and want it to work harder.',
    ],
  },
  proof: {
    heading: 'Shopify CRO results from real stores',
    link: { label: 'View all Shopify CRO work', href: `${URLS.work}#shopify-cro` },
    cards: [card('East at Home'), card('Fuzzball'), card('Dr Lipp')],
  },
  routing: {
    eyebrow: ROUTING_EYEBROW,
    heading: "When Shopify CRO isn't the right call",
    intro: 'CRO works on a store with enough visitors and analytics where we can dive in and find out key areas that are failing. Then formulate a plan to put things right.',
    routes: [
      { situation: "You don't have much traffic yet.", body: 'CRO needs visitors to measure. With small numbers, changes are hard to read, and the budget is better spent getting people to the store. My article on good conversion rates shows where you stand.', links: [{ label: 'Article: What Is a Good Conversion Rate on Shopify?', href: ARTICLE.goodConversion.href }] },
      { situation: 'Your store is new.', body: "Give it a few months of sales, so there's a baseline to measure against. Until then, a UX review catches the obvious problems.", links: [{ label: 'Shopify UX design', href: URLS.ux }] },
      { situation: 'The theme is the problem.', body: "If every fix needs a workaround, you're patching a store that has run out of road.", links: [{ label: 'Bespoke store design', href: URLS.bespoke }, { label: 'Theme customisations', href: URLS.theme }] },
      { situation: 'You need an app set up.', body: 'Installing and configuring an analytics or CRO app is developer work, and quicker than a CRO project. I can introduce a developer. Once the data is coming in, CRO puts it to work.', links: [] },
    ],
  },
  process: {
    eyebrow: 'Shopify CRO process',
    heading: 'How a project runs',
    intro:
      'The best way to start a CRO project is with a UX review of your live store. I go through your GA4 data first to see who shops and where they drop off, then map the entire purchase journey on a Miro board, screen by screen. Throughout, I ask one question: would I buy this product?',
    steps: [
      { title: 'Understand', body: 'Your analytics and a UX review on a Miro board of real screenshots, showing where customers leave and why.' },
      { title: 'Design', body: 'We agree what to fix first, then I prototype the changes in Figma, from small fixes to bigger redesigns.' },
      { title: 'Launch', body: 'The developer builds the changes, and I check them before they go live.' },
      { title: 'Measure and improve', body: 'Results compared with the same period the year before, then the next round of fixes.' },
    ],
  },
  testimonial: {
    heading: 'Zen Maitri on Shopify CRO. Data first, then design.',
    quote:
      'We were very impressed by how data-driven Anthony was: the first thing he did was do an analysis of our website to identify click rates and where page views were dropping off. This analysis allowed us to figure out where exactly our priorities need to be. We were extremely pleased with the end result and we would not hesitate to recommend Anthony.',
    cite: 'Jaideep Shah, Director, Zen Maitri · 2025',
  },
  price: {
    eyebrow: 'Shopify CRO price',
    heading: 'How much does Shopify CRO cost?',
    notes: [PRICE_NOTE, 'The price is dependent on how many design changes and sections come out of the review, and how many tests we set up.', 'The first step is a UX review of your live store. On its own, a UX review starts from £800 + VAT.'],
    cta: QUOTE,
    caption: 'Shopify CRO at a glance',
    rows: [
      ['Starting price', hubPrice('Shopify CRO')],
      ['Design time', 'From three weeks for a review and tweaks, depending on how many changes there are'],
      ['Build time', 'Depends on how many changes the review finds'],
      ['What you get', 'A UX review on a Miro board, an agreed list of fixes, and the changes designed in Figma'],
      ['Who builds it', whoBuilds('build and launch each change')],
    ],
  },
  comparison: {
    eyebrow: 'Shopify CRO vs a redesign',
    heading: 'Do I need Shopify CRO or a redesign?',
    caption: 'Shopify CRO and a store redesign compared, checked November 2026',
    columns: [
      { label: 'Shopify CRO', href: URLS.cro, current: true },
      { label: 'A redesign, theme or bespoke', href: URLS.services },
    ],
    rows: [
      ['The question', 'Which steps lose sales, and how do we fix them?', 'Has the store outgrown its theme or its brand?'],
      ['Scope', 'The steps that lose sales, fixed in priority order', 'Every key template, the navigation and the design system'],
      ['Starting price', 'From £3,000 + VAT', 'From £5,000 + VAT for a theme customisation, £10,000 + VAT for bespoke'],
      ['Time', 'From three weeks for a review and tweaks', 'Six to ten weeks for a theme, six to eight weeks of design for bespoke'],
      ['Best when', 'The store works, but sales have stalled', 'The theme keeps fighting you, or the brand has moved on'],
    ],
  },
  faqs: {
    eyebrow: 'Shopify conversion rate optimisation FAQs',
    heading: 'Before you get in touch.',
    items: [
      { q: 'What is Shopify CRO?', a: ["Shopify CRO, or conversion rate optimisation, is improving your store so more visitors buy. It means finding where customers leave, redesigning those steps and measuring the result. A store is never finished, so it's ongoing work, not a one-off."] },
      { q: 'What is a good conversion rate on Shopify?', a: ['Above 2.7% puts a Shopify store in the top 20%, and the median is 1.4% (Littledata, October 2026). Your sector matters more than the average, so compare yourself with similar stores.'] },
      { q: 'Do I have enough traffic for Shopify CRO?', a: ["CRO needs visitors to measure. With small numbers, changes are hard to read, so a new or quiet store is better served by a UX review, which catches the obvious problems without months of data. Once there's a steady baseline of sales to measure against, CRO can show what each change did."] },
      { q: 'How long does CRO take to show results?', a: ["It depends on what's being measured. For a CRO change, I usually compare a week against a week, and make sure it's a fair test, with no sale or campaign flattering one side. For a case study, I show a longer stretch so the figure reflects the whole new store, and I always say which dates and which data it comes from."] },
      { q: 'Who makes the changes after a Shopify CRO review?', a: ['I design each change in Figma. My long-standing build partners build and launch it, or your own developer or agency can. Either way, I check every change before it goes live.'] },
      { q: 'Can you work with my existing developer?', a: ['Yes. I design the changes in Figma and brief your developer, then QA what they build before it goes live.'] },
      { q: 'Do I need CRO help if I already use an analytics app?', a: ["An analytics app shows you what happened and where. It can't design the change that fixes it, or judge whether that change suits your brand. I start from what your app already shows, so if it has found the drop-off, we go straight to the fix."] },
      { q: "Which conversion tactics won't you use?", a: ["No countdown timers, fake scarcity or upsells crammed into the cart drawer, unless we've agreed they're right for your brand. I'll bring ideas like these to the table and we decide together. I'll always flag anything that risks what's already working, even if it would lift the number this month."] },
      { q: "How do you measure Shopify CRO results?", a: ["With the cleanest data available, and I always say which: GA4 where it's reliable, and till or EPoS data where it isn't. I track conversion rate and average order value, and compare like with like, so a sale or a campaign doesn't flatter the result. Where traffic allows, we A/B test."] },
    ],
  },
  articles: {
    eyebrow: 'Shopify conversion rate articles',
    heading: 'Where to read more.',
    link: ALL_ARTICLES,
    items: [ARTICLE.goodConversion, ARTICLE.increaseConversion],
  },
  extras: [
    // Running order step 5a (signed off 9 December 2026): the buyer's question in the buyer's words.
    {
      kind: 'text',
      after: 'included',
      id: 'conversion-rate-stalled',
      eyebrow: 'Conversion rate stalled or stuck',
      heading: 'Why has my Shopify conversion rate stalled?',
      paragraphs: [
        "A Shopify conversion rate usually stalls for one of a few reasons. The traffic has changed, something on the store has changed, or the store no longer answers what shoppers need to know before they buy. Your GA4 data shows which, once it's split by device and by channel. I start there, then find the exact step where customers leave and redesign it.",
      ],
      list: [
        { title: 'The traffic changed, not the store.', body: 'More visitors from social or paid ads often means more people browsing, so the rate falls while sales hold. I compare conversion by channel before touching the design, so we only fix the store if the store is the problem.' },
        { title: 'Something changed and nobody measured it.', body: 'A new theme, an app, a price change or a new cart. I compare the weeks before and after each change to find the one that cost you sales.' },
        { title: 'The phone journey was an afterthought.', body: "I review the whole journey at the screen size your customers use most. That's often a phone, not the desktop the store was designed on." },
        { title: 'The basics have slipped.', body: "Shoppers can't find the right product, the product page leaves questions unanswered, or the cart asks too much. These are the five things I look at first, listed above." },
      ],
      outro: [
        'This is how I worked at East at Home. I paired their GA4 data with the whole purchase journey at the most commonly used screen size. It showed which details shoppers needed sooner to tell one sauce from another. The result was 82% more revenue and a 14% higher conversion rate, comparing the eight months since launch, October to June, with the same period the year before (GA4, UK sessions).',
      ],
      link: { label: 'Shopify design for food and drink brands', href: URLS.sectors.foodAndDrink },
      faq: true,
    },
    // Signed off 9 December 2026 with the H1: the top question in the 8 December content gaps scan.
    // While the article "Why Can Sales Drop After a Shopify Redesign?" is unlisted, this section answers in full. Once the
    // article is published it hands the question to it (Anthony, 11 December 2026: link them so they don't compete).
    salesDropArticle && !salesDropArticle.unlisted
      ? {
          kind: 'text',
          after: 'included',
          id: 'sales-drop-after-redesign',
          eyebrow: 'Sales down after a redesign',
          heading: 'Sales down after a new theme or redesign?',
          paragraphs: [
            'A new theme or a redesign changes dozens of things at once, so a drop in sales usually means something that was quietly working got lost in the change. I compare the weeks before and after in your GA4 data, by device, then go through the new journey screen by screen to find the step that changed.',
          ],
          link: { label: 'Why can sales drop after a Shopify redesign?', href: salesDropArticle.href },
        }
      : {
        kind: 'text',
        after: 'included',
        id: 'sales-drop-after-redesign',
        eyebrow: 'Sales down after a redesign',
        heading: 'Why did my sales drop after a new theme or redesign?',
        paragraphs: [
          'A new theme or a redesign changes dozens of things at once, so a drop in sales usually means something that was quietly working got lost in the change. It might be the delivery information, the reviews, a route into the range, or a cart that now asks one question too many.',
          'I check the tracking first, because a theme change can break it, and then the drop is in the reporting, not the sales. Then I compare the weeks before and after the change in your GA4 data, by device, and go through the new journey screen by screen to find what changed for the customer.',
        ],
        outro: [
          "It's why I review the live store before I redesign anything. At East at Home, each design decision protects a conversion rate that already worked, or gives shoppers a reason to add one more jar.",
        ],
        link: { label: 'East at Home case study', href: URLS.caseStudies.eastAtHome },
        faq: true,
      },
    { kind: 'todo', after: 'process', title: 'Selling more without pushing', note: 'Innovations section, off for now. Multi-buy buttons, quantity savings and the other selling features were judged design details, not innovations. Waiting on your yes to show them unlabelled.' },
  ],
  cta: { eyebrow: 'Start a Shopify CRO project', heading: 'Tell me where customers leave.' },
};
