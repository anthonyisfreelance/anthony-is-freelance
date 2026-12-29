// The insights admin pages: login, the brands list, a brand's settings and prompt list, and the
// brand page with its tabs. Built from the docs admin's styles and components
// (worker/docs/admin.js); the few extra styles are in PAGE_CSS and DASH_STYLES.

import { esc, fmtDate, fmtDateTime, masthead, eyebrow, shell, topBar, backLink } from '../docs/shared.js';
import { ADMIN_CSS, DASH_CSS, ADMIN_SCRIPT } from '../docs/admin.js';
import { DASH_STYLES, EVERY, scheduleLine } from './dashboard.js';
import { formatPromptList } from './prompts.js';
import { GA4_CSS, FUNNEL_CSS } from './ga4view.js';
import { COMPETITOR_CSS } from './competitors.js';
import { SITE_CSS } from './overview.js';
import { TONE_CSS } from './tone.js';
import { QA_CSS } from './qa.js';
import { RUNS_CSS } from './runs.js';
import { DATES_CSS } from './dates.js';
import { SWITCHABLE, hiddenOf, CLIENT_CSS } from './client.js';
import { WALK_CSS } from './walkthrough.js';
import { ASK_CSS } from './chat.js';
import { INFO_CSS, infoPanels } from './info.js';
import { sections, navParts, pageKey, NAV_CSS } from './nav.js';
import { workSettings } from './work.js';
import { DESCRIBED_CSS } from './described.js';
import { GAPS_CSS } from './gaps.js';
import { CLARITY_CSS, claritySecret } from './clarity.js';
import { shopifySecrets } from './shopify.js';
import { engineName } from './engine.js';

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const TABS = [
  ['overview', 'Overview'],
  ['', 'AI visibility'],
  ['competitors', 'Competitors'],
  ['ga4', 'GA4'],
  ['behaviour', 'Behaviour'],
  ['walkthrough', 'Site checks'],
  ['reports', 'Reports'],
  ['schedule', 'Schedule'],
];

const PAGE_CSS = `
.aio-note { margin: 24px 0 0; padding: 16px 20px; background: var(--box); font: 400 17px/1.45 var(--serif); }
.aio-note b { font-family: var(--display); font-weight: 500; }
.sheet > .doc-tabs { margin-top: 32px; overflow-x: auto; scrollbar-width: none; }
.brand-list .c-name a { color: var(--ink); }
.btn-row { display: flex; flex-wrap: wrap; gap: 12px; }
.link-box { width: 100%; max-width: 676px; padding: 12px; border: 1px solid var(--line); font: 400 15px/1.3 var(--display); }
.c-name { flex: 0 0 260px; min-width: 0; }
.c-name b { display: block; font-weight: 500; font-size: 18px; text-transform: uppercase; }
.c-name span, .c-meta span { display: block; font-size: 12px; color: var(--muted); }
.c-meta { flex: 1 1 0; min-width: 0; }
.adm-row > .c-name ~ .c-act { flex: 0 0 auto; justify-content: flex-end; }
.c-name span { overflow-wrap: anywhere; }
.form { display: grid; grid-template-columns: 1fr 1fr; gap: 16px 24px; }
.form label { display: flex; flex-direction: column; gap: 4px; }
.form label > span { font: 500 14px/1.3 var(--display); letter-spacing: 0.02em; color: var(--muted); }
.form label > small { font: 400 13px/1.4 var(--serif); color: var(--muted); }
.form .wide { grid-column: 1 / -1; }
.form .check { flex-direction: row; align-items: center; gap: 8px; }
.form input, .form select, .form textarea { width: 100%; padding: 10px 12px; border: 1px solid var(--line); border-radius: 0; background: var(--paper); color: var(--ink); font: 500 14px/1.3 var(--display); }
.form .check input { width: auto; }
.form textarea { min-height: 96px; resize: vertical; font: 400 14px/1.5 var(--serif); }
.form textarea.tall { min-height: 520px; font: 500 13px/1.6 var(--display); }
.form input:focus, .form select:focus, .form textarea:focus { outline: 2px solid var(--blue); outline-offset: -1px; border-color: var(--blue); }
.form .btn { width: auto; min-width: 220px; }
.run-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; padding: 16px; background: var(--box); }
.run-bar .grow { flex: 1 1 260px; font: 500 14px/1.4 var(--display); }
.run-bar .grow > span { display: block; font-size: 12px; color: var(--muted); }
.run-bar .pill-line { margin-top: 6px; }
.form.compare { grid-template-columns: 1fr 1fr auto; align-items: end; }
.form.compare .btn { min-width: 160px; }
.run-bar > a.ghost { text-decoration: none; }
.run-bar .meter { margin-top: 8px; height: 8px; background: var(--paper); }
.run-strip { margin: 0 0 32px; padding: 16px 0; border-top: 1px solid currentColor; border-bottom: 1px solid rgba(127,127,127,.35); }
.run-strip-h { margin: 0 0 12px; font: 500 14px/1.3 var(--display); text-transform: uppercase; }
.run-line { display: grid; grid-template-columns: 180px 1fr 130px; gap: 6px 16px; align-items: center; padding: 6px 0; font: 500 14px/1.3 var(--display); }
.run-line .run-meter { display: block; height: 6px; background: rgba(127,127,127,.25); overflow: hidden; }
.run-line .run-meter > span { display: block; height: 100%; background: #0059ff; transition: width .6s ease; }
.run-line .run-count { text-align: right; white-space: nowrap; }
.run-line .run-left { grid-column: 2 / -1; font-size: 12px; opacity: .7; }
.run-strip .note { margin: 10px 0 0; font-size: 12px; opacity: .7; }
body.site .sheet > .run-strip { margin: 24px 24px 0; }
@media (max-width: 600px) { .run-line { grid-template-columns: 1fr auto; } .run-line .run-meter, .run-line .run-left { grid-column: 1 / -1; } }
.placeholder { padding: 24px; background: var(--box); }
.placeholder p + p { margin-top: 1em; }
@media (max-width: 900px) {
  .form, .form.compare { grid-template-columns: 1fr; }
  .c-name { flex: none; }
  /* A phone: name, then what's scheduled, then the buttons, each on its own line with room. */
  .adm-row:has(> .c-name) { display: flex; flex-direction: column; align-items: stretch; gap: 12px; padding: 24px 0; }
  .adm-row > .c-name ~ .c-act { justify-content: flex-start; }
  .c-name span { margin-top: 4px; }
  .c-meta span { margin-top: 2px; }
  /* Tools: the links on the left, Log out on the right. */
  .tools { flex-direction: row; align-items: flex-start; flex-wrap: nowrap; }
  .tools div { flex-direction: row; flex-wrap: wrap; }
  .tools > button { flex: none; }
}
`;

