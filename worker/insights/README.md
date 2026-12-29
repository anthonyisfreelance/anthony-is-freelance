# Insights

Anthony's private platform on its own subdomain, `insights.anthonyis.uk` (a custom domain on the site
worker). It tracks how AI engines talk about a brand, and later audits GA4 properties and turns
results into before-and-after reports. Only Anthony logs in. Nothing reaches a client until he
approves it.

The subdomain shares the site's files, so a page of the site asked for here (`/about/`) 301s to
the same page on anthonyis.uk (`toSite` in `worker/index.js`); only the paths below are served here.

Built so far: phase 1, the AI visibility tracker, phase 2, reports, and phase 3, the GA4 audit with
Search Console. Phase 4 adds client brands and scheduled dates.

## How it fits together

- **Pages** are rendered by the site worker (`worker/insights/`), a sibling of the client documents
  (`worker/docs/`). They reuse the docs login, security headers, rate limits, styles and email
  layout, so the two look and behave the same. `index.js` routes and handles actions, `pages.js`
  draws the admin pages, `dashboard.js` the AI visibility tab and the answer page.
- **Data** lives in Cloudflare D1, in the `insights` database (`INSIGHTS_DB`), not in this public repo.
  The worker creates and upgrades its own tables on first use (`db.js`): a schema version row says
  which steps have run, so there are no migration commands. Tables: `brands`, `prompts`, `runs`,
  `answers`, `scores`, `shots`, `reports`, `audits`. The schedule table arrives with phase 4.
- **The repo is public.** Brands, prompt lists, facts notes and results are entered in the admin and
  live only in the database. The only brand in code is the made-up one on the samples page.
- **Brands** have a name, the names and domains to look for in answers, a facts note, framing flags
  (label and what to look for), a launch date, a GA4 property, a Search Console property, the GA4
lead event (empty for a shop), a UK-only switch, how many times each
  prompt is asked a week (default 3) and the weekday of the weekly run.
- **Prompt lists** are pasted or edited as plain text in groups (`prompts.js`): a group line is a
  capital letter, a full stop and its name ("A. Recommendation, no modifier"), and each prompt is
  numbered. Groups A and B are compared on the dashboard. A prompt keeps its history while its
  wording stays the same; removed prompts are switched off, not deleted.
- **The engine** (`engine.js`) is one small interface: ask a prompt for a country, get back the
  text, cited links, number of searches, token counts and the model. Phase 1 has ChatGPT: the OpenAI
  Responses API with the `web_search` tool, location set to the UK, the prompt sent alone with no
  system prompt. Cited links are the `url_citation` annotations, with tracking parameters such as
  `utm_source=openai` stripped. `store: false`, so OpenAI doesn't keep the answers. The model that
  actually answered is saved on every answer.
- **Scoring** (`score.js`) has two layers, both saved per answer with a scorer version. By rule: is
  the brand named (its names, ignoring case, whole words), is its domain cited, which domains and
  pages are cited. By model: a second, cheaper call with a strict JSON schema returns the businesses
  and people recommended, in order, and each framing flag with a short quote as evidence. The facts
  note is passed in for wrong facts. If the model step fails, the rule layer is kept and the model
  step is retried. **Re-score this run** scores saved text again without asking the engine.
- **The runner** (`runner.js`) is a job queue in D1. Starting a run inserts one pending answer per
  prompt per attempt. A cron every minute takes a small batch (`INSIGHTS_BATCH`, default 4), asks,
  saves and scores, and starts each brand's weekly run on its weekday from 6am UK time, once per ISO
  week. **Run** on the Runs page queues that assistant's run and asks the first batch straight away
  (**Run everything** starts them all, and runs the GA4 audit of the last 90 days against the 90
  before and saves today's Clarity snapshot, so one click makes one whole issue; the weekly run does
  the same). Every page then shows the same issue date: the day of the ChatGPT run, chosen in the
  dates menu top right, with each page reading the newest data on or before it. While a Runs page is
  open it asks for the next batch every 8 seconds (`runs-step`, taking each engine's run in turn)
  and shows a strip at the top with a bar per engine, the count and roughly how long is left (from
  the pace so far, settling after the first three answers), so a 90-answer run takes
  roughly 10 to 15 minutes watched, or about 25 minutes on the cron alone, and a whole issue a little
  over an hour with no page open. Failed answers are retried twice, then marked failed; rate limits
  don't use up a try. An error nothing in the run can get past (no credit, no key, a refused login:
  `EngineError` with `fatal`) fails the rest of that run at once, so it doesn't hold up the
  assistants queued behind it. A run is finished when nothing in it is pending. One that ends with
  fewer than half its answers counted isn't a result: it is marked `failed` (or `cancelled`, when stopped by
  hand) and no page, trend or issue date reads it. An answer counts once it is fully scored (or,
  for Google, when no AI Overview showed): one scored by rule only has no list of who was named,
  so a run scored that way fails too, and Re-score on that run brings it back once the scoring
  model can be reached. The email to Anthony says which of the two it was. The Runs page says what went wrong in each
  assistant's newest run: how many answers failed and the reason given most, and how many were
  scored by rule only (the scoring model couldn't be reached), with Re-score to put that right. **Stop run** cancels what is
  still waiting, and any answer stuck mid-ask for over two minutes (a request cut off before it
  answered; left alone, it is retried after 10 minutes), so the run completes with what it has. With nothing queued, the cron stops after one query.
- **How often** (Settings, `brands.run_every`, step 32): every week, every two weeks (the default),
  every four weeks, or only when Anthony presses Run (`active = 0`). A new client starts on "only
  when I press Run", so a baseline runs once. The scheduled run is due on the weekday when there
  is none this ISO week and none in the last `run_every` weeks less a day (`NOT_RUN` in runner.js).
  Each run asks every prompt in every assistant, so it costs the same each time.
- **The dashboard** shows, for a run: mention rate, average position when named, own site cited,
  the group A against group B gap, the trend across runs (with the launch date marked), a table per
  group, who is named instead (and how often above the brand), the most cited pages and sites, how
  often each framing flag appears, and every answer, filterable by group or prompt, with the full
  text one click away. The method note gives the dates, engine, model, answer counts, token use and
  the two limits: API answers can differ a good deal from the ChatGPT app (a sample, not a copy of anyone's screen), and answers vary
  from run to run. Charts are plain SVG drawn by the worker: no chart library, no outside scripts.
- **Where the answers read** (`sources.js`). Every cited site is sorted by what the client can do
  about it: their own, a competitor's own, a directory or review site, a list article, press, a
  retailer or marketplace, a forum, or nothing to do. By rule, a site is a competitor's own when
  its address matches a business named in the same answer, or when the answers give it as the
  website of exactly one business; a short list of well-known sites is sorted too. The rest is
  sorted by AI (`autoSort` in `sources.js`, the scorer model, from each site's address, the page
  cited and the businesses named beside it; `unsure` is left unsorted): the cron sorts each
  client's sites a few minutes after a run finishes (`brands.sources_sorted_at`), and "Sort them
  with AI now" on the Edit page does it at once. The Edit page ("Where the answers read", table
  `sources`, column `who`) says whether each was sorted by rule, by AI or by you; changing one by
  hand makes it yours, and a hand mark beats the AI and the rules. **What to do next** only ever points at sites sorted as somewhere to get listed. A
  competitor's own page is given as the bar for a page of the client's own, never as somewhere to
  get onto, and an unsorted site is left out (with a note only Anthony sees). The wording follows
  the latest audit: a shop is told about collection pages, prices, delivery and reviews; a service
  about case studies and proof.
- **Only Anthony sees why.** `[data-admin]` comes out of every page, his included (the one set of
  pages); `[data-owner]` is kept on his pages and taken out of the client's link and the PDF. Why an
  answer failed, or was scored by rule only, and the notes about unsorted sites are `data-owner`:
  a client reads only "This answer failed." When a run ends failed (`completeRuns` returns the runs
  it closed; a run goes from running to failed once), `notifyFailed` emails Anthony, and only him,
  through Resend: which run, how many answers came back, the reason, and the link to its Runs page.
- **Credit and keys** (`credit.js`). The start screen (only when something is wrong) and the
  all-clients Runs page say which assistant's newest run failed for want of credit or a key, with
  the provider's reason, and when answers were scored by rule only in the last day. DataForSEO's
  balance is read from its API (`/v3/appendix/user_data`, at most every ten minutes) and shown on
  the Runs page, with a warning under $5. OpenAI and Gemini give no balance to an API key, so the
  page points at their own automatic top-up instead. Out of credit is read from the provider's
  words, not its status number (`openaiProblem`, `geminiProblem`): Gemini reports spent credit as
  429, the same as a busy minute.
- **Where to get listed** on the Competitors page, and the Overview's "Get onto" action, use the
  same sorting: only sites sorted as somewhere to get listed, never a competitor's own or an
  unsorted one (a note only Anthony sees says how many are waiting).
- **Question by question.** Under At a glance, each assistant's page lists the questions in three
  bands: Close (named in some of the answers, so the closest to won), Never named and Won, each
  with its count and who is named most on it. Shown when questions are asked more than once.
- **One business, one name.** `nameKey` drops a last word that only says what kind of business it
  is (agency, studio, group, UK), so "Charle" and "Charle Agency" count once per answer; the
  spelling used most is the one shown. Saved competitor sites follow the business across spellings.
- **The real questions.** Nobody outside the AI companies sees real prompts, so the platform keeps
  the two nearest things. (1) Each answer's own web searches: `readResponse` reads them from
  OpenAI's `web_search_call.action` and `readGemini` from `groundingMetadata.webSearchQueries`,
  saved on the answer (`answers.queries`). Each assistant's page lists the ones it ran most, with
  how many answers ran each and how many of those named the brand ("What ChatGPT searched for"),
  and an answer's own page lists its searches. DataForSEO gives none. (2) Whole questions from
  Search Console (`askedOf` in `audit.js`): UK searches of six words or more, or a question of four
  or more, without the brand's name, from the list the audit already reads. Found on Google shows
  the ten most seen ("What people ask in full"). Settings lists both under "Questions people
  really ask", as ideas for the prompt list, each marked when it is already in it.
- **Samples** at `/admin/samples/` (admin only, `samples.js`): every page filled in for a made-up
  brand, Saltwater Supply Co., with six canned weekly runs, plus the two emails. They are drawn by
  the same code as the real pages and never touch the database or OpenAI. The comment tool runs on
  these pages only: its comments are public GitHub issues. Insights comments carry their host, so
  docs and insights each list only their own.
- **The demo** at `/demo/` (no login, `demo` in `samples.js`, `demoPage` in `client.js`): the
  same sample, as a client sees it, for a prospective client. The client's pages only (Overview,
  Found in AI and each assistant, Found on Google, Competitors, Visits, Behaviour, an answer in
  full), with the buttons, forms, admin notes and comment tool taken out, a line saying the business
  and numbers are made up, `noindex`, and its PDF at `/demo/report.pdf`. Nothing real is ever in it.

