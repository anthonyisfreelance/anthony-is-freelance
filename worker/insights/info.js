// "About this number": a small button beside a headline number or a section heading that opens a
// panel saying what the number is, how it's counted and where it comes from. The page itself still
// says what each number means; the panel holds the longer working, for a client who wants it.
// No script: the buttons use the browser's own popover. Not in the PDF.
// The panel follows the site's privacy panel: the right half of the page on a wide screen, sliding
// up from the bottom on a phone.
import { esc } from '../docs/shared.js';

const AI_FROM = 'The AI assistant this page is about, asked the same set of questions from the UK, several times each. The answers are a sample: they change from one ask to the next, and can differ from what one person sees in the app.';
const GA4_FROM = 'Google Analytics (GA4) on your site, after the data check.';

export const INFO = {
  // How the questions are chosen: steps, not a number.
  questions: {
    title: 'How the questions are chosen',
    top: 'About the questions',
    what: 'The questions are the ones real customers ask, chosen to show which businesses the AI assistants recommend.',
    how: 'In five steps, from what people really ask to the final list.',
    steps: [
      ['Gather what people really ask', "The most-asked real prompts people type into AI assistants for your market, Google's \"People also ask\" questions and the suggestions it gives as people type, and the full questions people typed into Google that showed your site, from your Search Console."],
      ['Group it into topics', 'Hundreds of questions become about 18 topics, each one thing a buyer wants to know, across the journey: working out what they need, what is out there, who to choose, and checking before they buy. Questions that ask the same thing in different words become one topic.'],
      ['Word each topic three ways', 'Short as typed, a full question, and one with a detail such as a budget, a size or a job. The wording stays close to what people really typed, because AI answers change with the wording.'],
      ['Test each topic in ChatGPT', 'Any topic where ChatGPT names no businesses is dropped, because its answers cannot show who gets recommended.'],
      ['Agree the final list', 'The topics that matter most are kept, usually around 30 questions. The same questions are asked every time, so each report compares like with like.'],
    ],
    from: "A database of real AI prompts, Google's questions and suggestions in the UK, your Search Console, and a ChatGPT test of every topic.",
  },
  named: {
    title: 'Named by ChatGPT',
    what: 'How often ChatGPT names your business when someone asks the kind of question a customer would ask.',
    how: 'We ask a set of questions, each several times. Questions that already have your name in them are left out, because those always name you back. If 13 of 21 answers name you, that is 62%.',
    from: AI_FROM,
  },
  place: {
    title: 'Against competitors',
    what: 'Where you stand among every business ChatGPT named in the same answers.',
    how: 'Businesses are ranked by how many answers name them, each counted once per answer. Two on the same count are level, and the report says joint. Where a business sits inside an answer changes a lot from one answer to the next, so it is not used to rank.',
    from: AI_FROM,
  },
  groupA: {
    title: 'When buyers just ask for the best',
    what: 'How often you are named on the plain question, with no extra words such as "freelance" or "independent".',
    how: 'The same count as "Named by ChatGPT", for this group of questions only. It is the hardest group to win, because every kind of business competes for it.',
    from: AI_FROM,
  },
  groupB: {
    title: 'When they add the words that describe you',
    what: 'How often you are named when the question adds the words that describe you.',
    how: 'The same count as "Named by ChatGPT", for this group of questions only. A big gap between this and the plain question means you are found mostly by people who already know what to ask for.',
    from: AI_FROM,
  },
  assistant: {
    title: 'Named by this assistant',
    what: 'How often this AI assistant names your business when someone asks the kind of question a customer would ask.',
    how: 'The same questions go to every assistant, several times each. Questions that already have your name in them are left out, because those always name you back. Each assistant is counted on its own.',
    from: AI_FROM,
  },
  cited: {
    title: 'Answers that cite your site',
    what: 'How often an answer used one of your own pages as a source.',
    how: 'Each answer lists the pages it read. This counts the answers where at least one of those pages is on your site. It includes questions that already name you.',
    from: AI_FROM,
  },
  'own-pages': {
    title: 'Your pages the assistants cite',
    what: 'Your own pages that the AI assistants link to in their answers, assistant by assistant.',
    how: "From each assistant's latest run. A page counts once an answer, however many times that answer links to it. Each assistant has its own column and the numbers are never blended into one rate. Gemini names sites, not pages, so its links count against the homepage.",
    from: 'The links in the answers to the questions asked every week, from the UK.',
  },
  'never-cited': {
    title: 'Visited but never cited',
    what: 'Your most visited pages that none of the assistants link to in their latest answers.',
    how: "The visits are people, not AI: every visit that started on the page, from any source (Google, AI assistants, direct, social), in the latest GA4 audit's period. The report can see that no assistant linked a page, not why. Usually another page answers the question better, or the page isn't found for the web searches the assistant runs before it answers. Open a cited page to see those searches.",
    from: `${GA4_FROM} The links come from each assistant's latest run.`,
  },
  'searched-first': {
    title: 'What the assistants searched first',
    what: 'The web searches an assistant ran, in its own words, before writing an answer that links to this page.',
    how: 'Each search counts once an answer. Not every assistant shares its searches: ChatGPT, Claude and Perplexity do; Gemini and Google only sometimes.',
    from: 'The search details each assistant sends back with its answer.',
  },
  share: {
    title: 'Share of business mentions',
    what: 'Of every time any business is named in these answers, the share that is you.',
    how: 'Each business counts once per answer. If the answers name businesses 97 times in all and 13 of those are you, that is 13%.',
    from: AI_FROM,
  },
  pageone: {
    title: 'Google page one',
    what: 'The number of UK searches where your site shows on the first page of Google, positions 1 to 10.',
    how: 'Every search your site showed up for more than a handful of times in the period, placed by its average position. Searches seen only once or twice are left out, because their position means little.',
    from: 'Google Search Console, UK searches only.',
  },
  'found-shop': {
    title: 'Orders from search and AI',
    what: 'Orders that began with a Google search or an AI assistant.',
    how: 'GA4 records where each visit came from. This counts orders from visits that arrived from Google\'s unpaid results or from an AI assistant such as ChatGPT. It is a floor: some AI visits arrive with no label and show as direct.',
    from: GA4_FROM,
  },
  'found-service': {
    title: 'Enquiries from search and AI',
    what: 'Enquiries that began with a Google search or an AI assistant.',
    how: 'GA4 records where each visit came from. This counts enquiries sent on visits that arrived from Google\'s unpaid results or from an AI assistant such as ChatGPT. It is a floor: some AI visits arrive with no label and show as direct.',
    from: GA4_FROM,
  },
  revenue: { title: 'Revenue', what: 'What the shop took in the period.', how: 'The total of every order GA4 recorded, counted once each. Refunds are not taken off.', from: `${GA4_FROM} Your Shopify admin is the record for accounts; the two usually differ by a few per cent.` },
  orders: { title: 'Orders', what: 'The number of orders placed in the period.', how: 'Each order is counted once by its order number, so a page reloaded at checkout does not count twice.', from: GA4_FROM },
  enquiries: { title: 'Enquiries', what: 'The number of enquiries sent from your site in the period.', how: 'Each time the enquiry form is sent, GA4 records it. It counts forms sent, not how many became work.', from: GA4_FROM },
  'rate-shop': { title: 'Conversion rate', what: 'The share of visits that end in an order.', how: 'Orders divided by visits. 2.5% means 1 visit in every 40 ends in an order.', from: GA4_FROM },
  'rate-service': { title: 'Conversion rate', what: 'The share of visits that end in an enquiry.', how: 'Enquiries divided by visits. 2% means 1 visit in every 50 ends in an enquiry.', from: GA4_FROM },
  datacheck: {
    title: 'Data check',
    what: 'Before any numbers are shown, the GA4 data is checked for problems that would make them wrong.',
    how: 'It looks for bot traffic, your own links tagged as campaigns, visits with no landing page recorded, orders counted twice and tracking that has stopped. Clean means nothing was found that changes the numbers. Use with care means something was found, and the numbers it touches say so. Not reliable means the totals can\'t be trusted until it\'s fixed.',
    from: GA4_FROM,
  },
  visits: { title: 'Visits', what: 'The number of visits to your site in the period.', how: 'One person coming back the next day is two visits. Known bots are left out.', from: GA4_FROM },
  'funnel-shop': { title: 'Where people drop out', what: 'How far visits get on the way to an order.', how: 'For each step, the number of visits that reached it: looked at a product, added to basket, reached checkout, ordered. The biggest drop is the step that loses the most of those who reached the one before.', from: `${GA4_FROM} If a step is not tracked, the report says so and leaves it out.` },
  'funnel-service': { title: 'Where people drop out', what: 'How far visits get on the way to an enquiry.', how: 'The number of visits that started the enquiry form, where that is recorded, and the number that sent it.', from: `${GA4_FROM} If a step is not tracked, the report says so and leaves it out.` },
  rage: { title: 'Rage clicks', what: 'Visits where someone clicked the same spot again and again.', how: 'The share of recorded visits with at least one. It usually means something looked clickable and did nothing, or was slow to respond.', from: 'Microsoft Clarity on your site. The recordings are in Clarity.' },
  dead: { title: 'Dead clicks', what: 'Visits where someone clicked something and nothing happened.', how: 'The share of recorded visits with at least one. Often an image or a heading that looks like a link.', from: 'Microsoft Clarity on your site. The recordings are in Clarity.' },
  quickback: { title: 'Quick backs', what: 'Visits where someone opened a page and went straight back.', how: 'The share of recorded visits with at least one. It usually means the page was not what they expected.', from: 'Microsoft Clarity on your site. The recordings are in Clarity.' },
};

