// Pieces shared by the Overview and the detail tabs, so a number, a heading and the homepage look the
// same wherever they appear.
import { esc, fmtDate } from '../docs/shared.js';
import { bigArrow, words } from './tone.js';
import { info } from './info.js';

export const ARROW = `<svg class="ov-ar" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 13L13 5M6 5h7v7"/></svg>`;
export const link = (href, text) => `<a class="ov-link" href="${esc(href)}">${esc(text)}${ARROW}</a>`;
export const heading = (eyebrowText, text, level = 2, body = '') => `<h${level} class="ov-h${level}"><span class="ov-eyebrow">${esc(eyebrowText)}<span class="sr">. </span></span>${esc(text)}</h${level}>${body ? `<p class="ov-body">${esc(body)}</p>` : ''}`;

// One headline number: the figure, its label (with "About this number" when there is one), then a
// hairline and the change and context in small type.
export function stat({ value, label, chg, caption, href, linkText, about = '' }) {
  return `<div class="ov-stat">
    <dd class="ov-num${value === '–' ? ' none' : ''}">${value}${bigArrow(chg)}</dd>
    <dt>${esc(label)}${info(about)}</dt>
    <dd class="ov-cap"><span>${chg ? `${words(chg, `${chg.text}.`)} ` : ''}${esc(caption)}${href ? ` <a href="${esc(href)}">${esc(linkText)}</a>` : ''}</span></dd>
  </div>`;
}

// The homepage as on the site's innovation tiles: a bare screen standing at the bottom of a
// square, in a blurred copy of itself. With the whole page saved, the screen scrolls slowly down
// and back up, like the case study recordings; it holds still for reduced motion.
export function phoneTile(name, phone) {
  const alt = `${name}'s homepage on a phone${phone.taken_at ? `, ${fmtDate(phone.taken_at)}` : ''}`;
  return `<figure class="ov-phone">
    <div class="ov-phone-blur" aria-hidden="true"><img src="${esc(phone.src)}" alt=""></div>
    <div class="ov-screen${phone.tall ? ' tall' : ''}"><img src="${esc(phone.tall || phone.src)}" alt="${esc(alt)}"></div>
  </figure>`;
}
