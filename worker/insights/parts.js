// Pieces shared by the Overview and the detail tabs, so a number, a heading and the homepage look the
// same wherever they appear.
import { esc, fmtDate } from '../docs/shared.js';
import { badge } from './tone.js';
import { info } from './info.js';

export const ARROW = `<svg class="ov-ar" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 13L13 5M6 5h7v7"/></svg>`;
export const link = (href, text) => `<a class="ov-link" href="${esc(href)}">${esc(text)}${ARROW}</a>`;
export const heading = (eyebrowText, text, level = 2, body = '') => `<h${level} class="ov-h${level}"><span class="ov-eyebrow">${esc(eyebrowText)}<span class="sr">. </span></span>${esc(text)}</h${level}>${body ? `<p class="ov-body">${esc(body)}</p>` : ''}`;

// One headline number: the change badge, the figure, its label (with "About this number" when there
// is one), then a hairline and the context in small type.
// "90 of 90" keeps the numbers big and sets the "of" small, on one line.
export function stat({ value, label, chg, caption, href, linkText, about = '', note = '' }) {
  const shown = typeof value === 'string' ? value.replace(/^([^\s<]+) of ([^\s<]+)$/, '<span class="of-pair">$1<small> of </small>$2</span>') : value;
  return `<div class="ov-stat">
    <dd class="ov-chg">${badge(chg)}</dd>
    <dd class="ov-num${value === '–' ? ' none' : ''}">${shown}</dd>
    <dt>${esc(label)}${info(about)}</dt>
    <dd class="ov-cap"><span>${esc(caption)}</span>${href ? `<a class="ov-cap-link" href="${esc(href)}">${esc(linkText)}${ARROW}</a>` : ''}</dd>
    ${note ? `<dd class="ov-cap-note">${esc(note)}</dd>` : ''}
  </div>`;
}

// The homepage as on the site's innovation tiles: a bare screen standing at the bottom of a
// square, in a blurred copy of itself. With the whole page saved, the screen scrolls slowly down
// and back up, like the case study recordings; it holds still for reduced motion.
export function phoneTile(name, phone) {
  // No picture of the leader's homepage yet (their site turned the browser away, or the next run
  // hasn't finished): the same tile, with their name and address on a plain screen.
  if (phone.placeholder) {
    return `<figure class="ov-phone ov-phone-none">
    <div class="ov-screen"><div class="ov-none"><strong>${esc(name)}</strong>${phone.domain ? `<span>${esc(phone.domain)}</span>` : ''}</div></div>
  </figure>`;
  }
  const alt = phone.alt || `${name}'s homepage on a phone${phone.taken_at ? `, ${fmtDate(phone.taken_at)}` : ''}`;
  return `<figure class="ov-phone">
    <div class="ov-phone-blur" aria-hidden="true"><img src="${esc(phone.src)}" alt=""></div>
    <div class="ov-screen${phone.tall ? ' tall' : ''}"><img src="${esc(phone.tall || phone.src)}" alt="${esc(alt)}"></div>
  </figure>`;
}

// The homepage of whoever is named most, as a phoneTile picture: the client's own screenshot when
// they lead, otherwise the leader's, saved when the run finished (topshot.js). null when there is
// none yet. `top` is a leaderboard or competitors entry ({ key, name, isBrand }).
export function topPhone(top, { brand, screen = null, sites = new Map() }) {
  if (!top) return null;
  if (top.isBrand) return screen?.src ? { ...screen, name: brand.name, own: true } : null;
  const s = sites.get(top.key);
  if (!s?.has_image) return { placeholder: true, name: top.name, domain: s?.domain || '', own: false };
  const src = `/admin/brands/${brand.slug}/rival/${encodeURIComponent(top.key)}/?t=${encodeURIComponent(s.checked_at)}`;
  return { src, tall: s.has_tall ? `${src}&tall=1` : null, taken_at: s.checked_at, url: `https://${s.domain}/`, name: top.name, own: false };
}

// The line under the picture, saying whose homepage it is.
export function topCaption(phone, top) {
  if (!top) return '';
  if (!phone || phone.placeholder) return top.isBrand ? 'No screenshot of your homepage yet.' : `No screenshot of ${esc(top.name)}'s homepage yet. It's taken when the next run finishes; if their site turns the browser away, add or check their website under Their sites on the Edit page.`;
  const when = phone.taken_at ? `, ${esc(fmtDate(phone.taken_at))}` : '';
  return phone.own ? `Your homepage on a phone${when}. You're named most.` : `${esc(top.name)}'s homepage on a phone${when}. They're named most.`;
}
