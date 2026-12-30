// One shape for every service page, so all nine run in the same order
// (page-copy/service-pages.md, "The page model"). Any image can be left out:
// the page then shows a blank block until the real one is added.
import type { ImageMetadata } from 'astro';

export type Link = { label: string; href: string };

/** Where an extra section or a "to come" marker sits, after one of the standard sections. */
export type Slot = 'trust' | 'included' | 'proof' | 'routing' | 'process' | 'innovations' | 'testimonial' | 'price' | 'comparison' | 'faqs';

export type Extra =
  | {
      kind: 'text';
      after: Slot;
      id?: string;
      eyebrow?: string;
      heading: string;
      paragraphs?: string[];
      list?: { title?: string; body: string }[];
      /** Paragraphs after the list (a proof line, say), with an optional text link under them. */
      outro?: string[];
      /** A small photo to the left of the outro, with the outro text beside it (Anthony, 10 December 2026). Links to `href` when given. */
      outroImage?: { image: ImageMetadata; alt: string; href?: string };
      link?: Link;
      note?: string;
      faq?: boolean; // also goes in the FAQPage schema (heading = question, paragraphs and outro = answer)
      /** A small table inside the section, under the paragraphs (the platforms on the migration page). */
      table?: { caption: string; head: string[]; rows: string[][] };
      /** A bar per project in weeks, as the chart in the redesign timeline article. `both` = design and build together. */
      timeline?: { label: string; rows: { name: string; design?: number; after?: number; both?: number }[]; caption?: string };
    }
  /** The buyer's problems as questions, each answered with what was designed for a named store, with its recording
   *  (as the food and drink page). `innovation` = a slug on /innovations/ for its still and recording. */
  | { kind: 'problems'; after: Slot; id?: string; eyebrow: string; heading: string; intro?: string; items: { q: string; a: string; screen?: ImageMetadata; video?: string; alt?: string; innovation?: string }[]; link?: Link }
  /** Big blue numbers beside a photo that runs to the screen edge, as the sector pages. Each figure carries its window and source. */
  | { kind: 'results'; after: Slot; id?: string; eyebrow: string; heading: string; title: string; items: { number: string; label: string; caption: string }[]; image: ImageMetadata; imageAlt?: string; link?: Link; /** Photo on the left, numbers on the right. */ flip?: boolean }
  /** Landscape pictures or recordings, two across, each with a title and a line: for showing the work itself
   *  (a review board, a dashboard) where a phone tile would crop it (29 December 2026).
   *  ratio 'screen': a desktop store screen at its own shape (1800:1018), so nothing is cropped off its edges
   *  (the migration ad page, 30 December 2026). Left out: 3:2, as before. */
  | { kind: 'media'; after: Slot; id?: string; eyebrow: string; heading: string; intro?: string; items: { title: string; body: string; image: ImageMetadata; video?: string; alt: string }[]; link?: Link; ratio?: 'screen' }
  /** A client quote at any point on the page: the same section as `testimonial`, which has one fixed place
   *  (the migration ad page, 30 December 2026). logo: the file name in public/logos, without .svg. */
  | { kind: 'quote'; after: Slot; id?: string; heading: string; quote: string; cite: string; logo?: string; link?: Link }
  /** The services hub's cards (photo, name, price) for the services this one leads to, each with a line written
   *  for this page. name matches the hub (29 December 2026). */
  | { kind: 'services'; after: Slot; id?: string; eyebrow: string; heading: string; items: { name: string; body: string }[]; note?: string }
  | { kind: 'table'; after: Slot; id?: string; eyebrow?: string; heading: string; caption: string; head: string[]; rows: string[][] }
  | { kind: 'logos'; after: Slot; id?: string; eyebrow?: string; heading: string; logos: { name: string; src: string; href?: string }[] }
  | { kind: 'todo'; after: Slot; title: string; note: string };

export interface ServicePage {
  meta: { title: string; description: string; path: string; name: string; serviceType: string; minPrice?: number; /** The Service schema description, when the hero intro doesn't open with a plain statement. */ summary?: string; /** Built but held back: noindex, out of the sitemap. */ noindex?: boolean };
  hero: { eyebrow: string; heading: string; intro: string; cta: Link; image?: ImageMetadata; imageAlt?: string; imagePosition?: string; caption?: string };
  /** A fact as plain text, or as a TrustTiles item: a link to its proof, the Google rating with its G and stars,
   *  or an award with its badge (the migration ad page, 30 December 2026). */
  trust: (string | { text: string; href?: string; note?: string; lines?: readonly string[]; google?: boolean; stars?: boolean; reviews?: boolean; badge?: ImageMetadata })[];
  included: { heading: string; items: string[] };
  fit: { heading: string; items: string[] };
  proof?: {
    /** Show the cards straight after the hero and its extras, above the lists (29 December 2026). */
    first?: boolean;
    heading: string;
    link?: Link;
    /** A second link beside `link`, bottom right (the food and drink page from the UX page, step 5c, 11 December 2026). */
    sectorLink?: Link;
    cards: { client: string; meta: string; claim: string; proof: string; href: string; image?: ImageMetadata; badge?: ImageMetadata; badgeAlt?: string }[];
  };
  /** Optional since 29 December 2026: the UX review page has none (its services section does that job). */
  routing?: { eyebrow: string; heading: string; intro?: string; routes: { situation: string; body: string; links: Link[] }[]; note?: string };
  /** table: a table under the steps, inside the same section (who does what).
   *  link: one text link under the steps (the ad pages' "Get a quote", 30 December 2026). */
  process: { eyebrow: string; heading: string; intro?: string; steps: { title: string; body: string }[]; table?: { heading: string; caption: string; head: string[]; rows: string[][] }; link?: Link };
  innovations?: {
    eyebrow: string; heading: string; intro?: string;
    items: { client: string; title: string; body: string; screen?: ImageMetadata; video?: string; alt?: string }[];
  };
  testimonial?: { heading: string; quote: string; cite: string };
  /** faq: the price heading and notes also go in the FAQPage schema (the notes are the answer, so write them to read as one). */
  price: { eyebrow: string; heading: string; notes: string[]; cta: Link; caption: string; rows: [string, string][]; faq?: boolean };
  comparison?: {
    eyebrow: string; heading: string; caption: string;
    columns: { label: string; href: string; current?: boolean }[];
    rows: [string, string, string][];
    examples?: { client: string; href: string; screen?: ImageMetadata; alt: string }[];
    notes?: string[];
  };
  faqs?: { eyebrow: string; heading: string; items: { q: string; a: string[] }[]; link?: Link };
  articles?: { eyebrow: string; heading: string; link: Link; items: { category: string; title: string; href: string }[] };
  /** The start-a-project section at the foot of the page, with a heading for this service. */
  cta?: { eyebrow: string; heading: string };
  extras?: Extra[];
  /** A different running order (the UX review page, 29 December 2026).
   *  processBetweenLists: the two lists become their own sections, with "how it runs" between them.
   *  priceLast: the price table sits after the questions.
   *  noLists: the "what's included" and "who it's for" lists are left off (the migration ad page,
   *  30 December 2026). Not for use with processBetweenLists, which hangs the process on the lists. */
  flow?: { processBetweenLists?: boolean; priceLast?: boolean; noLists?: boolean };
  /** The sticky bar at the foot of the screen, as on the sector pages: a question, one line, and the button's own label. */
  sticky?: { heading: string; line: string; button?: string };
}
