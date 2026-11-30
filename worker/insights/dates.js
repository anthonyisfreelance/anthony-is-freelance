import { esc } from '../docs/shared.js';

// The top right of every page: the dates its numbers cover. With more than one issue, it opens a
// list of them (links, no script): picking one shows every page as it was on that date (?as=).
// days: [{ day, label }] newest first; as: the day picked (null for the latest); href(day).
// sub: a second, smaller line (what the numbers are compared with).
export function datePicker({ label, sub = '', days = [], as = null, href }) {
  const text = `<span class="dates-main">${esc(label || (days[0] ? days[0].label : 'No data yet'))}${sub ? `<small>${esc(sub)}</small>` : ''}</span>`;
  if (days.length < 2) return `<span class="ov-badge soft dates">${text}</span>`;
  const item = (d, i) => `<li><a href="${esc(href(i === 0 ? null : d.day))}"${(as ? d.day === as : i === 0) ? ' aria-current="true"' : ''}>${i === 0 ? `Latest, ${esc(d.label)}` : esc(d.label)}</a></li>`;
  return `<details class="dates"><summary class="ov-badge soft">${text}<span class="caret" aria-hidden="true"></span></summary>
    <div class="dates-list"><p>Show the report as it was on</p><ul>${days.map(item).join('')}</ul></div></details>`;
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
@media (max-width: 900px) { .dates-list { left: 0; right: auto; } }
@media print { .dates-list, .dates .caret { display: none; } }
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