export const info = (key) => (INFO[key] ? `<button type="button" class="info" popovertarget="info-${key}" aria-label="About ${esc(INFO[key].title)}">i</button>` : '');

// The panels for every button on the page, added once at the end of it.
// brand: the client the page is for, so the questions panel can show its own buyer groups.
export function infoPanels(html, brand = null) {
  const buyers = (brand?.buyers || []).filter(Boolean);
  const keys = [...new Set([...String(html).matchAll(/popovertarget="info-([a-zA-Z-]+)"/g)].map((m) => m[1]))].filter((k) => INFO[k]);
  return keys
    .map((k) => {
      const i = INFO[k];
      return `<div class="info-panel" id="info-${k}" popover aria-label="About ${esc(i.title)}">
    <div class="info-top"><p>${esc(i.top || 'About this number')}</p><button type="button" class="info-close" popovertarget="info-${k}" popovertargetaction="hide" aria-label="Close">Close</button></div>
    <div class="info-body"><h2>${esc(i.title)}</h2>
      ${i.steps
        ? `<p class="info-lead">${esc(i.what)}</p>${k === 'questions' && buyers.length ? `<div class="info-buyers"><h3>Who buys from you</h3><ol>${buyers.map((b) => `<li>${esc(b)}</li>`).join('')}</ol><p>Your buyers shaped the list. The full questions are worded the way these groups would ask them, and topics that match them are chosen first, in this order. How often people search is the evidence behind each topic. It does not decide the order on its own.</p></div>` : ''}<ol class="info-steps">${i.steps.map(([h, t], n) => `<li><span class="n">${String(n + 1).padStart(2, '0')}</span><div><h3>${esc(h)}</h3><p>${esc(t)}</p></div></li>`).join('')}</ol><dl><div><dt>Where it's from</dt><dd>${esc(i.from)}</dd></div></dl>`
        : `<dl><div><dt>What it is</dt><dd>${esc(i.what)}</dd></div><div><dt>How it's counted</dt><dd>${esc(i.how)}</dd></div><div><dt>Where it's from</dt><dd>${esc(i.from)}</dd></div></dl>`}</div>
  </div>`;
    })
    .join('');
}

export const INFO_CSS = `
.info-lead { margin: 0 0 24px; font: 400 18px/1.5 var(--serif, Georgia, serif); }
.info-buyers { margin: 0 0 24px; padding: 20px 24px; border: 1px solid var(--line, #d8d8d8); }
.info-buyers h3 { margin: 0 0 8px; font: 500 16px/1.3 var(--display); text-transform: uppercase; }
.info-buyers ol { margin: 0 0 12px; padding: 0 0 0 20px; font: 500 16px/1.5 var(--display); }
.info-buyers p { margin: 0; font: 400 15px/1.5 var(--serif, Georgia, serif); }
.info-steps { margin: 0 0 24px; padding: 0; list-style: none; border-top: 1px solid var(--line, #d8d8d8); }
.info-steps li { display: grid; grid-template-columns: 40px 1fr; gap: 8px; padding: 16px 0; border-bottom: 1px solid var(--line, #d8d8d8); }
.info-steps .n { font: 500 14px/1.6 var(--display); color: var(--blue, #0047ff); }
.info-steps h3 { margin: 0 0 4px; font: 500 16px/1.3 var(--display); text-transform: uppercase; }
.info-steps p { margin: 0; font: 400 15px/1.5 var(--serif, Georgia, serif); }

.info { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; margin-left: 8px; padding: 0; border: 1px solid currentColor; border-radius: 50%; background: none; color: inherit; font: 500 11px/1 var(--display); text-transform: none; letter-spacing: 0; vertical-align: 0.1em; opacity: 0.55; cursor: pointer; }
.info:hover, .info:focus-visible { opacity: 1; }
.info-panel { position: fixed; inset: 0 0 0 auto; width: 50%; max-width: none; height: 100dvh; max-height: none; margin: 0 !important; padding: 0; border: 0; background: #ffffff; color: #111111; overflow: hidden; transform: translateX(100%); transition: transform 0.3s ease, overlay 0.3s allow-discrete, display 0.3s allow-discrete; }
.info-panel:popover-open { display: flex; flex-direction: column; transform: none; }
@starting-style { .info-panel:popover-open { transform: translateX(100%); } }
.info-panel::backdrop { background: rgba(0, 89, 255, 0.6); background: color-mix(in srgb, var(--blue, #0059ff) 60%, transparent); }
.info-top { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 24px 48px; border-bottom: 1px solid #d8d8d8; }
.info-top p { margin: 0; font: 500 14px/1.2 var(--display); }
.info-close { padding: 0; border: 0; background: none; color: inherit; font: 500 14px/1.2 var(--display); text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
.info-body { flex: 1; overflow-y: auto; padding: 48px; }
.info-body h2 { margin: 0 0 40px; font: 500 38px/1.1 var(--display); text-transform: uppercase; }
.info-body dl { margin: 0; }
.info-body dl > div { padding: 24px 0; border-top: 1px solid #d8d8d8; }
.info-body dt { margin-bottom: 8px; font: 500 14px/1.2 var(--display); }
.info-body dd { margin: 0; font: 400 18px/1.5 var(--serif); }
@media (max-width: 1023px) {
  .info-panel { inset: auto 0 0 0; width: 100%; height: auto; max-height: 85dvh; transform: translateY(100%); }
  @starting-style { .info-panel:popover-open { transform: translateY(100%); } }
  .info-top { padding: 20px 24px; }
  .info-body { padding: 32px 24px 48px; }
  .info-body h2 { margin-bottom: 24px; font-size: 26px; }
  .info-body dd { font-size: 16px; }
}
@media (prefers-reduced-motion: reduce) { .info-panel { transition: none; } }
@media print { .info, .info-panel { display: none !important; } }
`;
