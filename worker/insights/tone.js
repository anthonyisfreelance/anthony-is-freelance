// How a change looks, everywhere in insights. Blue is the brand accent and nothing more, so it
// never says good or bad. The meaning is in the shape, in black and white:
//
// - Better: a solid block, white arrow and words on ink (white on the dark bands).
// - Worse: the same block hollow, a hairline outline in ink.
// - No change, or a move that is neither good nor bad: a grey outline with a level arrow.
// - Nothing to compare with: no tag.
//
// The arrow points the way the words say it moved ("Up 2 places", "Down 12%"); solid or hollow says
// whether that is good news. So it reads in greyscale, printed, or for anyone who can't tell colours
// apart, and "up" can be bad news (a competitor climbing) without looking like a win.
import { esc } from '../docs/shared.js';

const svg = (d) => `<svg class="arr" viewBox="0 0 12 12" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>`;
export const ARROWS = {
  1: svg('M2.5 9.5 9.5 2.5M4 2.5h5.5V8'),
  '-1': svg('M2.5 2.5 9.5 9.5M9.5 4v5.5H4'),
  0: svg('M1.5 6h8.5M7 3.2 9.8 6 7 8.8'),
};

// A change is { text, dir, cls }: dir is -1, 0 or 1 (which way it moved), cls 'good', 'bad' or ''.
export const tone = (c) => (!c ? '' : c.cls === 'good' ? 'good' : c.cls === 'bad' ? 'bad' : 'plain');
export const arrowOf = (c) => (c ? ARROWS[Math.sign(c.dir || 0)] : '');

// The tag: arrow and words in one block. `sm` for inside tables.
export function tag(c, { text = c?.text, sm = false, arrow = true } = {}) {
  if (!c) return '';
  return `<span class="tag ${tone(c)}${sm ? ' sm' : ''}">${arrow ? arrowOf(c) : ''}<span>${esc(text)}</span></span>`;
}

// The arrow alone, as a square block beside a caption (the Overview).
export const icon = (c) => (c ? `<i class="ov-ic ${tone(c)}">${arrowOf(c)}</i>` : '');

export const TONE_CSS = `
.tag { --t-ink: var(--tag-ink, var(--ink, #111111)); display: inline-flex; align-items: center; gap: 6px; max-width: 100%; padding: 4px 8px 4px 6px; border: 1px solid var(--t-ink); font: 500 13px/1.25 var(--display); letter-spacing: 0.01em; text-transform: none; vertical-align: middle; color: var(--t-ink); }
.tag .arr { flex: none; width: 12px; height: 12px; }
.tag.good { background: var(--t-ink); color: var(--tag-paper, #ffffff); }
.tag.bad { background: transparent; }
.tag.plain { background: transparent; border-color: var(--tag-line, var(--line, #d8d8d8)); color: var(--tag-muted, var(--muted, #5c5c5c)); }
.tag.sm { gap: 4px; padding: 2px 6px 2px 4px; font-size: 12px; }
.tag.sm .arr { width: 10px; height: 10px; }
td .tag { margin-left: 8px; }
.chg-line { margin-top: 12px; }
.ov-ic { --t-ink: var(--tag-ink, var(--ink, #111111)); flex: none; display: inline-grid; place-items: center; width: 22px; height: 22px; border: 1px solid var(--t-ink); color: var(--t-ink); }
.ov-ic .arr { width: 12px; height: 12px; }
.ov-ic.good { background: var(--t-ink); color: var(--tag-paper, #ffffff); }
.ov-ic.plain { border-color: var(--tag-line, var(--line, #d8d8d8)); color: var(--tag-muted, var(--muted, #5c5c5c)); }
.chg.good, .chg.bad { color: var(--tag-ink, var(--ink, #111111)); }
.chg.plain { color: var(--tag-muted, var(--muted, #5c5c5c)); }
.vl.good, .vl.bad { color: var(--ink, #111111); }
/* The dark bands: solid white for good news, a white outline for bad. */
.ov-dark, body.site .summary { --tag-paper: #111111; }
`;