## Reports (phase 2)

- **What a report is.** Any finished run (a snapshot), or two finished runs side by side (before and
  after), as an A4 sheet at a private link, `/report/<token>/`, with the same sheet as a PDF at
  `/report/<token>/report.pdf`. The token is random (128 bits). Runs are the saved snapshots: every
  run is kept with its date, and a report takes its own copy of the numbers when it is made, so it
  never changes if runs are re-scored later. A draft can take a fresh copy (Refresh the numbers).
- **What it shows.** How many answers name the business and its place by that count, the rates
  for the two main question groups (counting only questions that don't name the business), who is
  named most, the group table, who is named instead, the most
  cited sites and third-party pages, three short excerpts, and the method note with the dates,
  engine, model, answer counts and the two limits. Before and after shows each change and the
  comparison line ("Comparing ChatGPT's answers on … with …, N days apart", with the launch date
  when it falls between). The dashboard's What to do next is not in reports.
- **Recommendations** are Anthony's alone: a box on the report's settings page. Left empty, the
  section is left out. Nothing is ever written into it for him.
- **Making one.** The Reports tab lists the finished runs, each with a Make a report button (a
  snapshot), and a Before and after line: pick two runs, press Compare.
- **Sharing.** A new report is private: it opens only for Anthony, logged in. Share the link turns
  it on for anyone who has it; Turn sharing off turns it off at once (whoever has the link is told
  the report was withdrawn).
- **Sending by email** is switched off, and its fields are hidden, until `INSIGHTS_REPORT_EMAIL` is
  `approved`. Then a report's page gets a Send by email section: two presses ("Send to
  name@client?"), the PDF saved to Drive through the bridge (Insights folder, a subfolder per
  brand), and the email from Anthony's Gmail with the link and the PDF. The wording is
  `reportEmail` in `emails.js`, on the samples page.
- **The bridge** has a `report` folder kind (`worker/docs/apps-script/Code.gs`). After changing
  Code.gs, paste it into the Apps Script project and deploy a new version (Deploy > Manage
  deployments > edit > Version: New version > Deploy). The URL stays the same.

## Behaviour (Microsoft Clarity)

`clarity.js`. Clarity's Data Export API gives numbers only, no heatmaps or recordings, for the
last 1 to 3 days, 10 calls per project per day (checked 28 Nov 2026). So the cron saves one
snapshot a morning per brand (from 7am UK, tried hourly until it works): two calls, the whole site
and by page (`dimension1=URL`), kept in `clarity_days` as the totals, the 60 busiest pages and the
raw first row of each block. The history starts from the first snapshot.

- **Token:** per Clarity project, a Cloudflare secret named `CLARITY_TOKEN_<SLUG>` (the brand's
  short name in capitals, hyphens as underscores). Settings shows the exact name. The optional
  Clarity project id on the brand is only for links into Clarity.
- **The tab** reads the last 28 days: visits, rage clicks, dead clicks and quick backs as shares
  of visits (weighted by visits across days), a rule-written headline, and the pages to look at
  first (20+ visits, ranked by rage + dead + quick back), each with a phone screenshot once taken
  (`page_shots`, 3 at a time) and links to the page and to Clarity for the heatmap and recordings.
- **Field names:** Clarity documents only the Traffic block, so the rest are read defensively and
  show a dash when missing. Check the first real snapshot; the raw rows are saved to put it right.
- `INSIGHTS_FAKE_CLARITY=1` turns on canned responses locally.

## Overview

The first tab, and where the brands list opens. It follows the Figma design on the `.insights` page
(`theme: 'site'` on `brandShell`, styles in `SITE_CSS`, scoped to `body.site`): white ground, a dark
top bar, Mint Grotesk capitals with the + eyebrow +, Source Serif body, blue numbers, hairlines, 24px
margins, and dark bands (`.ov-dark`) for the spotlight and the footer. Every brand tab uses the same theme: the
dark summary at the top of a tab becomes a full-width dark band, sections get the 38px capitals and
hairlines, numbers go blue, places are figures (2nd, not second), and change is shown in blue (good) or ink, never green and red. In order: the cover (headline and standfirst, the period beside the tabs, and the homepage on a phone running to the right edge when there is a screenshot), At
a glance (four fixed numbers), the spotlight (the share of orders or enquiries that start with a
search or an AI answer, in words and as one big figure), the journey (seen, visited, bought or got in
touch), visits week by week, the shop floor (the most visited landing page after the homepage, from the latest GA4 audit, else
from Clarity, on a phone, and the Clarity numbers; `floorSweep` in `clarity.js` photographs that page top to bottom
once a week from the cron), what to do next, Go deeper, and the footer (next update, contact, where
the numbers come from, who it is for). Shops say orders, services say enquiries, from the GA4 goal. The shop floor shows the homepage
like the site's innovation tiles (a bare screen in a blurred copy of itself) and, once a whole-page
shot is saved (`shots.tall`, taken with each screenshot, cookie banners closed), scrolls it down and
back up in CSS. The spotlight figure counts up once in view. **Leave out of the advice** in Settings
(`brands.ignore_list`, one per line) keeps searches and sites out of the next steps, the headline
and Where to get listed; a business's own site cited in an answer that names it is left out too. It
reads only what is already saved (the latest finished run, the run before it, and the latest GA4
audit), so it costs nothing to open (`overview.js`).