// Forms and the progress poller. Small and dependency-free, like the docs admin script.
export const INSIGHTS_SCRIPT = `
(function () {
  function post(body) {
    return fetch('/admin/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Something went wrong.' }; }); })
      .catch(function () { return { ok: false, error: 'Could not reach the server. Check your connection and try again.' }; });
  }
  document.querySelectorAll('form[data-save]').forEach(function (f) {
    var out = f.querySelector('.status');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var fields = {};
      f.querySelectorAll('input, select, textarea').forEach(function (el) { if (el.name) fields[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
      var b = f.querySelector('button[type=submit]'); if (b) b.disabled = true;
      out.hidden = false; out.className = 'status'; out.textContent = 'Saving…';
      post({ action: f.getAttribute('data-save'), token: f.getAttribute('data-token') || '', fields: fields }).then(function (r) {
        if (b) b.disabled = false;
        out.className = 'status' + (r.ok ? '' : ' error'); out.textContent = r.ok ? (r.message || 'Saved.') : (r.error || 'Something went wrong.');
        if (r.ok && r.go) location.href = r.go;
      });
    });
  });
  // Opening "Show the detail" brings it to the top of the screen, so it's clear what opened.
  document.querySelectorAll('details.ga-more').forEach(function (d) {
    d.addEventListener('toggle', function () { if (d.open && d.getAttribute('data-revealing') !== '1') d.querySelector('summary').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); });
  });
  // A link to something inside a closed "Show the detail" opens it first.
  function reveal() {
    var id = location.hash.slice(1);
    var t = id && document.getElementById(id);
    if (!t) return;
    var d = t.closest('details');
    if (d && !d.open) { d.setAttribute('data-revealing', '1'); d.open = true; t.scrollIntoView(); setTimeout(function () { d.removeAttribute('data-revealing'); }, 600); }
  }
  window.addEventListener('hashchange', reveal);
  reveal();
  document.querySelectorAll('[data-toggle]').forEach(function (b) {
    var t = document.getElementById(b.getAttribute('data-toggle'));
    if (!t) return;
    b.addEventListener('click', function () {
      var opening = t.hidden;
      t.hidden = !opening;
      b.setAttribute('aria-expanded', opening ? 'true' : 'false');
      b.textContent = opening ? b.getAttribute('data-close') : b.getAttribute('data-open');
      if (opening) { var f = t.querySelector('select, input'); if (f) f.focus(); }
    });
  });
  // The headline numbers (At a glance and the spotlight) count up from nothing, easing out, the
  // first time each comes into view; the rest stay still. The real number is already in the page, for reduced motion and anyone without scripts.
  // Ordinals ("1st") and page paths are left as they are.
  var counts = [].filter.call(document.querySelectorAll('.ov-giant, .ov-stats .ov-num'), function (el) {
    return /^(\\D*?)(\\d[\\d,]*(?:\\.\\d+)?)(%|\\s?pts|\\s?points)?$/.test(el.textContent.trim());
  });
  if (counts.length && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        seen.unobserve(e.target);
        var el = e.target, tn = null;
        for (var i = 0; i < el.childNodes.length; i++) if (el.childNodes[i].nodeType === 3 && el.childNodes[i].nodeValue.trim()) { tn = el.childNodes[i]; break; }
        if (!tn) return;
        var m = el.textContent.trim().match(/^(\\D*?)(\\d[\\d,]*(?:\\.\\d+)?)(%|\\s?pts|\\s?points)?$/);
        var pre = m[1], raw = m[2], post = m[3] || '', to = Number(raw.replace(/,/g, '')), dp = (raw.split('.')[1] || '').length, comma = raw.indexOf(',') > -1 || to >= 10000;
        var start = null, ms = 1600;
        function show(v) { tn.nodeValue = pre + (comma ? v.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp }) : v.toFixed(dp)) + post; }
        function frame(t) {
          if (start === null) start = t;
          var k = Math.min(1, (t - start) / ms), eased = 1 - Math.pow(1 - k, 3);
          show(to * eased);
          if (k < 1) requestAnimationFrame(frame); else tn.nodeValue = m[0];
        }
        show(0);
        requestAnimationFrame(frame);
      });
    }, { threshold: 0.4 });
    counts.forEach(function (el) { seen.observe(el); });
  }
  // Bars grow from the left and charts draw left to right, on an easy ease, the first time each
  // comes into view. Without scripts, with reduced motion and in the PDF they are simply there.
  var GROW = '.sbar > span, .sbar2 > span, .ibar > span, .meter > span, .div .pos > span, .div .neg > span, .div .one > span, .stack, .ov-goal-bar > span, .tchart svg, .ov-chart svg';
  var grow = document.querySelectorAll(GROW);
  if (grow.length && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('grow-in');
    var groups = new Map();
    [].forEach.call(grow, function (el) {
      // Watched by the list or chart it sits in, so a bar at nothing wide still counts as in view.
      var root = el.closest('ul, ol, table, figure, .ov-chart, .dist, section') || el.parentElement;
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push(el);
    });
    var gi = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        gi.unobserve(e.target);
        (groups.get(e.target) || []).forEach(function (el, i) {
          el.style.transitionDelay = Math.min(i * 60, 600) + 'ms';
          el.classList.add('grown');
        });
      });
    }, { threshold: 0.15 });
    groups.forEach(function (list, root) { gi.observe(root); });
  }
  // Runs in progress: a strip on the client's tabs, or the cards on the Runs pages, a line or card per engine. Each step asks the
  // server to work on the next run in turn and returns all of them; the page reloads when all finish.
  [].forEach.call(document.querySelectorAll('.run-strip[data-brand], .run-cards[data-brand]'), function (strip) {
    var ids = [].map.call(strip.querySelectorAll('[data-run]'), function (e) { return e.getAttribute('data-run'); });
    if (!ids.length) return;
    var turn = 0, busy = false, timer;
    function step() {
      if (busy || document.hidden) return;
      busy = true;
      post({ action: 'runs-step', token: strip.getAttribute('data-brand'), ids: ids.join(','), turn: turn++ }).then(function (r) {
        busy = false;
        if (!r.ok || !r.runs) return;
        var going = 0;
        r.runs.forEach(function (g) {
          if (g.status === 'running') going++;
          document.querySelectorAll('[data-run="' + g.id + '"]').forEach(function (el) {
            var m = el.querySelector('.run-meter > span, .meter > span'); if (m) m.style.width = g.percent + '%';
            var pb = el.querySelector('[role=progressbar]'); if (pb) pb.setAttribute('aria-valuenow', g.percent);
            var c = el.querySelector('[data-count]'); if (c) c.textContent = g.count;
            var l = el.querySelector('[data-left]'); if (l) l.textContent = g.left;
            var t = el.querySelector('[data-text]'); if (t) t.textContent = g.label;
          });
        });
        if (!going) { clearInterval(timer); setTimeout(function () { location.reload(); }, 800); }
      });
    }
    timer = setInterval(step, 8000);
    setTimeout(step, 1500);
  });
  // Questions about the report (chat.js): at the private link they post to the link; in the
  // preview they go through the admin actions.
  // The box is added after the page script, so it starts once the page has loaded.
  function startAsk() {
    var ask = document.getElementById('ask');
    if (!ask) return;
    var open = ask.querySelector('.ask-open'), panel = ask.querySelector('.ask-panel'), body = ask.querySelector('.ask-body'), log = ask.querySelector('.ask-log');
    var hello = ask.querySelector('.ask-hello'), q = ask.querySelector('textarea'), sendBtn = ask.querySelector('.ask-send'), fresh = ask.querySelector('.ask-new'), left = ask.querySelector('.ask-left');
    var target = ask.getAttribute('data-post'), key = 'ask:' + target, busy = false;
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The chat so far, kept for this visit (each tab its own), so moving between pages keeps it.
    var turns = [];
    try { turns = JSON.parse(sessionStorage.getItem(key) || '[]') || []; } catch (e) { turns = []; }
    function save() { try { sessionStorage.setItem(key, JSON.stringify(turns.slice(-20))); } catch (e) {} }
    function show(on) {
      panel.hidden = !on; open.setAttribute('aria-expanded', String(on));
      if (on) { toEnd(); if (window.matchMedia('(hover: hover)').matches) q.focus(); } else open.focus();
    }
    function toEnd() { body.scrollTop = body.scrollHeight; }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
    function chrome() { hello.hidden = turns.length > 0 || log.children.length > 0; fresh.hidden = !turns.length; }
    function grow() { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 120) + 'px'; sendBtn.disabled = busy || !q.value.trim(); }
    function clearMore() { log.querySelectorAll('.more .ask-chip').forEach(function (c) { c.remove(); }); }
    // Links to the page behind the answer, and questions to ask next.
    function more(t) {
      var links = t.links || [], next = t.follow_ups || [];
      if (!links.length && !next.length) return;
      var box = el('div', 'more');
      links.forEach(function (l) { var a = el('a', null, l.label + ' →'); a.href = l.href; box.appendChild(a); });
      next.forEach(function (n) { var c = el('button', 'ask-chip', n); c.type = 'button'; box.appendChild(c); });
      log.appendChild(box);
    }
    // The answer appears a few words at a time (all at once with reduced motion); a screen reader
    // gets it whole.
    function reveal(p, text, done) {
      var words = text.split(' ');
      if (calm || words.length < 4) { p.textContent = text; done(); return; }
      var shown = el('span', 'say'); shown.setAttribute('aria-hidden', 'true');
      var whole = el('span', 'sr', text);
      p.textContent = ''; p.appendChild(shown); p.appendChild(whole);
      var i = 0, step = Math.max(1, Math.ceil(words.length / 40));
      (function tick() {
        i = Math.min(words.length, i + step);
        shown.textContent = words.slice(0, i).join(' ');
        toEnd();
        if (i < words.length) setTimeout(tick, 22); else { p.textContent = text; done(); }
      })();
    }
    function draw(t) {
      log.appendChild(el('p', 'q', t.q));
      log.appendChild(el('p', 'a', t.a));
      more(t);
    }
    turns.forEach(draw); clearMore(); if (turns.length) more(turns[turns.length - 1]); chrome();
    function send(text) {
      text = String(text || q.value).trim();
      if (!text || busy) return;
      busy = true; clearMore();
      log.appendChild(el('p', 'q', text)); q.value = ''; grow(); chrome();
      var a = el('p', 'a thinking'); a.innerHTML = '<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="st" role="status">Reading the report</span>';
      log.appendChild(a); toEnd();
      var slow = setTimeout(function () { var st = a.querySelector('.st'); if (st) st.textContent = 'Checking the numbers'; }, 3500);
      var history = turns.slice(-3).map(function (t) { return { q: t.q, a: t.a }; });
      var req = target.indexOf('preview:') === 0
        ? post({ action: 'ask', token: target.slice(8), fields: { question: text, history: history } })
        : fetch(target, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: text, history: history }) }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: 'Could not reach the server. Check your connection and try again.' }; });
      req.then(function (r) {
        clearTimeout(slow);
        a.className = 'a';
        a.innerHTML = '';
        if (!r || !r.ok) {
          a.classList.add('err');
          a.appendChild(el('span', null, (r && r.error) || 'Something went wrong.'));
          var again = el('button', 'retry', 'Try again'); again.type = 'button';
          again.addEventListener('click', function () { a.previousElementSibling.remove(); a.remove(); send(text); });
          a.appendChild(document.createElement('br')); a.appendChild(again);
          busy = false; grow(); toEnd(); return;
        }
        if (r.left != null && left) left.textContent = String(r.left);
        var t = { q: text, a: r.answer, follow_ups: r.follow_ups || [], links: r.links || [] };
        turns.push(t); save();
        reveal(a, r.answer, function () { more(t); busy = false; grow(); chrome(); toEnd(); });
      });
    }
    open.addEventListener('click', function () { show(panel.hidden); });
    ask.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { e.preventDefault(); show(false); } });
    sendBtn.addEventListener('click', function () { send(); });
    q.addEventListener('input', grow);
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    // A suggested question (a starter or a follow-up) is asked as soon as it's pressed.
    ask.addEventListener('click', function (e) { var c = e.target.closest && e.target.closest('.ask-chip'); if (c) send(c.textContent); });
    fresh.addEventListener('click', function () { turns = []; save(); log.innerHTML = ''; chrome(); q.focus(); });
    grow();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startAsk); else startAsk();
})();
`;

