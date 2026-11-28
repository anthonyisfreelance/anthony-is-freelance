// How a change looks, everywhere in insights: one system, no greens and reds.
//
// - Better: blue. A filled blue tag, and the number itself in blue.
// - Worse: ink. An outlined tag in the text colour, the number in ink.
// - No change, or a move that is neither good nor bad: grey, outlined, with a level arrow.
// - Nothing to compare with: no tag, the number in ink.
//
// The arrow points the way the words say it moved ("Up 2 places", "Down 12%"); the fill says
// whether that is good news. So it still reads in greyscale, printed, or for anyone who can't tell
// colours apart, and "up" can be bad news (a competitor climbing) without looking like a win.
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

// For a big number with a change beside it: blue only when the change is good news.
export const numTone = (c) => (tone(c) === 'good' ? ' good' : '');

export const TONE_CSS = `
.tag { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; padding: 4px 8px 4px 6px; border: 1px solid currentColor; font: 500 13px/1.25 var(--display); letter-spacing: 0.01em; text-transform: none; vertical-align: middle; color: var(--tag-ink, var(--ink, #111111)); }
.tag .arr { flex: none; width: 12px; height: 12px; }
.tag.good { background: var(--blue); border-color: var(--blue); color: #ffffff; }
.tag.bad { background: transparent; color: var(--tag-ink, var(--ink, #111111)); }
.tag.plain { background: transparent; border-color: var(--tag-line, var(--line, #d8d8d8)); color: var(--tag-muted, var(--muted, #5c5c5c)); }
.tag.sm { gap: 4px; padding: 2px 6px 2px 4px; font-size: 12px; }
.tag.sm .arr { width: 10px; height: 10px; }
td .tag { margin-left: 8px; }
.chg-line { margin-top: 12px; }
.ov-ic { flex: none; display: inline-grid; place-items: center; width: 22px; height: 22px; border: 1px solid currentColor; color: var(--tag-ink, var(--ink, #111111)); }
.ov-ic .arr { width: 12px; height: 12px; }
.ov-ic.good { background: var(--blue); border-color: var(--blue); color: #ffffff; }
.ov-ic.plain { border-color: var(--tag-line, var(--line, #d8d8d8)); color: var(--tag-muted, var(--muted, #5c5c5c)); }
.chg.good { color: var(--blue); }
.chg.bad { color: var(--tag-ink, var(--ink, #111111)); }
.chg.plain { color: var(--tag-muted, var(--muted, #5c5c5c)); }
.vl.good { color: var(--blue); }
.big.good, .ov-num.good, .ov-giant.good, .ov-table td b.good { color: var(--blue); }
.vl.bad { color: var(--tag-ink, var(--ink, #111111)); }
`;
