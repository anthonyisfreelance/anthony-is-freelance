// One shape for every sector page (food and drink first, then beauty and fragrance, home and
// interiors), so all three run in the same order. Template: src/components/SectorPage.astro.
//
// Order (27 November 2026): hero, the case studies with a facts list for each store, the results in big numbers, a full-width photo,
// UX examples, client quotes, client logos, an image grid of what sells, a full-width photo, services
// with prices, FAQs, more, the form.
// Headings carry the message; body copy under a heading only where it adds a fact.
import type { ImageMetadata } from 'astro';

export type Link = { label: string; href: string };
type Card = { client: string; meta: string; claim: string; proof: string; href?: string; image?: ImageMetadata; badge?: ImageMetadata; badgeAlt?: string };
type Tile = { text: string; note?: string; google?: boolean; stars?: boolean; href?: string; reviews?: boolean };
/** A full-width client photo, the size of the strip under the services hub hero. */
export type Strip = { image: ImageMetadata; alt: string; position?: string };

export interface SectorPage {
  meta: {
    title: string;
    description: string;
    path: string;
    /** Breadcrumb label, e.g. "Food and drink brands". */
    name: string;
    serviceName: string;
    serviceType: string;
    audience: string;
    /** Live at its address for review links only: noindex, out of the sitemap, menus and footer. */
    unlisted?: boolean;
  };
  /** The H1 has no eyebrow on sector pages: the sector claim is the whole heading. */
  /** video: the base of a looping hero clip (public/video/<folder>/<name>-{desktop,mobile}{,-av1}.mp4); image is its first frame. */
  hero: { heading: string; intro: string; cta: Link; image?: ImageMetadata; video?: string; imageAlt?: string; imagePosition?: string; trust: Tile[] };
  /** facts: one short list per store under the cards (what it sells, who buys, the project, what was designed), in plain text so it can be quoted.
   *  note: a short line under them; noteLink: the organiser's winners page, so the awards can be checked;
   *  awardsLink: the site's own /awards/ page, beside it. */
  work: { eyebrow: string; heading: string; cards: Card[]; facts?: { client: string; rows: { label: string; value: string }[] }[]; note?: string; noteLink?: Link; awardsLink?: Link; link?: Link };
  /** Big blue numbers beside a photo, as the homepage results section. Each figure carries its window and source. */
  /** groups: one per store, titled with the store and the kind of project (a migration, a redesign), so each figure sits under what produced it. */
  results?: { eyebrow: string; heading: string; image: ImageMetadata; imageAlt?: string; groups: { title: string; items: { number: string; label: string; caption: string }[] }[] };
  strips?: { afterResults?: Strip; afterQuotes?: Strip };
  /** intro: short lines under the heading naming what the stores were designed for. */
  innovations?: { eyebrow: string; heading: string; intro?: string[]; items: { client: string; title: string; body: string }[]; link?: Link };
  quotes?: { eyebrow: string; heading: string; items: { quote: string; cite: string; logo?: string; href?: string }[] };
  /** The buyer's problems as questions, each answered with what was designed for a named store (7 December 2026).
   *  A tile shows either its own screen and recording, or an innovation's (by slug). No links on the tiles. */
  problems?: { eyebrow: string; heading: string; intro?: string; items: { q: string; a: string; screen?: ImageMetadata; video?: string; alt?: string; innovation?: string }[]; link?: Link };
  /** An image grid, as the services hub's service cards: a phone screen from a live store on each tile. */
  sells?: { eyebrow: string; heading: string; items: { client: string; title: string; body: string; screen: ImageMetadata; video?: string; alt: string; href?: string }[] };
  /** The homepage logo block with its own heading. Sector clients first, then the wider list. */
  logos?: { eyebrow: string; heading: string; line: string; logos: { name: string; slug: string; href: string; mobileThird?: boolean }[] };
  /** The services hub's cards (photo, name, price), with a line written for this sector. name matches the hub. */
  services?: { eyebrow: string; heading: string; items: { name: string; body: string }[]; note?: string };
  faqs: { eyebrow: string; heading: string; items: { q: string; a: string[] }[] };
  cta: { eyebrow: string; heading: string; intro?: string };
  /** The sticky bar at the foot of the screen: a question for this sector and one benefit line. */
  sticky?: { heading: string; line: string; button?: string };
  more?: { eyebrow: string; heading: string; links: Link[] };
}