const CSS = ADMIN_CSS + DASH_CSS + DASH_STYLES + PAGE_CSS + GA4_CSS + COMPETITOR_CSS + CLARITY_CSS + SITE_CSS + FUNNEL_CSS + TONE_CSS + QA_CSS + CLIENT_CSS + WALK_CSS + ASK_CSS + INFO_CSS + DATES_CSS + RUNS_CSS + DESCRIBED_CSS + NAV_CSS + GAPS_CSS;

// The QA tool is added on the way out to every page Anthony opens (index.js withQa).
// Every page uses the site look at full width. The brand pages lay out their own sections; the
// rest (clients, all runs, settings, samples, sign in) are plain pages with the page margin.
export function insightsShell({ base, title, body, bar = '', bodyClass = 'site plain', script = '' }) {
  return shell({ title, base, body, css: CSS, script: ADMIN_SCRIPT + INSIGHTS_SCRIPT + script, bar, bodyClass });
}

const tools = (extra = '') => `<div class="tools">
    <div><a class="ghost" href="/admin/runs/">Runs</a><a class="ghost" href="/admin/samples/">Samples</a><a class="ghost" href="/admin/qa/">QA notes</a><a class="ghost" href="/admin/gaps/">Content gaps</a>${extra}</div>
    <button type="button" class="ghost" id="logout">Log out</button>
  </div>`;

