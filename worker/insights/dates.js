import { esc } from '../docs/shared.js';

// The top right of every page: the dates its numbers cover. With more than one issue, it opens a
// list of them (links, no script): picking one shows every page as it was on that date (?as=).
// days: [{ day, label }] newest first; as: the day picked (null for the latest); href(day).
// sub: a second, smaller line (what the numbers are compared with).
export function datePicker({ label, sub = '', days = [], as = null, href }) {
  const text = `<span class="dates-main">${esc(label || (days[0] ? days[0].label : 'No data yet'))}${sub ? `<small>${esc(sub)}</small>` : ''}</span>`;
  if (days.length < 2) return `<span class="ov-badge soft dates">${text}</span>`;
  const item = (d, i) => `<li><a href="${esc(href(i === 0 ? null : d.day))}"${(as ? d.day === as : i === 0) ? ' aria-current="true"' : ''}>${i === 0 ? `Latest, ${esc(d.label)}` : esc(d.label)}</a></li>`;
  // Grouped by month, so a long list stays easy to scroll.
  const months = [];
  days.forEach((d, i) => {
    const key = String(d.day || '').slice(0, 7);
    let m = months.find((x) => x.key === key);
    if (!m) months.push((m = { key, name: String(d.label || '').replace(/^\d{1,2}\s+/, ''), items: [] }));
    m.items.push(item(d, i));
  });
  const list = months.length > 1 ? `<ul class="dates-months">${months.map((m) => `<li><p class="dates-m-h">${esc(m.name)}</p><ul>${m.items.join('')}</ul></li>`).join('')}</ul>` : `<ul>${days.map(item).join('')}</ul>`;
  // A dropdown on a computer; on a phone a panel that slides up from the bottom.
  return `<details class="dates"><summary class="ov-badge soft">${text}<span class="caret" aria-hidden="true"></span></summary>
    <div class="dates-list"><p>Show the report as it was on</p>${list}</div></details>
    <button type="button" class="ov-badge soft dates-phone" popovertarget="dates-sheet">${text}<span class="caret" aria-hidden="true"></span></button>
    <div class="dates-sheet" id="dates-sheet" popover aria-label="Dates"><div class="menu-top"><p>Show the report as it was on</p><button type="button" popovertarget="dates-sheet" popovertargetaction="hide">Close</button></div>${list}</div>`;
}

export const DATES_CSS = `
.dates { position: relative; }
.dates > summary { display: inline-flex; align-items: center; gap: 10px; list-style: none; cursor: pointer; }
.dates-main small { display: block; margin-top: 4px; font: 500 12px/1.2 var(--display); text-transform: none; color: var(--muted); }
.dates > summary::-webkit-details-marker { display: none; }
.dates .caret { width: 8px; height: 8px; margin-top: -4px; border-right: 1px solid currentColor; border-bottom: 1px solid currentColor; transform: rotate(45deg); }
.dates[open] .caret { margin-top: 4px; transform: rotate(-135deg); }
.dates-list { position: absolute; right: 0; top: calc(100% + 8px); z-index: 20; min-width: 260px; max-height: 60vh; overflow-y: auto; padding: 16px 0 8px; background: var(--paper, #fff); border: 1px solid var(--line); box-shadow: 0 12px 32px rgba(0, 0, 0, 0.08); }
.dates-list p { margin: 0 16px 8px; font: 500 12px/1.3 var(--display); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
.dates-list ul { list-style: none; margin: 0; padding: 0; }
.dates-list a { display: block; padding: 10px 16px; font: 500 15px/1.3 var(--display); color: inherit; text-decoration: none; }
.dates-list a:hover { background: var(--box); }
.dates-list a[aria-current] { text-decoration: underline; text-underline-offset: 4px; }
.dates-months .dates-m-h { margin: 8px 16px 4px; font: 500 12px/1.3 var(--display); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
.dates-phone { display: none; align-items: center; gap: 10px; border: 0; cursor: pointer; }
.dates-sheet { position: fixed; inset: auto 0 0 0; width: 100%; max-width: none; max-height: 75dvh; margin: 0 !important; padding: 0 0 24px; border: 0; background: #111111; color: #ffffff; overflow-y: auto; transform: translateY(100%); transition: transform 0.3s ease, overlay 0.3s allow-discrete, display 0.3s allow-discrete; }
.dates-sheet:popover-open { display: block; transform: none; }
@starting-style { .dates-sheet:popover-open { transform: translateY(100%); } }
.dates-sheet::backdrop { background: rgba(0, 0, 0, 0.4); }
.dates-sheet ul { list-style: none; margin: 0; padding: 0 24px; }
.dates-sheet .dates-months > li { padding: 16px 0 8px; border-bottom: 1px solid #393939; }
.dates-sheet .dates-m-h { margin: 0 0 4px; color: #9a9a9a; }
.dates-sheet a { display: block; padding: 10px 0; font: 500 18px/1.3 var(--display); color: #ffffff; text-decoration: none; }
.dates-sheet a[aria-current] { text-decoration: underline; text-underline-offset: 4px; }
@media (prefers-reduced-motion: reduce) { .dates-sheet { transition: none; } }
@media (max-width: 900px) { .dates-list { left: 0; right: auto; } details.dates { display: none; } .dates-phone { display: inline-flex; } }
@media print { .dates-list, .dates .caret, .dates-phone, .dates-sheet { display: none !important; } }
.bar > .grow { flex: 1 1 auto; }
.bar a[aria-current] { text-decoration: underline; text-underline-offset: 6px; }
/* On a phone the Admin links fold into one Admin button in the bar, opening a panel of them. */
.bar .adm-btn { display: none; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-transform: inherit; letter-spacing: inherit; cursor: pointer; }
.adm-menu { position: fixed; inset: 0 0 0 auto; width: min(420px, 100%); height: 100dvh; max-height: none; margin: 0 !important; padding: 0; border: 0; background: #111111; color: #ffffff; overflow-y: auto; }
.adm-menu::backdrop { background: rgba(0, 0, 0, 0.4); }
.adm-menu ul { list-style: none; margin: 0; padding: 8px 24px 40px; }
.adm-menu li { border-bottom: 1px solid #393939; }
.adm-menu li a { display: block; padding: 18px 0; font: 500 26px/1.15 var(--display); text-transform: uppercase; color: #ffffff; text-decoration: none; }
.adm-menu a[aria-current] { text-decoration: underline; text-underline-offset: 4px; }
@media (max-width: 900px) { .bar .adm-link { display: none; } .bar .adm-btn { display: inline-block; } }
@media print { .bar .adm-btn, .adm-menu { display: none !important; } }
`;
