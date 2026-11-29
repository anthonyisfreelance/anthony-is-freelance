// The opening of every tab, the same as the Overview's cover: the eyebrow and a big heading on the
// left, the finding in large copy on the right. `copy` and `under` are HTML the caller has already
// made safe; the eyebrow and title are escaped here.
import { esc } from '../docs/shared.js';

export function tabHero({ eyebrow, title, copy = '', under = '' }) {
  if (!title) return '';
  return `<section class="ov-hero tab">
    <div class="ov-copy"><h1 class="ov-h1"><span class="ov-eyebrow">${esc(eyebrow)}<span class="sr">. </span></span>${esc(title)}</h1></div>
    <div class="ov-copy">${copy ? `<p class="ov-stand">${copy}</p>` : ''}${under}</div>
  </section>`;
}

// A paragraph of short sentences split into a heading (the first short one) and the rest.
export function splitLead(text, fallback) {
  const parts = String(text || '').split(/(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean);
  const i = parts.findIndex((p) => p.length <= 48 && !/^The data check/.test(p));
  if (i < 0) return { title: fallback, copy: parts.join(' ') };
  return { title: parts[i].replace(/[.!?]$/, ''), copy: parts.filter((_, k) => k !== i).join(' ') };
}