export function loginPage({ base, to }) {
  const body = `
  ${masthead('Insights', 'Admin')}
  <h1>${eyebrow('Anthony is Freelance')}Insights</h1>
  <div class="login">
    <p>A login code goes to <b>${esc(to)}</b>.</p>
    <button type="button" class="btn" id="send-code">Email me a code</button>
    <div id="code-step" hidden>
      <input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" aria-label="Login code">
      <p style="margin-top:12px"><button type="button" class="btn" id="verify">Log in</button></p>
    </div>
    <div id="msg" class="status" role="status" hidden></div>
  </div>`;
  return insightsShell({ base, title: 'Insights admin', body });
}

// The start screen: Anthony's own. Each client, with the way into its client view (what the client
// sees, read-only), its admin tabs and its settings.
export function brandsPage({ base, brands, sample = false, notes = '' }) {
  const rows = brands
    .map((b) => {
      const admin = b.href || `/admin/brands/${b.slug}/overview/`;
      return `<div class="adm-row">
      <div class="c-name"><a href="${esc(admin)}"><b>${esc(b.name)}</b></a><span>${esc((b.match_domains || []).join(', '))}</span></div>
      <div class="c-meta">${b.last_run ? `Last run ${esc(fmtDateTime(b.last_run))}` : 'No runs yet'}<span>${esc(scheduleLine(b))} · ${b.prompt_count} prompts</span></div>
      <div class="c-act"><a class="ghost small primary" href="${esc(admin)}">Open</a>${sample ? '' : `<a class="ghost small" href="/admin/brands/${esc(b.slug)}/export/" download>Download</a>`}</div>
    </div>`;
    })
    .join('');
  const body = `
  ${masthead('Insights', 'Admin')}
  <h1>${eyebrow('Anthony is Freelance')}Clients</h1>
  ${notes}
  <p class="sec-note">Open shows a client's pages exactly as they see them; their Runs, Edit and Settings are under Admin in the menu. Download gives everything for one client as one file, for keeping or for Claude to read; Download everything does every client.</p>
  <div class="adm brand-list"><div>${rows || '<p class="empty">No clients yet. Add the first one.</p>'}</div></div>
  <p class="btn-row"><a class="ghost primary" href="${sample ? '#' : '/admin/brands/new/'}">Add a client</a>${sample ? '' : '<a class="ghost" href="/admin/export/" download>Download everything</a>'}</p>
  ${sample ? '' : tools()}`;
  return insightsShell({ base, title: 'Insights: clients', body });
}