**Like for like.** Two runs are only compared whole when they asked the same questions. When the
question list changed between them, every change against the run before (the Overview's numbers and
headline facts, All assistants, the questions box, and the two group numbers on an assistant's page)
is counted on the questions asked both times and says so, and the overall figures are never set
side by side (`likeForLike` in `dashboard.js`; `same` on what `competitorsOf` returns). A question
is the same when its words are, whatever its capitals.

- **The headline**, written by fixed rules: how often ChatGPT names the brand and its place among
  the businesses named, how many UK searches it is on Google page one for, and how many of the
  leads (or orders) came from Google search and AI assistants.
- **Four cards:** named by ChatGPT, place against competitors, Google page one, and leads (or
  orders) from search and AI. Each with its change and what it means.
- **What to do next:** up to four steps, in this order: fix the data if the check isn't clean,
  run what's missing or stale (an audit over 45 days old), the biggest drop of a page one search,
  the top page to get listed on, the searches on page two (the five most seen, kept by each audit),
  and the gap to the business named most. Each links to the tab with the detail.
- **From being seen to getting in touch:** Google and AI assistants side by side, seen, visited
  and leads (or orders and revenue).

**The headline.** `headline.js`. Each issue (the latest finished run plus the latest GA4 audit, key
`run:audit`) gets a headline and standfirst written by the model (`INSIGHTS_WRITER_MODEL`, default the
scorer model, well under a penny) from plain-English facts only: the ChatGPT rate and place, Google
page one, searches where the brand is first, the biggest moves, and visits and sales. It leads with the
strongest real result and puts drops in the standfirst. A draft is kept only if every number in it is in
the facts; dashes are taken out. It is saved in `headlines` and written once per issue. Failing that,
the rule-written title and lede (`coverTitle`, which now leads with coming first, and
`overviewHeadline`). **Edit the headline** under the hero saves Anthony's own words for that issue;
**Write a new draft** asks again. `INSIGHTS_FAKE_AI=1` uses the rules as the draft.

## Competitors

The Competitors tab (`competitors.js`) works from answers a run has already saved and scored, so
it costs no extra API calls: tracking more competitors doesn't mean asking more questions.

- **The field.** Every business named in answers to questions that don't name the brand, ranked by
  how many answers name each one, the same order as the AI visibility tab. Level on answers is
  shown as level ("=1"), and the lead sentence says so. Usual place in the list is a small column
  that only settles the order within a tie.
- **Closest competitors.** Mention rate with its count and change, usual place, the question groups where each
  is named more often than the brand, and how the answers describe them.
- **Head to head.** Mention rate per question group for the brand and each competitor.
- **Where to get listed.** Third-party pages cited in answers that recommend a competitor and
  leave the brand out, most first. The brand's and the competitors' own sites are left out.
- **How you're described.** The scorer (version 2) gives each recommended business a short
  description in the answer's words, and its website when the answer names it. Older runs show
  these after Re-score.
- **Their sites.** By hand, per competitor: a phone screenshot of the homepage and three checks
  (schema types on the homepage, an llms.txt file, and whether robots.txt shuts out GPTBot,
  OAI-SearchBot, ChatGPT-User, PerplexityBot, ClaudeBot or Google-Extended). Kept in `rivals`.

## GA4 audit and Search Console (phase 3)

- **Access.** The platform reads Google through its own read-only login: a service account
  (`insights-reader@anthonyisfreelance.iam.gserviceaccount.com`) in the `anthonyisfreelance`
  Google Cloud project, with the GA4 Data API and the Search Console API turned on. Its JSON key
  is the secret `GOOGLE_SA_KEY`. `google.js` signs its own token request (RS256, Web Crypto) and
  keeps the token for its hour. A brand gives access by adding that address as a **Viewer** on its
  GA4 property and a **Restricted** user on its Search Console property. Nothing else changes on
  their side.
- **An audit** (`audit.js`) is one period and, usually, a comparison (the period before or the
  same period last year; "Since launch" compares with last year and uses the standard line). It
  asks GA4 for up to twelve small reports in three batch calls and Search Console for up to eleven,
  well inside the Workers limit of 50 calls. It keeps totals, weekly sums and short lists only, in
  `audits.data`, never visitor-level data.
- **Step 1, the data check** (`dataCheck`, thresholds in `THRESHOLDS`):
  - Bot traffic: a source or city with over 10% of sessions and engagement under 5% or under a
    third of the rest of the site, or days at over 4x a normal day with half the engagement. One
    sign is use with care; two or more, or over 20% of sessions, is not reliable. Smaller ones
    (over 2% of sessions) are listed as "also seen" without changing the rating.
  - Internal links with UTM tags (sessions started from the brand's own pages with a campaign set):
    over 2% use with care, over 10% not reliable.
  - Duplicate transactions: over 0.5% of transactions use with care, over 2% not reliable.
  - Purchase tracking: a week with visits but no purchases is use with care; none at all on a shop
    is not reliable. For a lead site, no leads in the period is use with care.
  - "(not set)" landing pages: over 5% care, over 15% not reliable, shown on the landing page table
    only. It skews that table, not the totals, so it doesn't change the overall rating.

  The result is clean, use with care or not reliable, with the reasons and which numbers are still
  safe to use. Agreed with Anthony on 27 Nov 2026, then adjusted after testing against two known
  properties (one clean, one with heavy bot traffic) so both come out as expected.
- **Step 2, the numbers:** sessions, purchasers and transactions (exact), conversion rate, revenue
  (or leads for a lead site), devices, top landing pages, AI traffic and Google search. AI traffic
  is counted by source name (gpt, perplexity, gemini, claude, copilot, openai), never GA4's AI
  Assistant channel, and the "(not set)" medium share is noted. The UK-only switch filters GA4 to
  the United Kingdom and Search Console to GBR.
- **How it reads** (`ga4view.js`). The period in big capitals, the data check as a badge, a
  one or two sentence headline written by fixed rules from the numbers (never generated text), then
  four cards ranked for the brand: revenue, orders, conversion rate and visits for a shop; leads,
  conversion rate, visits and leads from AI for a lead site. Each card says the change in words
  ("12 fewer than the 78 before" under 100, a percentage above) and what the number means. Then
  where the leads or orders came from (by plain source name, with each source's rate), and "Being
  found": Google search in the UK, with the brand's own name, and AI assistants.
- **What changed.** The change in the main number split by source (Google, AI, direct, email and
  so on), biggest movers first, so a drop has a cause next to it. Sources under 20 visits show no
  rate, as a rate on so few visits means little.
- **Week by week.** Visits, and revenue or leads, per whole week, with the same weeks of the
  comparison period in grey behind. Part weeks at either end are left out.
- **Show the detail.** The data check, AI assistants, Google search, devices and landing pages sit
  in a drop-down below. A link to `#check` (the data check badge) opens it.
- **Google positions, UK.** Every UK search the site showed up for at least 5 times (read in one
  call per period, up to 2,000 searches), counted into bands: top 3, 4 to 10, 11 to 20, 21 to 50,
  51 and lower, against the comparison period. Also the top searches with their position change,
  and the biggest climbs and drops among searches seen at least 10 times in both periods. Only the
  counts and short lists are kept.
- **Reports.** Any audit can become a GA4 report (Make a report on the GA4 tab): the same A4 sheet
  and PDF, private until shared. AI visibility reports made after an audit also show "What it
  brought in": visits and orders (or leads) from AI assistants and Google search clicks from the
  latest audit.

## How a place is worked out, and why there is no score out of 100

Businesses are ranked by how many answers name them, counted once per answer (`leaderboard` in
`dashboard.js`). `rank` is one more than the number of businesses named in more answers, and `tied`
lists the others on the same count, so a tie is always said as a tie: "level with X as the most
named", "Joint first in AI answers". The points for position (first 100, second 85 and so on) are
still worked out, but only to order businesses inside a tie; no page shows a score out of 100.
The reason: the order inside an AI answer changes far more from run to run than whether a business
is named at all, so the count is the number that holds up. Percentages always sit beside their
counts ("13 of 21 answers"), because the bases are small.

Every tab opens with one sentence that states the finding (`leadSentence` on AI visibility, the
lead on Competitors, the headline on GA4 and Behaviour, the total on Site checks). There are no
benchmark bands, and no green, amber or red: the data check badge is a ring, a filled dot or a
filled block, and the words say which.

## How a change shows

One thin 45-degree arrow (`tone.js`), the same style for good and bad news; the words say which.
The arrow never sits next to a number, because "↘ 36%" reads as "down 36%". Above every big number
is a change badge (`badge`): a small pill with the arrow and the words ("Down 7 points on the run
before"), or no arrow when nothing changed ("Same as last year"). The badge line is kept even when
empty, so numbers in a row line up, and the number can count up without anything moving. In a table
or a sentence the arrow sits in front of the words. No green or red.

## The homepage of whoever is named most

The picture beside "Who ChatGPT names" (each engine's view) and "Who is named most" (Competitors) is
the homepage of whoever that list puts first: the client's own when they lead, otherwise the
leader's. When a run finishes, the cron photographs that business's homepage, the whole page so it
scrolls (`topshot.js`, one a tick; the run records which business it was in `runs.top_key`). A
picture under two hours old is kept, so a business leading several engines is photographed once.
Competitors' pictures are kept in `rivals` (with the whole page in `tall`), the same place "Their
sites" uses, so those cards stay fresh too. Every picture uses the Overview's tile: the bare screen
in a blurred copy of itself, no phone frame; the Behaviour page screenshots and "Their sites" cards
use it too. On a phone the picture comes first, then the list.

## AI visibility: the layout

After the opening, the tab has a 50/50 like the Overview's shop floor (`fieldBlock` in
`dashboard.js`): the client's homepage on the left, standing in a blurred copy of itself and
scrolling the whole page when it was saved (`phoneTile` in `parts.js`, shared with the Overview),
and who is named most on the right, by answers. No phone frame. Then At a glance in the Overview's
number style (`stat` in `parts.js`): the plain question, the question with the words that describe
the client, share of all business mentions, and answers that cite the client's site, each with its
count underneath. Then What to do next. The detail starts with three more numbers in the same style.
Prompt-list group names stay in the detail tables; the client-facing numbers use plain words.

## The menu (`nav.js`)

Pages are grouped by the client's questions, as Semrush and Ahrefs do, not by the tool behind them:

- **Overview.**
- **Found in AI**: All assistants (`ai-all/`, `found.js`) first, then one page per assistant (ChatGPT, Gemini, Google AI Mode, Google AI Overviews: the old AI visibility tab, picked by `?engine=`). All assistants shows each one's own number, how often it names the client, with its change since its run before, its place in the field and who it names most. The numbers are never added up or averaged across assistants: they're asked differently and answer differently.
- **Found on Google** (`google/`, `ga4view.js` `googleTab`): Search Console from the latest audit: times shown, clicks, searches on page one and on page two, the position bands, top searches, climbs and drops. The Visits page no longer repeats it; reports still carry it.
- **Competitors.**
- **Visits and orders** (or enquiries): the GA4 audit.
- **On your site**: Behaviour and Site checks.
- **Admin** (Anthony only): Reports, Schedule, Settings.

A section with more than one page gets a second row under the first. On a phone (900px and under) the top row folds into a button named for the section you're in ("Found in AI", with the menu lines beside it) that opens a panel with every section and page, dark like the menu on anthonyis.uk. It's the browser's own popover, so there's no script. The menu lists the assistants with a finished run; the Runs page lists every one that's switched on or has runs.

## The opening of each tab, and "About this number"

Every tab opens the same way as the Overview, on white (`hero.js`, `tabHero`): the eyebrow and a
big heading on the left, the finding in large copy on the right. The detail tabs have no dark
bands; only the top bar, the Overview's spotlight and the footer are dark.

Headline numbers and a few section headings carry a small "i" button (`info.js`). It opens a panel
that says what the number is, how it's counted and where it's from: the right half of the page on a
wide screen, sliding up from the bottom on a phone, like the site's privacy panel. It uses the
browser's own popover, so there is no script. The words live in `INFO`, one entry per number; the
page shell adds one panel for each button on the page. The page itself still says what each number
means, because the panels aren't in the PDF.

## The goal, and "Since last issue"

Two things kept by hand in Settings (`work.js`), both shown on the Overview:

- **The goal.** One target agreed with the client: the goal in words, which number it is measured
  by (named by ChatGPT, Google page-one searches, or orders or enquiries from search and AI), the
  target, a date, and where they started. The Overview shows it after At a glance: "Started at 48%
  on 5 August 2026. Now 62%. The target is 67% by 31 March 2027. 5 points to go.", with one bar from
  start to target. "Now" is read from the latest run or audit, never typed in. No "Measured by"
  means no goal is shown.
- **Work done.** Dated lines of what was done. Lines from the last 35 days show above What to do
  next as "Since last issue", together with anything marked fixed on Site checks in that time.

The cover also names the first thing to do, under the standfirst; the full plan stays further down.
The question box can answer from the goal and the work log, and both are in the download.

## How the AI describes you

On the AI visibility tab, under the summary (`described.js`): the commonest ways the run's answers
describe the business, in the answers' words, with how many answers used each. They come from the
scorer's short description of the brand in each answer. Anthony marks each one right, or wrong with
what is actually true (wrong needs the truth filled in), and the client sees the mark, the date it
was checked and "What's true". No model judges accuracy and nothing is scored. Checks are kept per
description (`desc_checks`, DB step 19), so they carry over to later runs that say the same thing.

## Shop or service, and where people drop out

- **Shop or service** is worked out by each audit (`detectGoal` in `audit.js`), from a first GA4 call listing every event in the period: purchases mean a shop; otherwise the site's key event (enquiry-like names first, such as `generate_lead`) means a service, counted as enquiries. Shop steps with no purchases still read as a shop, with the purchase tracking flagged. No key event at all reads as a service with no enquiry tracked. The audit saves the answer and why (`goal.reason`, shown above the data check). "Shop or service" in Settings only overrides it.
- **Where people drop out** (`funnel.js`, drawn by `funnelBlock` in `ga4view.js`): visits, then visits that looked at a product (`view_item`), added to basket (`add_to_cart`), reached checkout (`begin_checkout`) and ordered (`purchase`); for a service, visits, started a form (`form_start`, only when recorded) and sent an enquiry. Every figure is a count of GA4 sessions with that event, for the site, by channel (GA4's channel groups in plain words) and by country (not for UK-only brands), in both periods so the arrows compare. Rows under 50 visits show no rates. No scores, no estimates.
- **The tracking check** (`funnelCheck`): a step whose event never fires, or a step reached by more visits than the one before it, is listed in plain words. It marks the steps "use with care" without changing the rating of the totals, shows as "Shop tracking to fix" above the steps, as a row in the data check, and as "Fix the shop tracking" in What to do next.
- On the Overview the block sits after Week by week. What to do next also names a channel with at least 10% of visits whose basket (or enquiry) rate is under half the site's.


**What an enquiry is worth** (Settings, `brands.enquiry_value`): for a service, a value in whole pounds that the client has given. When set, the Overview's enquiries card, the GA4 tab's Enquiries card and the question box say "Worth about £X at £Y an enquiry". Empty shows no value. Saved reports don't use it, so a sent report never changes.

## Site checks (the walkthrough)

`walkthrough.js`, the Site checks tab (filled in on the Edit page). A dated checklist Anthony fills in by walking the client's site on a phone: each check working, to fix or doesn't apply, with a note of what he saw. A shop and a service get different lists; extra checks typed in are kept for next time. A new walkthrough starts from the last one. Nothing is scored: the summary (in the What changed shape) says how many to fix, how many work, and what's been fixed since the walkthrough before, with any newly broken marked "To fix, new". It shows in the client view, in Go deeper, as an action in What to do next, and in the download.

## Settings

Worker (Cloudflare dashboard > Worker > Settings > Variables and secrets). Add secrets as secrets:
plain-text variables set in the dashboard are wiped by the next deploy.

| Name | Type | What |
| --- | --- | --- |
| `OPENAI_API_KEY` | secret | The OpenAI key (project "Insights"). Set a monthly spending limit on the OpenAI account |
| `INSIGHTS_DB` | D1 binding | The `insights` database, in `wrangler.jsonc` |
| `INSIGHTS_HOST` | var | `insights.anthonyis.uk` |
| `INSIGHTS_ENGINE_MODEL` | var | `chat-latest`: OpenAI's alias for the Instant model ChatGPT uses (checked 27 Nov 2026) |
| `INSIGHTS_SCORER_MODEL` | var | `gpt-6-luna`: the cheapest current model with structured outputs (checked 27 Nov 2026) |
| `INSIGHTS_BATCH` | var | Answers per batch, default 4 (at most 8) |
| `INSIGHTS_RUN_HOUR` | var, optional | Hour (UK) from which weekly runs start, default 6 |
| `INSIGHTS_REPORT_EMAIL` | var | Set to `approved` once Anthony approves the client report email. Until then, Send is off |
| `GOOGLE_SA_KEY` | secret | The service account's JSON key, the whole file. Anthony adds it; never in chat or the repo |

Reused from the documents: `DOCS_SECRET` (signs the login cookies), `RESEND_API_KEY` and
`ADMIN_EMAIL` (login codes and notices), `BRIDGE_URL` and `BRIDGE_KEY` (report PDFs to Drive and
client emails from Gmail).

`wrangler.jsonc` adds the D1 binding, the vars, a cron trigger (`*/5 * * * *`) and `/report/*` to
`run_worker_first`. The worker's `scheduled` handler (`worker/index.js`) calls the runner.

**Speed.** Each minute the cron sends one call per assistant with answers waiting to the worker
itself (the `SELF` service binding in `wrangler.jsonc`, path `/internal/batch`, signed with
`INSIGHTS_INTERNAL_KEY` or, without it, `DOCS_SECRET`), and each call asks and scores up to 6 of that
assistant's answers (`INSIGHTS_ENGINE_BATCH`, at most 8) with its own Workers Free limits. A whole
issue (every assistant) takes about 15 to 20 minutes instead of over two hours. A rate limit pauses
only that assistant until the next minute, and the answer keeps the reason it was turned away. Perplexity
is asked one question at a time inside its batch, as it turns away several at once (`INSIGHTS_SERIAL`,
a comma list of assistants, default `perplexity`). Without the binding or a key, the cron does one batch.

**Limits.** The build is designed for Workers Free: 10 ms of CPU per request and per cron run
(waiting on OpenAI doesn't count), 50 subrequests and 50 D1 queries per invocation, 5 cron
triggers per account. A batch of 4 uses about 15 subrequests and queries. Cloudflare says each
isolate has some flexibility on CPU but doesn't say how much; if the logs show runs ending with CPU
limit errors, the fix is Workers Paid (about $5 a month), and that is Anthony's call. Prompt lists
are capped at 45 prompts so saving one stays within the query limit.

**Gemini.** An engine through Google's Gemini API (`geminiEngine` in `engine.js`), with Grounding
with Google Search on, so Gemini searches before it answers, as the app does. It switches on when
the secret `GEMINI_API_KEY` is set on the worker. The key comes from Google AI Studio, on a Google
Cloud project with billing on: search grounding is not on the free tier. Every run then starts a
Gemini run alongside ChatGPT, with the same prompts and number of asks, scored the same way, and the
AI menu gets a Gemini page. The Overview, Competitors and reports stay on ChatGPT.
- The model is `gemini-3.5-flash` (Google's fast model, closest to the app's default); set
  `GEMINI_MODEL` to change it. `GEMINI_THINKING` (default `low`) keeps the thinking, and so the
  cost, down; empty sends no setting.
- The API has no location setting, so each question goes with one line of system instruction: "The
  person asking is in the United Kingdom." The method note says so.
- Gemini's sources come back as Google redirect links titled with the site's domain, so a citation
  is kept as the site (`https://domain/`), not the page. Own-site and list-site counts still work.
- Cost (Google's list price, checked 29 Nov 2026): $1.50 per million input tokens and $9 per million
  output tokens, thinking included, for `gemini-3.5-flash`; the method note works out each run's
  token cost. Searches: the first 5,000 grounded answers a month are free across the account, then
  $14 per 1,000 searches (one answer can run more than one). A rate limit or the daily search cap
  pauses only Gemini; the cron carries on later.
- Locally, `INSIGHTS_FAKE_GEMINI=1` turns on canned answers shaped like the API's, read by the same
  code as real ones.

**Claude.** An engine through Anthropic's Messages API (`claudeEngine` in `engine.js`) with the web
search tool on, located in the UK. It switches on when the secret `ANTHROPIC_API_KEY` is set (a key
from the Claude Console, with credit bought there). Every run then starts a Claude run alongside the
others, with the same prompts and number of asks, scored the same way, and the AI menu gets a
Claude page.
- The model is `claude-sonnet-5-5` (the one the Claude app answers with by default); set
  `CLAUDE_MODEL` to change it. Up to 5 searches an answer.
- Sources are the pages Claude cites in its answer; when it cites none, the pages it read. Its
  searches are kept as "what it searched for", like ChatGPT's.
- Cost: the tokens at the model's list price, plus $10 per 1,000 searches. The method note gives
  each run's searches and tokens. A spent balance (Anthropic says "credit balance is too low")
  stops the rest of the run and emails Anthony, like OpenAI's.
- Locally, `INSIGHTS_FAKE_CLAUDE=1` turns on canned answers read by the same code as real ones.

**Perplexity.** An engine through Perplexity's Agent API (`perplexityEngine` in `engine.js`,
`POST /v1/agent`; its Sonar chat API was retired on 27 September 2026), with the `fast` preset:
Perplexity's own quick answer with a web search. It switches on when the secret
`PERPLEXITY_API_KEY` is set (a key from Perplexity's API settings, with credit added there).
- `PERPLEXITY_PRESET` changes the preset. Each question is asked from the UK like the other
  assistants: the location goes on the preset's web search (`tools: [{ type: 'web_search',
  user_location: { country: 'GB' } }]`; a partial `web_search` entry leaves the preset's other
  settings as they are). An answer asked that way carries " (UK)" on the end of its model, which
  the method note reads, so runs from before this say they weren't located. If Perplexity refuses
  the location (400 or 422), the question is asked once more without it. `PERPLEXITY_LOCATION=off`
  turns the location off.
- Sources are the search results it read and any page the text cites; its searches are kept when
  the API gives them. An error carries Perplexity's own reason (never the key).
- Cost: Perplexity bills each answer's searches and tokens together; its API dashboard shows it.
- Locally, `INSIGHTS_FAKE_PERPLEXITY=1`.

**Shopify** (`shopify.js`). For shops: the store's own orders, so the Visits page can say how many
orders, and how much money, came from AI assistants, from Shopify's records rather than GA4's.
- Set up per client, without the client making anything: the store's address
  (`name.myshopify.com`) in Settings; an app in Anthony's own Shopify Dev Dashboard with the
  `read_orders` scope, App URL `https://insights.anthonyis.uk/shopify/`, redirect URL
  `https://insights.anthonyis.uk/shopify/callback`, and Custom distribution to that store; its
  Client ID and Client Secret in Cloudflare as `SHOPIFY_ID_<SLUG>` and `SHOPIFY_SECRET_<SLUG>`
  (Settings shows the exact names). Then the app's install link: the client presses Install (or
  Anthony does, as a collaborator), `/shopify/` checks Shopify's signature, sends them to approve,
  and `/shopify/callback` keeps the store's token in `shopify_tokens` and reads the orders straight
  away. Custom apps keep a token that doesn't expire. Also read: `SHOPIFY_TOKEN_<SLUG>` (an older
  Admin API token), or the client credentials grant for an app the store's own organisation made.
- Read once a day from 6am (the cron, one client a tick), with every issue, and with Read orders
  now on the Runs page: the last 90 days, kept as one row a day per client in `shopify_days`
  (orders, money after refunds, and each assistant's orders and money). No customer details are
  read or kept. Test and cancelled orders are left out.
- An order counts as from an assistant when its sales channel says so (ChatGPT, Copilot, Gemini,
  Google AI Mode, Perplexity, Claude) or when the visit before it came from an assistant's site
  (the referrer, or `utm_source` on the landing page). Some AI visits leave no trace, so the count
  is the least it can be. Where a store won't share where visits came from, only the channel counts.
- The Visits page shows it for the audit's period (or the 28 days to the date shown), even without
  GA4. Locally, `INSIGHTS_FAKE_SHOPIFY=1` gives made-up orders.

**Google AI Mode.** A second engine through DataForSEO's AI Mode API (live mode, United Kingdom,
desktop, English). It switches on when two secrets are set on the worker, `DATAFORSEO_LOGIN` and
`DATAFORSEO_PASSWORD` (the API login and password from the DataForSEO dashboard, under API Access).
Every run then starts a Google run alongside the ChatGPT one, with the same prompts and number of
asks, scored the same way. The Google answers are worked through by the cron in the background. The
AI menu gets Google AI Mode and Google AI Overviews pages; the Overview, Competitors and reports stay
on ChatGPT for now. Each answer costs $0.004 at DataForSEO (checked 28 Nov 2026), so 90 answers is
about 36 cents. Locally, `INSIGHTS_FAKE_GOOGLE_AI=1` turns on canned Google answers.

**Google AI Overviews.** A third engine, on with the same two secrets, for brands with Search
Console set. Each run takes the brand's 30 most seen UK searches over the last 28 days (at least
10 impressions, leaving out its own name and domain) and runs each once as a Google search through
DataForSEO with the AI Overview loaded ($0.004 a search, checked 28 Nov 2026, so about 12 cents a
run). Searches with no Overview are saved as `none`: counted, not scored. The AI visibility tab
shows how many showed an Overview, then the usual numbers for those. Search ids are negative on
`answers.prompt_id` and the group is S, so they never mix with the prompt list.

**Cost.** Every answer is one OpenAI call with web search ($10 per 1,000 searches, and the search
results count as input tokens at the model's rate) plus one small scoring call. The method note on
each run shows its searches and tokens, so the real cost per run can be read off the first one.

## Start screen, your pages, Runs, Edit, dates, QA notes and the download

- **Start screen** (`/admin/`): every client, each with Open (their pages, with Runs, Edit and Settings under Admin in the menu) and Download (one JSON file of everything for that client, which Claude can read), plus Add a client, Download everything and the all-clients Runs page.
- **Your pages are the client's pages.** There's no "View as client" any more (its old addresses go to the same page). Each page is made as usual, then HTMLRewriter (`cleanPage` in `client.js`) takes out every button, form, run bar, run strip and admin-only section (`[data-admin]`, Method, the GA4 data check, answer facts with tokens) from the HTML itself, the same list the private link uses. Only the Admin section of the menu (Runs, Edit, Reports, Schedule, Settings) and the top bar (Download PDF, Runs, Edit, Settings) are yours. The assistants in the menu are the ones with a finished run.
- **Runs** (`runs.js`): `/admin/runs/` lists every client; `/admin/brands/<slug>/runs/` is one client, with each run's method note and the GA4 data check underneath. One line for the whole issue (how many assistants have finished, which are running) beside a large Run everything button, then a card per AI assistant. Each card's bar stays: empty before the first run, filling while one runs, full once it finished (with when, and how often the client was named), part-full and paler when one failed or was stopped. Run one assistant, Stop and Re-score are small links on the card. The GA4 audit (Run an audit, Make a report), Shopify and Clarity (Save today's snapshot) sit in a table under Analytics. While runs go the cards fill without a reload, and the page reloads once all have finished. What's switched off (Gemini, DataForSEO) is said at the top.
- **Their sites, checked on their own** (`rivalSweep` in `topshot.js`): when the cron has no leader to photograph, it checks one competitor's site: the top five from each client's latest ChatGPT run, and whoever leads each other assistant's latest run, each once a week. A competitor the answers give no website for takes the cited site that carries its name (swanky.co.uk for Swanky), so nobody has to type it in. One Browser Rendering screenshot each (about 15 seconds of the free 10 minutes a day); the schema, llms.txt and robots.txt fetches cost nothing.
- **Edit** (`/admin/brands/<slug>/edit/`): what you check and write by hand: this issue's headline, the pictures (homepage screenshot, cover, Clarity's pages), how each assistant describes the client (right or wrong), competitors' websites, and the site checks (`walkthroughAdmin`). Saving comes back here.
- **Dates** (`dates.js`): every page shows the dates its numbers cover top right: the audit's period, the run's date, Clarity's days or the walkthrough's date. With more than one issue date (each finished ChatGPT run and each audit), it opens a list; picking one adds `?as=YYYY-MM-DD`, and every page shows its data as it was that day: runs started by then, the audit run by then, Clarity days up to then, the walkthrough done by then. The date is carried on every link to the client's pages (not Admin), in the menu and at the private link, and into the PDF.
- **Which pages the client gets**: the same sections, without Admin: Overview, Found in AI (`ai/`, with each assistant at `assistant/?engine=`), Found on Google (`google/`), Competitors, Visits and orders (or enquiries), On your site (`behaviour/`, `checks/`). A page shows when there is data behind it, unless it's switched off under "The client sees" in Settings (`brands.client_hidden`).
- **The client's private link** (`/c/<token>/`, `client.js`): the client's pages with no login, made, replaced or switched off under "Client link" in Settings (`brands.client_token`). It drops the QA tool, points links at the link, and serves the page's images through `/c/<token>/img/` (the phone screenshot, competitors' sites, Clarity's pages, the cover). A wrong or switched-off token shows a plain "This link isn't working". `/c/*` is in `run_worker_first` in `wrangler.jsonc`.
- **The PDF** (Download PDF in your top bar, `/admin/brands/<slug>/client/report.pdf`, and at the link, `printPage` in `client.js`): the Overview in the site design, 1440px wide on A4-shaped pages. The scripts, top bar and tabs come out, images go inline (the renderer has no login), links point at the private link or become plain text, phone and tablet rules are kept to screens, and sections aren't split across pages. Cached by content. `?html=1` (Anthony only) returns the HTML sent to the renderer.
- **Ask about this report** (`chat.js`): a box in the corner of the private link. The question goes to the writer model with the report's facts only (`reportFacts`: the headline, rivals, listings, page one, the funnel, channels, tracking, site checks, actions). Its answer is checked: every number in it must be in those facts or the question, or the client gets "The report doesn't answer that" and Anthony's email instead. At the link a question must come from the page (origin check), posts are rate limited, and each client gets 30 a month (`MONTHLY`). Every question and answer goes in the `questions` table and shows under "Client questions" in Settings, with why one wasn't answered. Not in the PDF.
- **QA notes** (`qa.js`): the comment tool (`public/feedback.js`) in private mode on every page you open while logged in: your pages, Runs, Edit, the client's private link, reports and error pages. It's added on the way out (`withQa` in `index.js`) with the page's nonce, so no page can miss it, and never for anyone without a login. Samples keep their own comment tool; the PDF's HTML is left alone. Press C, click, type. Notes go to `/admin/qa-api` and the `qa_notes` table, never GitHub. `/admin/qa/` lists them with Done and Reopen, and a download.
- **Download everything** (`export.js`): `/admin/brands/<slug>/export/` for one client, `/admin/export/` for all. One JSON file, streamed a run at a time: settings, prompts, the Overview's numbers, every run with each answer and score, audits, Clarity days, competitors, reports (without their number copies), client questions and QA notes. Screenshots are left out.

## Content gaps (`gaps.js`, Anthony's own)

`/admin/gaps/`, linked from the start screen beside QA notes. It belongs to no client: it is not in any client's menu, private link, PDF or report chat, and only the admin login opens it.

- **What it does.** Once a week it reads the questions people really ask and says, in plain words, the few things worth doing: one piece to write, one page to improve, a live thread or two to reply to. The heading is the count ("Three things worth doing this week"). It never posts anywhere and never writes an article. The plan behind it is the project doc `claude/content-gap-agent-build-spec.md`.
- **A card** has what to do (Write a new article, Write a short answer, Improve an article you have, Improve a page you have, Reply to a live thread), the question, one or two plain sentences on why, where it was asked (each a row that links to the thread, the Google results or the question's answers in insights; three shown, the rest behind "N more"), his page for the improve kinds, and the project of his that answers it. There are no scores on the page: the five marks out of 2 (demand, buyer fit, answer gap, insights gap, balance) only set the order.
- **Buttons change the card in place** (`GAPS_SCRIPT`, `data-gap`): nothing reloads and the card never moves. Write this / Improve this copies the brief to the clipboard in the same press, marks the item as on his list, and says so on the card, which then shows Copy the brief, See the brief, Put back and the done form. Not for me collapses the card to its title with Undo. On a thread: Open the thread, and I replied, which adds it to Your replies (Undo takes it back out). After a reload, items on his list sit under On your list. The piece then goes through the usual sign-off.
- **Left out by the filter** lists every question that fed nothing, grouped by the reason (`REASONS`: code fixes, new stores, apps, off topic, no project of his, hire and price questions his service pages own, already covered, can't publish, little interest, other, and "Not sorted by the scan" for any the sorter skipped). **Everything it checked** lists each place it looked with what came back, and the questions that were used.
- **Sources.** Shopify Community board and "most read" lists through Discourse's public JSON (`FEEDS`, six requests, threads with a post in the last 90 days). Its search is not used: the Community's robots.txt keeps bots off `/search`. Whole questions from Search Console in his own brand's latest GA4 audit. The prompts each assistant's latest finished run answers without naming him (under 40% of answers), read from the database. Google's "People also ask", off until he ticks it under Settings: one DataForSEO search per phrase in his list (ten at most, `DEFAULT_SEARCHES` to start), $0.002 each in live mode, on `DATAFORSEO_LOGIN` and `DATAFORSEO_PASSWORD`. His own brand is `GAPS_BRAND` (a slug) or the brand whose domains include anthonyis.uk. His pages come from the built site's `sitemap.xml` and `articles/feed.xml` (the `ASSETS` binding). **The assistants' own searches** (`readFanout`, `countFanout`): the web searches ChatGPT, Gemini and the rest ran before answering his tracked questions (`answers.queries`), over the last five weeks of finished runs, counted once per answer; a search is kept when it came back on two days or more (with one day of runs so far, before three answers), searches for him by name are left out, and each says how many of those answers cited his site. **Forum threads** (`readForums`): the same DataForSEO result as "People also ask" carries Google's "Discussions and forums" block, so Reddit and Quora threads come with the lookup at no extra charge; they are proof a question is asked, never reply entries.
- **A scan is two steps, each in an invocation of its own**, because one invocation may make 50 subrequests. The cron runs step 1 on the next minute, then calls the worker itself for step 2 straight away (`callScore`, `/internal/gaps`, signed like the run batches; `scoreStep` claims the scan so it runs once). If that call can't be made, the next tick runs step 2. Step 1 (`readStage`) reads the sources and saves the questions with the scan (`read`). Step 2 (`scoreStage`) asks Claude to sort them (`SORT_INSTRUCTIONS`; three gates: a real project of his behind it, no clash with his pages, OK to publish), opens up to ten threads behind the items and replies (`/t/<id>.json`, first post and first five replies), and asks Claude once more (`WRITE_INSTRUCTIONS`) to rewrite each reason and write one plain line per thread from what the posts say. If the second call fails the first call's wording stays and a note says so. Both calls use `INSIGHTS_GAPS_MODEL` (default Sonnet 5.5) on `ANTHROPIC_API_KEY` with structured outputs (`output_config.format`; Sonnet 5.5 refuses a forced tool call). The cost of both calls (`PRICE`, or `INSIGHTS_GAPS_PRICE` as "in,out" dollars per million) and of the Google searches is saved with the scan and shown under Settings.
- **When it runs.** Queued on Mondays from 6am UK, once per ISO week (`GAPS_WEEKLY=off` stops it), and on Scan again. **While it runs** the page shows a progress panel (`scanPanel`): an animated bar and three plain steps (collect what people asked; check each one against your work; write up the best few) that tick off as the scan's status moves through `queued`, `reading`, `read`, `scoring`, `writing`. The script asks `/admin/gaps/status/` (`gapsStatus`, one small query) every four seconds and reloads the page once, when the scan is done. The last list stays below, labelled as the last list. A step stuck for 15 minutes is marked as not finished. **Under the heading** the page says what the scan read from each kind of place and how much of it was used (`readSummary`), and, when the paid Google lookup is off, that "People also ask", Reddit and Quora are switched off, with a button to switch them on (`gaps-paa-on`).
- **Your work**, under Settings: a text box kept in `meta` (`gaps_work`), never in this public repo: his projects, what he can say about each, the clients he can name, the figures he can publish and what he can't. With it empty nothing passes. The "People also ask" switch and its searches are in `meta` too (`gaps_settings`). **Case studies** are read by the scan itself from the "Work" section of the site's `/llms.txt` (`readCases`, one fetch from the built site): the sorter may name one as the evidence (`case`, checked against the list, so a made-up path is dropped), and the card and the brief link it. With case studies available, an empty Your work no longer blocks everything.
- **Items across scans.** An item is one row in `gaps`, kept by its title (`key`; a reply by its thread). A new scan updates it but keeps its status. Anything he has finished or turned down is passed to the sorter as "never suggest again", is never written over by a later scan, and its questions show under Left out as "For something you've already done" or "you said wasn't for you". Put back returns an item to the latest scan's list. Rows saved by the first version carried an `outcome`; `kindOf` maps them.
- **Questions across scans.** A Community thread, "People also ask" question or forum thread that was also in earlier weeks' scans says so ("also came up in 2 of the last 4 weekly scans") and the sorter is told. The saved scans are the memory (`pastQuestions` reads the questions of the latest finished scan in each of the last five weeks with `json_each`; `seenBefore` matches on the words). Google and assistant questions are there every week by their nature, so they are never counted.
- **Did it work?** Done on an item asks for the page it went live on (`gap-done`, `pagePath`: a page of anthonyis.uk only). That day's figures are saved as the "before", and every scan saves the latest beside them (`measurePages`, `measureDone`, ten pages at most): from Search Console, one request for the pages' UK searches over the 28 days up to three days ago (times shown, clicks, average position weighted by times shown, the three searches it was shown for most); from the database, how many of each assistant's latest answers link to the page. Until 28 days have passed the row says it is too early to judge and gives the date of the first fair comparison. Needs his own brand in insights with a Search Console site; a part that can't be read shows as "not measured".
- **Replies.** Each reply he logs can be marked Still up, Removed or Marked as solution. The page says how many were removed, as the signal to stop replying there. A thread marked "I replied" by mistake can be put back under Replied to or turned down.
- **Tables** (schema step 35): `gap_scans` (status `queued`, `reading`, `read`, `scoring`, `done`, `failed`; `data` holds every question with its verdict), `gaps`, `gap_replies`.

## Store snapshots for enquiries (`snapshot.js`, Anthony's own)

The first link between the documents admin and insights (project doc `claude/link-up-build-spec.md`).
A contact-form enquiry that gives a website is queued in `snapshots` by the lead's token, and the
cron does one small step a minute so each stays inside Workers Free:

1. **Read** (any minute): the homepage, `robots.txt` and `llms.txt`, each with redirects followed by
   hand and checked, a 10 second limit and a 700 KB cap. `detect()` finds the platform, the Shopify
   theme and the apps by fixed patterns (`APPS`): hosts the page loads from and the names in
   Shopify app embeds. About 2 ms of CPU on a 700 KB page.
2. **Picture** (minutes ending 4 and 9, and only if this run took no other screenshot): `capture()`
   with the whole page, saved to `snapshot_shots` as two rows. A site that turns the browser away
   has no picture; the facts still stand.
3. **Tell** (`noticeTick`, any minute, called by itself from `worker/index.js` so it never depends
   on the insights cron): the enquiry email, held back by the form, goes to Anthony through Resend
   with the snapshot under the message and the phone screenshot inside it (`content_id`). It goes
   when the snapshot is done, or six minutes after the enquiry without it. A picture is taken on
   any minute while an enquiry email is waiting. Never for a snapshot asked for on the Leads page.

A step is counted before it runs, so one that keeps being cut short is given up on. Nothing here
asks a model, so there is no cost. The Leads page reads `snapshotsByLead()` and the picture route
in `worker/docs/index.js`. Add an app by adding a line to `APPS` with a test.

## Security

Everything in the docs Security section applies here too (`worker/docs/README.md`). In particular:

- **Admin** login is a one-time code to `ADMIN_EMAIL`, valid 10 minutes, five tries per code, a
  14-day session per browser, a notice email after every login, and Log out. Cookies (`ins_admin`,
  `ins_admin_code`) are separate from the documents' and marked for insights, so a docs login never
  opens insights. Changing `DOCS_SECRET` logs everyone out of both.
- **Every admin page and action** checks the session. **POSTs** are JSON only and must come from a
  page on this site (Origin check).
- **Pages** carry the docs headers: a strict Content Security Policy (only scripts with that
  response's nonce run), no framing, no referrer, never cached or indexed.
- **AI answers are untrusted.** Answer text, recommended names, quotes, cited titles and links are
  escaped everywhere. Only http and https links are made clickable, with
  `rel="noopener noreferrer nofollow"`. The scorer is told the answer is data and to ignore any
  instructions inside it, and its output is checked against the schema and the brand's own flag
  keys before it is saved.
- **Rate limits** per IP use the docs bindings with their own counters: 60 page views, 20 posts and
  5 guesses a minute at any one code.
- **Reports** show that report's own data and nothing else. Private reports open only for Anthony; a
  link with sharing turned off answers 410 at once, the PDF included. Report pages and PDFs carry the same headers
  as every page (noindex, never cached), and fresh PDF renders are rate limited.
- **Google** access is read-only (the `analytics.readonly` and `webmasters.readonly` scopes) and
  granted per property by its owner. GA4 page paths, search queries and source names are escaped
  like AI answers.
- **Secrets** live in Cloudflare, never in this repo. Brand data and results live in D1.

## Testing locally

1. Build the site once for the fonts: `npm run build`.
2. Make a `.dev.vars` file (never committed) with `INSIGHTS_DEV=1`, `INSIGHTS_FAKE_AI=1`,
   `INSIGHTS_FAKE_GOOGLE=1` and `DOCS_SECRET=` any local string. `INSIGHTS_FAKE_GOOGLE=1` gives
   canned GA4 and Search Console responses, shaped like the real ones. `INSIGHTS_FAKE_AI=1` gives canned answers and scores, so every
   flow runs without an OpenAI key. Without `RESEND_API_KEY`, codes are printed in the log and
   shown on the login page.
3. `npx wrangler dev --local --test-scheduled`, then open `http://localhost:8787/admin/`.
4. `node worker/insights/test.mjs` runs the unit tests;
   `BASE=http://127.0.0.1:8787 node worker/insights/test.mjs` also runs the whole flow against the
   local worker: login and code limits, the Origin check, a run with the fake engine through to
   complete (with failures), scoring and re-scoring, stopping a run, the cron and weekly run,
   reports (draft privacy, recommendations, approve, the PDF, withdraw and restore, the send guard,
   before and after), a GA4 audit and its report with the fake Google, the samples, and the rate
   limits. `DOCS_FAKE_PDF=1` in `.dev.vars` gives
   placeholder PDFs without a browser.

**Motion.** Bars grow from the left and the line charts draw left to right, on an easy ease, the
first time each comes into view (the script in `pages.js` adds `grow-in` to the page and `grown` to
each as it shows). With reduced motion, without scripts and in the PDF they are simply there.

## Prompts page and the prompt finder

Each client has a **Prompts** page in the admin bar (`/admin/brands/<slug>/prompts/`, admin only):
the prompt finder, the prompt list editor (moved here from Settings) and the questions people
really ask. A new brand opens on it.

**Find prompts** (`promptfinder.js`) suggests prompts from what people really ask, in four steps
the cron runs a minute apart through the worker's own binding (`/internal/prompts`, signed), so a
find takes about five minutes and carries on with the page closed:

1. **Understand.** Claude (web search) reads the client's site: what it sells, shop or service,
   where it serves, who buys, and four to six short generic phrases buyers use.
2. **Gather.** Real prompts from DataForSEO's LLM Mentions database (`llm_mentions/search/live`:
   questions people asked ChatGPT and Google's AI, with about how often a month), for each phrase
   on both, and for the sites of the client's top three rivals on ChatGPT (UK first; DataForSEO's
   default, the US, when there's no UK data, and the ideas say "US data"). Google's People also ask
   and autocomplete for each phrase in the UK (cheap, and real UK wording, which matters most for
   services and small niches). Plus the client's whole questions from Search Console (the latest
   audit) and the searches the assistants ran in the latest runs.
3. **Write.** Claude turns the evidence into about 18 **intents** (one thing a buyer wants to
   know) across the buying journey (problem, options, shortlist, decision), worded for a shop or a
   service, each worded three ways (AI answers shift with wording) and pointing at the evidence it
   came from. At most three may have no evidence, only to fill a thin stage, and they say so.
4. **Test.** One wording of each intent is asked in ChatGPT once (web search, UK), nine a step.
   An intent whose answer names no businesses would never show anyone being recommended, so it's
   dropped (the page says how many); the rest show who was named and whether the client was.

About $2 to $3 a find in DataForSEO, Claude and OpenAI credit.

**Who buys from you** (`brands.buyers`, Settings): up to five customer groups, one a line, the
most important first. Search numbers rank topics by how many people ask, which isn't who buys, so
when the groups are set the finder words its full questions for them (at least two thirds of the
intents, more for the groups higher up; none for a kind of buyer the list leaves out), and each
intent carries the group it is for (`buyer` in its evidence, shown as "For ..."). Each question is
for one group only, never two at once: real buyers ask as one of them. Search numbers
stay as the evidence behind each intent. **Pick the best 30** takes the groups' topics first, the
groups taking turns in priority order, then the general topics by demand, still with one topic
from each buying stage first. The groups show on the Prompts page and, for the client, in the
"How the questions are chosen" panel. Empty, everything goes by demand as before.

Short typed wordings carry no "UK" (`dropUk`): every assistant is asked from the UK, and people
rarely type it. Full questions keep it. It comes off only where it stands for the country ("in the
UK", or at either end), never from the middle, where it may be part of a name.

Intents (`prompt_ideas`) wait on the page with their evidence ("Asked about 1,900 times a month in
ChatGPT", "Google shows it under People also ask (UK)", "Your site showed for it on Google 120
times"), the quotes behind them and the ChatGPT test. Each can be renamed, its wordings edited and
ticked (two of three to start with), put in any group (or a new group for its stage) and set to
Track it or Not useful. Save choices adds each ticked wording to the end of its group as a prompt
tagged with the intent (`prompts.intent`), through the list editor's own save, so history works as
usual. On the AI page, Question by question counts an intent's wordings as one question ("Best
Shopify designer (2 wordings)"), all their answers together. Nothing is added on its own, and a
new find replaces the intents still waiting. Claude is used when `ANTHROPIC_API_KEY` is set, else
OpenAI. Fakes: `INSIGHTS_FAKE_AI=1`.

**Review the whole list** runs the same steps but also gives every prompt already tracked a
verdict (keep, reword with a better wording, or drop), with how often it named the client across
the assistants' latest runs, keeping about a third so trends carry on and a few neutral brand
checks; new intents fill only the gaps, within 45 prompts. **Use this list** applies the
verdicts in place (a kept prompt keeps its history; a reworded one starts a new trend) and adds
the new intents set to Track it. **Find new prompts only** leaves the list as it is.

The ChatGPT test asks the wording as a buyer would, then a second plain call lists the providers
the answer recommends (agencies, freelancers and studios for a service; brands and shops for a
shop), never the platform or tools it mentions, and the test is tried twice before it's marked
untested. Each intent also shows the sites ChatGPT read for it: where to get listed to be cited.
Every intent must be one whose answer recommends or compares providers, so the client's blog
traffic (platform facts, benchmarks) doesn't become prompts.

On a phone the dark admin bar folds its links (Download PDF, Runs, Prompts, Edit, Reports,
Schedule, Settings) into one **Admin** button at the top right, which opens them in a panel.

**Your pages the assistants cite** (`found.js`, `ownPagesOf`): the client's own pages cited in
each assistant's latest finished run, counted once an answer, each assistant in its own column and
an "In all" count (never a blended rate), with the pages people land on most in the latest GA4
audit that no assistant cites ("Visited but never cited"). The full table is on Found in AI (All
assistants); the Overview shows the top six under "What the AI reads", after the spotlight. Gemini
names sites, not pages, so its citations count against the homepage.

Each page in either table opens its own page (`/ai-all/?cited=<path>`, `citedPageOf` and
`citedPageTab`): how many of each assistant's latest answers link to it, the questions behind them
(each cell links to the first answer that cites it), the web searches the assistants ran before
those answers, and the other sites linked in the same answers. At the client link it is `ai/?cited=`.

Any site can be looked up the same way (`/ai-all/?site=<domain>`, `siteOf` and `siteTab`): whether
the assistants link to it, every page of it they link (subdomains included), assistant by
assistant, and the questions behind them. The "Look up a site" box on Found in AI goes there, as do
the domains under Where to get listed and Linked alongside it. When a question in the questions box
names a site (`sitesIn`, chat.js), the same facts are added for the answer (`siteFacts`).

**GA4 counting changes** (`brands.counting_change`, Settings: "GA4 started counting differently on" and "What changed"). A new site, a cookie banner or a new tag changes what Google Analytics counts, so a comparison across that day compares two ways of counting, not two periods. When the day falls between the start of the period before and the end of this one, `countingView` (audit.js, applied in `latestAudit` and `getAudit`) drops every GA4 "before" figure, so no GA4 change shows anywhere (cards, tables, the headline facts, the questions box). Search Console keeps its comparison. `countingNote` says why, beside the numbers on Visits, the Overview journey and the data check.

**Wrong facts needs proof.** For a flag whose description mentions the facts note, the scorer must copy the facts note sentence the answer contradicts (`note_line`); `cleanModelOutput` drops the flag unless that sentence is really in the note. Before this (scorer version 2) it flagged correct statements, such as the award wins.

## The link-up with docs: pictures and the case study pack (29 December 2026)

Steps 2 to 4 of `claude/link-up-build-spec.md`. For Anthony only: nothing here emails a client or changes
what a client sees, and every hook is caught so it can never fail the thing it hangs off.

- **At signing** (`worker/docs/index.js`, `afterSigned`): the client is found in insights by the quote's
  key (`brands.docs_key`), by its domain or by its name, or added as check-ins only (no prompts, not
  scheduled, no API spend). Its "before" pictures are queued. The website comes from `client.website` on
  the quote, or from the lead the quote names in `lead`. With no website the client is still linked, and
  the pictures start once an address is added on the Pictures page.
- **Pictures** (`pictures.js`, `/admin/brands/<slug>/pictures/`): the cron takes one small step a minute.
  First it finds the pages from the homepage: the homepage, a collection, a product and the basket on
  Shopify, or the homepage and the three most linked pages elsewhere. Then one whole-page picture a
  minute, on a phone and a desktop (`captureWhole` in `screen.js`). The page list is saved on the client
  so every stage photographs the same addresses; he can edit it. Stages: before, launch, d30, d90, now.
  Launch is queued by itself the day after `launch_date`. Now is the Take now button. The 30 and 90 day
  stages wait for the check-ins. A picture is tried three times (at once, after half an hour, after
  twelve hours), then marked as failed with the reason. The address is checked like a stranger's
  (`safeSite`, `readText`). No scores and no "changed" flag.
- **Case study pack** (`pack.js`, `/admin/brands/<slug>/pack/`): built on demand from the signed quote
  (title, scope lines, pages, dates), the invoices, the launch date and the pictures. Copy the brief
  gives a chat everything it needs to build the unlisted page. A switch records whether the client's
  written approval is needed (on by default). When Mark paid completes every stage of the signed quote,
  Anthony gets one notice (`brands.pack_told_at` makes it once). It never writes to the repo.
- **Lead to quote to won**: a quote with `"lead": "<lead token>"` moves that lead to Quoted when the
  quote is sent and Won when it is signed. Never backwards, and never from Not a fit.
- Tables: step 38 in `db.js` (`pictures`, and `docs_key`, `picture_pages`, `needs_approval`,
  `pack_told_at` on `brands`).
- Not checked on the live site at the time of writing: a real signing, and a real whole-page picture of
  a desktop page.
