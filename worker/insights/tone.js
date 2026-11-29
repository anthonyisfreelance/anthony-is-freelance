// How a change looks, everywhere in insights. One arrow, one style: it shows which way the number
// moved, and the words beside it say whether that's good news. Blue is the brand accent only.
//
// - Up or down: a thin 45-degree arrow, in the colour of what it sits beside.
// - No change, or nothing to compare with: no arrow (the words say "Same as last year").
//
// The arrow is an icon next to the text, never a character in it: after a big number with its
// bottom on the number's baseline, at about 40% of the number's height; in a table or sentence
// before the words, its bottom on their baseline.
import { esc } from '../docs/shared.js';

const ARROW = {
  1: 'M3 13 13 3M5.5 3H13v7.5',
  '-1': 'M3 3l10 10M13 5.5V13H5.5',
};
export const ARROWS = Object.fromEntries(Object.entries(ARROW).map(([k, d]) => [k, `<svg class="arr" viewBox="0 0 16 16" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/></svg>`]));

// The arrow for a change, or '' when there's no move to show.
export function glyph(c, cls = 'g') {
  const dir = Math.sign(c?.dir || 0);
  if (!dir) return '';
  return `<svg class="${cls} ${dir > 0 ? 'up' : 'down'}" viewBox="0 0 16 16" aria-hidden="true"><path d="${ARROW[dir]}" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke"/></svg>`;
}

// A change is { text, dir, cls }: dir is -1, 0 or 1 (which way it moved), cls 'good', 'bad' or ''.
export const tone = (c) => (!c ? '' : c.cls === 'good' ? 'good' : c.cls === 'bad' ? 'bad' : 'plain');
export const arrowOf = (c) => (c ? ARROWS[Math.sign(c.dir || 0)] || '' : '');

// A change in a sentence or a table: the arrow, then the words. `sm` for inside tables.
export function tag(c, { text = c?.text, sm = false, arrow = true } = {}) {
  if (!c) return '';
  return `<span class="tag ${tone(c)}${sm ? ' sm' : ''}">${arrow ? glyph(c) : ''}<span>${esc(text)}</span></span>`;
}

// The arrow for beside a big number, and the words for under it (no arrow, it's already there).
export const bigArrow = (c) => (c ? glyph(c, 'big-arr') : '');
export const words = (c, text = c?.text) => (c ? `<span class="chg ${tone(c)}">${esc(text)}</span>` : '');

export const TONE_CSS = `
.g, .big-arr { flex: none; overflow: visible; fill: none; stroke: currentColor; }
.g { width: 0.9em; height: 0.9em; stroke-width: 1.5px; }
/* In front of the number, so the number can count up without the arrow moving. */
.big-arr { display: inline-block; width: 0.4em; height: 0.4em; margin-right: 0.12em; vertical-align: baseline; stroke-width: 2.5px; }
:has(> .big-arr) { white-space: nowrap; }
.tag { display: inline-flex; align-items: baseline; gap: 6px; font: 500 14px/1.35 var(--display); letter-spacing: 0.01em; text-transform: none; vertical-align: baseline; color: var(--tag-ink, var(--ink, #111111)); }
.tag.plain { color: var(--tag-muted, var(--muted, #5c5c5c)); }
.tag.sm { gap: 4px; font-size: 13px; }
td .tag { margin-left: 8px; }
.chg-line { margin-top: 12px; font: 500 14px/1.35 var(--display); }
.chg.good, .chg.bad { color: var(--tag-ink, var(--ink, #111111)); }
.chg.plain { color: var(--tag-muted, var(--muted, #5c5c5c)); }
.vl.good, .vl.bad { color: var(--ink, #111111); }
`;