// Every client's runs, audits and Clarity in one list (runs.js runsSection for each).
export function runsPage({ base, notes = '', blocks = [] }) {
  const body = `
  ${masthead('Insights', 'Admin')}
  <h1>${eyebrow('Anthony is Freelance')}Runs</h1>
  <p class="sec-note">Every client's AI assistants, GA4 audit and Clarity. Runs going now show a bar and finish on their own, with or without this page open. The weekly runs start on their own.</p>
  ${notes}
  ${blocks.join('') || '<p class="empty">No clients yet.</p>'}
  ${tools()}`;
  return insightsShell({ base, title: 'Insights: runs', body, bar: topBar(backLink('/admin/', 'Clients')) });
}

// The prompt list editor and the questions people really ask, on the Prompts page.
export function promptListSection({ brand, prompts = [], real = null }) {
  const token = brand.slug;
  return `<section class="sec full" id="list"><h2>Prompt list</h2>
    ${prompts.length ? '' : '<p class="sec-note"><b>Nothing tracked yet.</b> Tick the ideas above and press Use this list, or type your own here.</p>'}
    <p class="sec-note">Paste or edit the list in groups. A group line is a capital letter and a full stop, then its name ("A. Recommendation, no modifier"). Each prompt is numbered. Groups A and B are compared on the dashboard. Prompts keep their history while their wording stays the same.</p>
    <form class="form" data-save="prompts-save" data-token="${esc(token)}">
      <label class="wide"><span>${prompts.length} prompts</span><textarea class="tall" name="list" maxlength="40000" spellcheck="false" placeholder="A. Recommendation, no modifier&#10;1. Who is the best … in the UK?&#10;&#10;B. Same question with freelance or independent&#10;2. Best freelance … UK">${esc(formatPromptList(brand.groups || {}, prompts))}</textarea></label>
      <div class="wide"><button type="submit" class="btn">Save prompt list</button></div>
      <p class="status wide" role="status" hidden></p>
    </form></section>${realQuestions(real, prompts)}`;
}

const field = (label, input, { wide = false, hint = '' } = {}) => `<label${wide ? ' class="wide"' : ''}><span>${esc(label)}</span>${input}${hint ? `<small>${esc(hint)}</small>` : ''}</label>`;
const lines = (list) => esc((list || []).join('\n'));

