// How a change looks, everywhere in insights. Blue is the brand accent and nothing more, so it
// never says good or bad. No boxes: an arrow, and the arrow's shape carries the meaning.
//
// - Better: a solid arrow.
// - Worse: the same arrow, hollow (outline only).
// - No change, or a move that is neither good nor bad: a thin grey level arrow.
// - Nothing to compare with: no arrow.
//
// Beside a big number the arrow sits at the top right, about a third of the number's height, in
// the number's own colour. In a sentence or a table it sits before the words, at text size.
// The arrow points the way the words say it moved ("Up 2 places", "Down 12%"), so it reads in
// greyscale and print, and "up" can be bad news (a competitor climbing) without looking like a win.
import { esc } from '../docs/shared.js';

const svg = (d) => `<svg class="arr" viewBox="0 0 12 12" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>`;
export const ARROWS = {
  1: svg('M2.5 9.5 9.5 2.5M4 2.5h5.5V8'),
  '-1': svg('M2.5 2.5 9.5 9.5M9.5 4v5.5H4'),
  0: svg('M1.5 6h8.5M7 3.2 9.8 6 7 8.8'),
};

// A slim block arrow pointing up, turned to 45 degrees up or down. Solid or hollow by tone.
const BLOCK = '12,1.5 21.5,11 15.25,11 15.25,22.5 8.75,22.5 8.75,11 2.5,11';
const TURN = { 1: 45, '-1': 135 };
export function glyph(c, cls = 'g') {
  if (!c) return '';
  const t = tone(c);
  const dir = Math.sign(c.dir || 0);
  if (!dir) return `<svg class="${cls} plain" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17M15 7l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
  return `<svg class="${cls} ${t}" viewBox="0 0 24 24" aria-hidden="true"><polygon points="${BLOCK}" transform="rotate(${TURN[dir]} 12 12)" vector-effect="non-scaling-stroke"/></svg>`;
}

// A change is { text, dir, cls }: dir is -1, 0 or 1 (which way it moved), cls 'good', 'bad' or ''.
export const tone = (c) => (!c ? '' : c.cls === 'good' ? 'good' : c.cls === 'bad' ? 'bad' : 'plain');
export const arrowOf = (c) => (c ? ARROWS[Math.sign(c.dir || 0)] : '');

// A change in a sentence or a table: the arrow, then the words. `sm` for inside tables.
export function tag(c, { text = c?.text, sm = false, arrow = true } = {}) {
  if (!c) return '';
  return `<span class="tag ${tone(c)}${sm ? ' sm' : ''}">${arrow ? glyph(c) : ''}<span>${esc(text)}</span></span>`;
}

// The arrow for beside a big number, and the words for under it (no arrow, it's already there).
export const bigArrow = (c) => (c ? glyph(c, 'big-arr') : '');
export const words = (c, text = c?.text) => (c ? `<span class="chg ${tone(c)}">${esc(text)}</span>` : '');

export const TONE_CSS = `
.g, .big-arr { flex: none; overflow: visible; }
.g.good, .big-arr.good { fill: currentColor; stroke: none; }
.g.bad, .big-arr.bad { fill: none; stroke: currentColor; stroke-width: 1.25px; stroke-linejoin: miter; }
.big-arr.bad { stroke-width: 2px; }
.g.plain polygon, .big-arr.plain polygon { fill: none; stroke: currentColor; stroke-width: 1px; }
.g.plain, .big-arr.plain { color: var(--tag-muted, var(--muted, #5c5c5c)); }
.tag { display: inline-flex; align-items: center; gap: 6px; font: 500 14px/1.35 var(--display); letter-spacing: 0.01em; text-transform: none; vertical-align: baseline; color: var(--tag-ink, var(--ink, #111111)); }
.tag .g { width: 1.2em; height: 1.2em; }
.tag.plain { color: var(--tag-muted, var(--muted, #5c5c5c)); }
.tag.sm { gap: 4px; font-size: 13px; }
td .tag { margin-left: 8px; }
.big-arr { display: inline-block; width: 0.4em; height: 0.4em; margin: 0 0 0 0.08em; vertical-align: top; }
.chg-line { margin-top: 12px; font: 500 14px/1.35 var(--display); }
.chg.good, .chg.bad { color: var(--tag-ink, var(--ink, #111111)); }
.chg.plain { color: var(--tag-muted, var(--muted, #5c5c5c)); }
.vl.good, .vl.bad { color: var(--ink, #111111); }
`;