// Questions people really ask: whole questions from Search Console, and the searches the assistants
// ran themselves. Ideas for the prompt list, each marked when it is already there.
function realQuestions(real, prompts) {
  if (!real || (!real.google.length && !real.ai.length)) return '';
  const key = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, '').replace(/\s+/g, ' ').trim();
  const have = new Set(prompts.map((p) => key(p.text)));
  const table = (head, list, cell) => `<div class="table-wrap"><table><thead><tr><th>${head[0]}</th><th class="r">${head[1]}</th><th></th></tr></thead><tbody>${list.map((r) => `<tr><td>${esc(r.query)}</td><td class="r">${cell(r)}</td><td>${have.has(key(r.query)) ? '<span class="pill own">In your list</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`;
  return `<section class="sec full" id="real"><h2>Questions people really ask</h2>
    <p class="sec-note">Nobody outside the AI companies sees the real prompts. These are the two nearest things you own. Copy any that fit into the prompt list above.</p>
    ${real.google.length ? `<h3 class="sub-h">Asked on Google, in full</h3><p class="sec-note">From the latest audit: UK searches of six words or more, or a whole question, that showed the site. Google counts its AI Mode here too.</p>${table(['Search', 'Times shown'], real.google, (r) => Number(r.impressions).toLocaleString('en-GB'))}` : ''}
    ${real.ai.length ? `<h3 class="sub-h">What the assistants searched for</h3><p class="sec-note">The web searches the assistants ran most while answering your prompts, from each one's latest run.</p>${table(['Search', 'Answers'], real.ai, (r) => r.answers)}` : ''}
  </section>`;
}

export function brandSettings({ base, brand, prompts = [], isNew = false, sample = false, back = null, questions = null, work = [], today = '', real = null }) {
  const b = brand || { name: '', slug: '', match_names: [], match_domains: [], facts: '', flags: [], launch_date: '', ga4_property: '', gsc_site: '', ga4_goal: '', enquiry_value: 0, clarity_project: '', shopify_domain: '', cover_url: '', ignore_list: '', uk_only: 0, asks_per_week: 3, run_weekday: 1, run_every: 2, active: 0, groups: {}, buyers: [] };
  const flagText = (b.flags || []).map((f) => `${f.label}${f.description ? `: ${f.description}` : ''}`).join('\n');
  const token = isNew ? '' : b.slug;
  // A new client needs only its website. The name comes from the site when left empty, and the rest
  // (facts, buyers, GA4, schedule) waits in Settings until it's wanted.
  const settings = isNew ? `<form class="form" data-save="brand-add" data-token="">
    ${field('Website', '<input name="website" required maxlength="200" placeholder="example.co.uk" autocomplete="off">', { hint: 'The address is enough. Answers that name it or link to it count.' })}
    ${field('Name', '<input name="name" maxlength="120" placeholder="Taken from the website">', { hint: 'Optional. The business or person to look for in answers.' })}
    <p class="sec-note wide">Everything else (the facts note, who buys, Google Analytics, how often it runs) is in Settings, whenever you want it. Nothing runs until you press Run.</p>
    <div class="wide"><button type="submit" class="btn">Add client</button></div>
    <p class="status wide" role="status" hidden></p>
  </form>` : `<form class="form" data-save="${isNew ? 'brand-add' : 'brand-save'}" data-token="${esc(token)}">
    ${field('Brand name', `<input name="name" required maxlength="120" value="${esc(b.name)}">`)}
    ${isNew ? field('Short name for links', `<input name="slug" maxlength="40" pattern="[a-z0-9-]+" placeholder="for-example-this" value="">`, { hint: 'Lower case letters, numbers and hyphens. Made from the name if left empty.' }) : field('Short name for links', `<input value="${esc(b.slug)}" disabled>`)}
    ${field('Names to look for', `<textarea name="match_names" maxlength="2000">${lines(b.match_names)}</textarea>`, { hint: 'One per line, for example the business name and the founder. The brand name is always included. Case does not matter.' })}
    ${field('Domains to look for', `<textarea name="match_domains" maxlength="2000">${lines(b.match_domains)}</textarea>`, { hint: 'One per line, for example example.co.uk. Subdomains count too.' })}
    ${field('Facts note', `<textarea name="facts" maxlength="4000">${esc(b.facts)}</textarea>`, { wide: true, hint: 'A few lines the scorer checks answers against for wrong facts: what the brand does and doesn\'t do, prices, current page addresses.' })}
    ${field('Who buys from you', `<textarea name="buyers" maxlength="500" placeholder="trade buyers&#10;gift buyers">${lines(b.buyers)}</textarea>`, { wide: true, hint: 'Up to five customer groups, one per line, the most important first. Find prompts words its full questions for them, and Pick the best takes their topics before the most searched. Leave empty to go by search numbers alone.' })}
    ${field('Leave out of the advice', `<textarea name="ignore_list" maxlength="4000" placeholder="bliss web design&#10;competitor-agency.co.uk">${esc(b.ignore_list || '')}</textarea>`, { wide: true, hint: 'One per line: Google searches that aren\'t about this business, and sites that will never list it (a competitor\'s own site, an agency). They stay in the detail but never become a next step or a headline.' })}
    ${field('Framing flags', `<textarea name="flags" maxlength="4000">${esc(flagText)}</textarea>`, { wide: true, hint: 'One per line, as "Label: what to look for". For example "Price steering: points the reader to cheaper options".' })}
    ${field('Launch date', `<input name="launch_date" type="date" value="${esc(b.launch_date || '')}">`, { hint: 'Optional. Marked on every chart.' })}
    ${field('GA4 started counting differently on', `<input name="counting_on" type="date" value="${esc(b.counting?.on || '')}">`, { hint: 'Optional. The day a new site, a cookie banner or a new tag changed what Google Analytics counts. Visits and enquiries aren\'t compared across it, and the report says why.' })}
    ${field('What changed', `<input name="counting_what" maxlength="300" placeholder="The new site went live, with Google Analytics behind the cookie banner" value="${esc(b.counting?.what || '')}">`, { hint: 'One line, shown to the client beside the numbers.' })}
    ${field('GA4 property', `<input name="ga4_property" inputmode="numeric" maxlength="20" value="${esc(b.ga4_property || '')}">`, { hint: 'Optional. The property number, for the GA4 audit.' })}
    ${field('Search Console property', `<input name="gsc_site" maxlength="200" placeholder="sc-domain:example.com" value="${esc(b.gsc_site || '')}">`, { hint: 'Optional. A domain property (sc-domain:example.com) or a URL prefix (https://www.example.com/). Read alongside GA4.' })}
    ${field('Cover image', `<input name="cover_url" type="url" maxlength="1000" placeholder="https://" value="${esc(b.cover_url || '')}">`, { hint: 'Optional. A lifestyle image from the brand\'s own site for the Overview. Left empty, the image the homepage shares is used.' })}
    ${field('Shopify store', `<input name="shopify_domain" maxlength="120" placeholder="name.myshopify.com" value="${esc(b.shopify_domain || '')}">`, { hint: `Optional, for shops: the store's own address (name.myshopify.com), so the Visits page can count orders from AI assistants from Shopify's records. To connect: in your Shopify Dev Dashboard, make an app for this client with the read_orders scope, App URL https://insights.anthonyis.uk/shopify/ and redirect URL https://insights.anthonyis.uk/shopify/callback, and Custom distribution to this store. Add its Client ID and Client Secret in Cloudflare as secrets${isNew ? ' named after the brand (shown here once it is saved)' : ` named ${shopifySecrets(b.slug).id} and ${shopifySecrets(b.slug).secret}`}, then open the app's install link and press Install (or send the link to the client).` })}
    ${field('Clarity project id', `<input name="clarity_project" maxlength="40" pattern="[A-Za-z0-9]+" value="${esc(b.clarity_project || '')}">`, { hint: `Optional, for links into Clarity: the code in the project's address (clarity.microsoft.com/projects/view/<this>/). The Clarity token goes in Cloudflare as a secret${isNew ? ' named after the brand (shown here once it is saved)' : ` named ${claritySecret(b.slug)}`}.` })}
    ${field('Shop or service', `<input name="ga4_goal" maxlength="40" placeholder="Worked out by the audit" value="${esc(b.ga4_goal || '')}">`, { hint: 'Leave empty: the audit works it out from GA4. Purchases mean a shop; otherwise the key event the site records (a form sent) means a service, counted as enquiries. Only fill this in to override it: "purchase" for a shop, or the event to count as an enquiry, such as generate_lead.' })}
    ${field('What an enquiry is worth (£)', `<input name="enquiry_value" inputmode="numeric" maxlength="7" placeholder="Not set" value="${b.enquiry_value ? esc(String(b.enquiry_value)) : ''}">`, { hint: 'Services only, and only if the client has told you. Whole pounds. When set, the report says what the enquiries from search and AI are worth at this value. Leave empty to show no value.' })}
    ${field('How often it runs', `<select name="run_every">${EVERY.map(([n, l]) => `<option value="${n}"${(Number(b.active) ? Number(b.run_every) || 2 : 0) === n ? ' selected' : ''}>${l}</option>`).join('')}</select>`, { hint: 'Each run asks every prompt in every assistant, so it costs the same each time. A baseline only needs Run everything once.' })}
    ${field('Run day', `<select name="run_weekday">${WEEKDAYS.map((d, i) => `<option value="${i}"${Number(b.run_weekday) === i ? ' selected' : ''}>${d}</option>`).join('')}</select>`, { hint: 'The run starts from 6am UK time that day.' })}
    ${field('Times each prompt is asked a run', `<input name="asks_per_week" type="number" min="1" max="10" value="${Number(b.asks_per_week) || 3}">`)}
    <label class="check wide"><input type="checkbox" name="uk_only"${b.uk_only ? ' checked' : ''}> <span>GA4: UK visitors only</span></label>
    ${isNew ? '' : `<fieldset class="wide client-tabs"><legend>The client sees</legend>
      <p class="sec-note">The Overview always shows. Each other tab shows once there is data behind it, unless it's switched off here.</p>
      ${SWITCHABLE.map(([k, l]) => `<label class="check"><input type="checkbox" name="show_${k}"${hiddenOf(b).includes(k) ? '' : ' checked'}> <span>${esc(k === 'visits' ? 'Visits and orders (or enquiries)' : l)}</span></label>`).join('')}
    </fieldset>`}
    <div class="wide"><button type="submit" class="btn">${isNew ? 'Add brand' : 'Save settings'}</button></div>
    <p class="status wide" role="status" hidden></p>
  </form>`;
  const promptForm = isNew
    ? ''
    : `<section class="sec full"><h2>Prompt list</h2><p class="sec-note">${prompts.length} prompts. Find, edit and add prompts on the <a href="/admin/brands/${esc(b.slug)}/prompts/">Prompts page</a>.</p></section>`;
  const body = `
  ${masthead('Insights', isNew ? 'New brand' : b.name)}
  <h1>${eyebrow(isNew ? 'Add a client' : 'Settings')}${esc(isNew ? 'New client' : b.name)}</h1>
  <section class="sec full"><h2>${isNew ? 'Website' : 'Brand'}</h2>${settings}</section>
  ${promptForm}
  ${isNew || sample ? '' : workSettings(b, work, today)}
  ${isNew || sample ? '' : `<section class="sec full" id="client-link"><h2>Client link</h2>
    ${b.client_token
      ? `<p class="sec-note">${esc(b.name)} opens this to see their report: the same pages you see, read-only, with no login. Anyone with the link can open it, so send it only to them.</p>
        <p><input class="link-box" readonly value="${esc(`${base}/c/${b.client_token}/`)}" aria-label="The client link"></p>
        <p class="btn-row"><a class="ghost" href="/c/${esc(b.client_token)}/" target="_blank" rel="noopener">Open it</a><button type="button" class="ghost" data-action="client-link" data-token="${esc(b.slug)}" data-label="Make a new link" data-confirm="Make a new link? The old one stops working straight away." data-wait="Making it…">Make a new link</button><button type="button" class="ghost" data-action="client-link-off" data-token="${esc(b.slug)}" data-label="Switch it off" data-confirm="Switch the link off? It stops working straight away." data-wait="Switching off…">Switch it off</button></p>`
      : `<p class="sec-note">A private link that opens ${esc(b.name)}'s report with no login: the same pages you see, read-only. Make it when the report is ready to share.</p>
        <p><button type="button" class="ghost primary" data-action="client-link" data-token="${esc(b.slug)}" data-label="Make the client link" data-wait="Making it…">Make the client link</button></p>`}
  </section>
  ${questions ? `<section class="sec full" id="questions"><h2>Client questions</h2>
    <p class="sec-note">What the client asked through "Ask about this report", and the answer they got. ${questions.left} of ${questions.monthly} left this month. Your own questions from View as client are marked and don't count.</p>
    ${questions.list.length ? `<div class="adm brand-list"><div>${questions.list.map((q) => `<div class="adm-row qa-row"><div class="c-name"><b>${esc(q.question)}</b><span>${esc(q.answer)}</span></div><div class="c-meta">${esc(fmtDateTime(q.asked_at))}<span>${q.source === 'preview' ? 'Your preview' : 'Client'}${q.answerable ? '' : ', not answered from the report'}${q.note ? ` (${esc(q.note)})` : ''}</span></div></div>`).join('')}</div></div>` : '<p class="empty">No questions yet.</p>'}
  </section>` : ''}
  <section class="sec full"><h2>Download</h2>
    <p class="sec-note">One file with everything insights holds for ${esc(b.name)}: settings, prompts, every run with each answer in full and its score, the GA4 audits, Clarity, competitors and QA notes. Screenshots are left out. Attach it to a chat with Claude to go through it.</p>
    <p><a class="ghost" href="/admin/brands/${esc(b.slug)}/export/" download>Download everything for ${esc(b.name)}</a></p>
  </section>`}
  ${sample ? '' : tools()}`;
  const bar = topBar(backLink(back || (isNew ? '/admin/' : `/admin/brands/${b.slug}/`), isNew ? 'Clients' : b.name));
  return insightsShell({ base, title: isNew ? 'New brand' : `${b.name}: settings`, body, bar });
}

// theme 'site': the anthonyis.uk look (dark, see SITE_CSS in overview.js), with the page's own
// heading in place of the brand name; tabs move over to it one at a time.
// While runs are going: a line per engine with a bar, the count and roughly how long is left.
export function runStrip(brand, runs = []) {
  if (!runs.length) return '';
  const lines = runs.map((g) => `<div class="run-line" data-run="${g.id}">
      <span class="run-name">${esc(engineName(g.engine))}</span>
      <span class="run-meter" role="progressbar" aria-label="${esc(engineName(g.engine))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${g.percent}"><span style="width:${g.percent}%"></span></span>
      <span class="run-count" data-count>${esc(g.count)}</span>
      <span class="run-left" data-left>${esc(g.left)}</span>
    </div>`).join('');
  return `<section class="run-strip" data-brand="${esc(brand.slug)}" aria-live="polite">
    <p class="run-strip-h">Run in progress</p>
    ${lines}
    <p class="note">These finish on their own, all assistants at once, about 6 to 8 answers a minute each. You can close the page.</p>
  </section>`;
}

// engines: the AI assistants with a page here (Found in AI's second row); engine: the one shown.
export function brandShell({ base, brand, active, content, sample = false, href, settingsHref, theme = 'site', runs = [], aside = '', footer = '', engines = ['chatgpt'], engine = 'chatgpt' }) {
  const link = href || ((k) => `/admin/brands/${brand.slug}/${k ? `${k}/` : ''}`);
  const nav = navParts(sections(brand, { engines }), pageKey(active, engine), {
    label: brand.name,
    href: (p) => (p.key === 'settings' ? settingsHref || `/admin/brands/${brand.slug}/settings/` : p.engine ? `${link('')}${p.engine === 'chatgpt' ? '' : `?engine=${p.engine}`}` : link(p.key)),
  });
  const body = `
  ${masthead('Insights', brand.name)}
  ${theme === 'site' ? '' : `<h1>${eyebrow(TABS.find(([k]) => k === active)?.[1] || 'Brand')}${esc(brand.name)}</h1>`}
  ${aside ? `<div class="tabs-row">${nav.top}<div class="aside">${aside}</div></div>` : nav.top}
  <script>(function () { var n = document.querySelector('.doc-tabs'), a = n && n.querySelector('a[aria-current]'); if (a && n.scrollWidth > n.clientWidth) n.scrollLeft = Math.max(0, a.getBoundingClientRect().left - n.getBoundingClientRect().left + n.scrollLeft - 24); })();</script>
  ${nav.sheet}
  ${nav.sub}
  <script>(function () { var r = document.querySelector('.sheet > .tabs-row'), s = document.querySelector('.sheet > .sub-tabs'), d = document.documentElement; function f() { var h = r ? r.offsetHeight : 0; d.style.setProperty('--nav-h', h + 'px'); d.style.setProperty('--stick', h + (s && !s.hidden ? s.offsetHeight : 0) + 'px'); } f(); addEventListener('resize', f); })();</script>
  ${runStrip(brand, runs)}
  ${content}
  ${infoPanels(content, brand)}
  ${sample ? '' : tools(`<a class="ghost" href="${esc(settingsHref || `/admin/brands/${brand.slug}/settings/`)}">Brand settings and prompts</a>`)}
  ${footer}`;
  const adminLinks = sample ? [] : [['client/report.pdf', 'Download PDF'], ['runs/', 'Runs'], ['prompts/', 'Prompts'], ['edit/', 'Edit'], ['reports/', 'Reports'], ['pictures/', 'Pictures'], ['pack/', 'Pack'], ['schedule/', 'Schedule']].map(([k, l]) => [`/admin/brands/${brand.slug}/${k}`, l, active === k.replace('/', '')]);
  adminLinks.push([settingsHref || `/admin/brands/${brand.slug}/settings/`, 'Settings', active === 'settings']);
  // On a phone the links fold into one Admin button at the top, always in reach.
  const bar = topBar(`${backLink(sample ? '/admin/samples/' : '/admin/', sample ? 'Samples' : 'Clients')}<span class="grow"></span>${adminLinks.map(([h, l, on]) => `<a class="adm-link" href="${esc(h)}"${on ? ' aria-current="page"' : ''}>${l}</a>`).join('')}<button type="button" class="adm-btn" popovertarget="adm-menu">Admin</button>
    <div class="adm-menu" id="adm-menu" popover aria-label="Admin"><div class="menu-top"><p>Admin</p><button type="button" popovertarget="adm-menu" popovertargetaction="hide">Close</button></div><ul>${adminLinks.map(([h, l, on]) => `<li><a href="${esc(h)}"${on ? ' aria-current="page"' : ''}>${l}</a></li>`).join('')}</ul></div>`);
  return insightsShell({ base, title: `${brand.name}: insights`, body, bar, bodyClass: theme });
}

// The three tabs that fill up in later phases.
export function placeholderTab(kind, brand) {
  if (kind === 'reports') {
    return `<div class="placeholder"><p>Reports arrive in phase 2: any run or comparison as an A4 sheet at a private link, with a PDF. Drafts, approved and sent reports will be listed here, each with a Withdraw button.</p></div>`;
  }
  return '';
}

export function scheduleTab(brand, { nextRun }) {
  return `<section class="sec full"><h2>Scheduled run</h2>
    <table class="kv"><tbody>
      <tr><th>Status</th><td>${brand.active ? 'On' : 'Off: runs only when you press Run (change it in Settings)'}</td></tr>
      ${brand.active ? `<tr><th>When</th><td>${esc(scheduleLine(brand))}, from 6am UK time</td></tr>` : ''}
      <tr><th>Each prompt asked</th><td>${Number(brand.asks_per_week) || 3} times</td></tr>
      ${brand.active && nextRun ? `<tr><th>Next run</th><td>${esc(fmtDate(nextRun, 'long'))}</td></tr>` : ''}
    </tbody></table>
    <p class="note">Dated runs with draft reports (a baseline, then 30 and 90 days after launch) arrive in phase 4.</p>
  </section>`;
}
