# Client documents

Quotes, contracts and invoices on their own subdomain, `docs.anthonyis.uk` (a custom domain on the
site worker): `/quote/<token>/`, `/quote/<token>/contract/`, `/invoice/<token>/` and `/admin/`. Each
link is unguessable. Every document is one A4 sheet, the same on screen and in the PDF.

## How it fits together

- **Pages** are rendered by the site worker (`worker/docs/`): `quote.js`, `contract.js` (terms in
  `terms.js`), `invoice.js`, `admin.js`, with shared styles in `shared.js`.
- **Data** lives in Anthony's Google Drive, not in this public repo: one JSON file per document in
  *Anthonyis Management > Website documents data*, named `<name> [<token>].json`, plus
  `settings.json` (bank details and Anthony's signature).
- **The Drive bridge** (`apps-script/Code.gs`) is a Google Apps Script web app running as Anthony.
  The worker uses it to read and write the JSON, save PDFs into the Quotes, Contracts (Signed) and
  Invoices (tax-year) folders, and send client emails from his Gmail.
- **Speed**: calls to the bridge take a second or more, so page views read a copy kept in
  Cloudflare's cache for up to a minute (`bridge.js`, "Short-lived copies"). Changes go to Drive
  first and then update the copy; anything that changes a document reads the latest from Drive
  first. Copies are encrypted with a key made from `DOCS_SECRET`. A file edited by hand in Drive can
  take up to a minute to show. The bridge's `listFast` keeps `index.json` in the data folder so the
  admin lists only open files that changed.
- **PDFs** come from Cloudflare Browser Rendering (`pdf.js`), from the same HTML as the pages,
  printed at 90% so an A4 page holds about what the sheet shows on screen.
- **Design** follows Figma (New Site 26 > .docs page): the sheet, type sizes, boxed lists, stage
  blocks, admin rows and emails are built from the components there. Sizes live in `shared.js`
  (`CSS`) and `emails.js`; change Figma first, then match it here.
- **Stage blocks** (`stageBlocks` in `shared.js`, `nextSteps` in `quote.js`) show the three steps
  of starting a project and which one the client is on: step 1 on the quote, step 2 on the contract,
  step 3 above the signed contract and on the signed quote. The deposit invoice button only appears
  once that invoice has been sent, so a client never opens a draft.
- **Codes and notices** (signing codes, admin login, "signed" notices) go through Resend (`mail.js`).
- **Emails**: every email's wording and HTML is in `emails.js` (plain text and HTML from the same
  copy): logo and document label across the top, key facts, numbered "what happens next" boxes, a
  full-width blue button, then the signature without a logo and the legal footer. The Gmail
  signature (the logo and the award line only, as he signs off by hand) is on the samples page
  to copy, and ends replies sent from the Leads page.
- **Enquiry emails**: the contact form (`worker/enquiry.js`) sends the enquiry to Anthony and a
  "Thanks for getting in touch" reply to the sender. The reply goes to an unchecked address, so it
  carries nothing they typed except a plain first name, each address gets at most one a day, and the
  form allows three sends a minute per visitor (`ENQUIRY_RL` in `wrangler.jsonc`). Junk that gets
  past the honeypot is caught by `automated()` and by a Cloudflare Turnstile check (hidden unless
  Cloudflare wants a tick; its script loads only when someone starts the form; the email to Anthony
  says how it went). In `automated()`: obvious bot sends are dropped quietly, and a message
  that is only a link still reaches Anthony, marked "[Possible spam]", with no thank-you sent.
- **Leads** at `/admin/leads/` (`leads.js`): every contact-form enquiry is saved as a lead (one JSON
  file in the data folder, type `lead`), and others can be added by hand. Statuses: New, Replied,
  Call booked, Quoted, Won, Not a fit, plus a note. Each lead has a reply box: the reply is sent
  from Anthony's Gmail through the bridge (so it is in Sent, and their answer comes back to his
  inbox), with his signature and their message quoted underneath, and the lead moves to Replied.
  The button in the enquiry email opens that lead with the box ready (`/admin/leads/?reply=TOKEN`).
  An email link (`mailto:`) can't choose which mail app opens, which is why the reply is sent from
  the page. Leads that don't become projects are deleted after two years (six for clients), as the privacy notice says. The
  form's unticked "occasional news" box is recorded on the lead with its wording and date: that is
  the news list and the record of consent. Deleting uses the bridge's `remove` action; a bridge
  deployed before that action wipes the lead's details instead and leaves an empty file.
- **Reject from the email** (`reject.js`, 2 January 2027): the enquiry email and the store snapshot
  email to Anthony carry a second button, "Reject this enquiry". It opens `/lead/TOKEN/reject/` with
  one button; pressing it moves the lead to Not a fit with no login, and the page then offers Undo
  (`/lead/TOKEN/restore/`). The link is signed with `DOCS_SECRET` for that one lead and works for 30
  days. Opening it changes nothing, because mail apps and spam scanners open links by themselves: only
  the button on the page (a POST from this site) does. A lead marked Won can't be rejected this way.
  If the snapshot email has not gone yet it is not sent; the snapshot stays on the lead.
- **Store snapshot** (`worker/insights/snapshot.js`, 29 December 2026): an enquiry that gives a
  website gets a snapshot of that store, queued by the form and worked through by the insights cron
  a few minutes later. It reads the homepage for the platform, the Shopify theme (name, version,
  Theme Store or not), the apps that show in the page's code, schema, llms.txt and which AI
  crawlers robots.txt shuts out, and takes a phone screenshot and the whole page. It goes in the
  lead and in an email. The enquiry email itself is never held: it goes the moment the form is sent. (For a few hours on 29 December it
  waited for the snapshot so the two came as one. Two live tests brought no email, so it went back.) The
  snapshot follows in its own short email when it is done. If that email will not send with the phone
  screenshot in it, two tries and it goes without the picture and says so. An enquiry email still
  waiting from the held version is sent the same way. The sender's thank-you and the lead are immediate. The same snapshot sits on the lead, with
  a button on the row (Snapshot, Take a snapshot or Retry snapshot) and Take again inside. A lead
  added by hand gets its snapshot by itself (no email, no daily cap). No model is asked anything, so it costs nothing: the ChatGPT question is
  kept for paying clients (Anthony, 29 December 2026). Possible-spam enquiries get none, five a
  day at most run by themselves, and only a public site of the lead's own is opened (no IP
  addresses, local names, social profiles or this site). The data lives in the insights database
  by the lead's token (the address and what was found; what the form sent is there only for the
  minutes its email is waiting, and is wiped as the email goes) and is deleted with the lead. Pictures are served to the signed-in admin only, at
  `/admin/leads/snapshot/<token>/phone.jpg` and `tall.jpg`. Part of the link-up plan in the
  project doc `claude/link-up-build-spec.md`.
- **Samples** at `/admin/samples/` (admin only, `samples.js`): every kind of quote, contract, invoice
  and email filled in for a made-up client, with PDFs, plus the Gmail signature to copy. The comment
  tool runs on these pages only. Its comments are public GitHub issues, so samples must stay fictional
  and real documents never load it.

## The flow

1. A quote's JSON goes into the data folder (Claude writes it from what Anthony says).
2. Anthony checks it at `docs.anthonyis.uk/admin/` and presses **Send quote**: the PDF is saved to Quotes and the
   client gets an email from his Gmail with the link and the PDF.
   Each admin row shows who that is under the project (`client.contact`), and every button that emails a
   client takes two presses: the second one reads "Send to name@client?".
3. The client presses **Accept quote**, fills in their company details, signs (draw, type or upload)
   and confirms with a code emailed to them.
   The form also asks for their VAT number, which goes on their invoices; it is optional unless
   the quote sets `client.vatRequired`.
   The contract only says where their company is registered if the quote sets
   `client.jurisdiction` (for example "England and Wales" or "Ireland"); otherwise it gives the
   company number and registered office without naming a country.
4. The contract is stored exactly as signed, the signed contract and quote PDFs go to Drive and to
   the client, and the deposit invoice is drafted. Anthony gets a notice.
5. Anthony checks the invoice and presses **Send invoice**: the PDF goes into Invoices > `26:27`
   (tax year ends 31 January) and to the client. Later stages are one click each from the admin page.

## Overdue reminders

`reminders.js`, run by the worker's cron. Each unpaid invoice gets one gentle reminder, on the first
working day after its due date, at 9:30am UK time, to the same addresses as the invoice, with the PDF
attached again. Working days skip weekends and bank holidays in England and Wales, and nothing goes
from 24 December to 1 January (those wait for the first working day of January). There is no
reminder before the due date and never a second one.

- Mark paid stops it. In admin, an overdue row shows the reminder date, or when it went.
- The invoice's ··· menu has "Don't send a reminder" (undo with "Send the reminder after all") and,
  once overdue, "Send the reminder now".
- The invoice records `state.reminderSentAt` (and `state.noReminder` when switched off).
- Set `DOCS_REMINDERS` to `off` in Cloudflare to stop all reminders.
- Client emails greet a shared mailbox ("Accounts", "Accounts Payable", "Finance" and the like) with
  "Hello," rather than by that name (`greeting` in `emails.js`).

## Settings

Worker (Cloudflare dashboard > Worker > Settings > Variables and secrets). Add them as secrets:
plain-text variables set in the dashboard are wiped by the next deploy.

| Name | Type | What |
| --- | --- | --- |
| `DOCS_SECRET` | secret | Long random string; signs code and login cookies |
| `BRIDGE_URL` | secret | The Apps Script web app URL (ends `/exec`) |
| `BRIDGE_KEY` | secret | Shared with the bridge's `BRIDGE_KEY` script property |
| `RESEND_API_KEY` | secret | Already set for the enquiry form |
| `TURNSTILE_SECRET` | secret, optional | The enquiry form's spam check (Cloudflare Turnstile widget secret key). Without it the check is off |
| `ADMIN_EMAIL` | secret, optional | Where admin login codes go; defaults to hello@anthonyis.uk |

`wrangler.jsonc` adds the `BROWSER` binding and `nodejs_compat` for the PDFs, `DOCS_HOST`, and the
rate limits.

The Drive bridge's `email` action sends `html` as the email's HTML body (Code.gs). After changing
Code.gs, deploy a new version: Deploy > Manage deployments > edit > Version: New version > Deploy.
The web app URL stays the same.

## Security

- **Links**: each document has a random 128-bit token. Pages and PDFs are never indexed, cached,
  framed or passed on as a referrer.
- **Pages** carry a strict Content Security Policy: only scripts with that response's nonce run, and
  pages only talk to this site (`security.js`). Plus nosniff, HSTS, COOP and a Permissions-Policy.
- **Signing** needs a one-time code emailed to the signer, valid 10 minutes, five tries. Only the
  address the quote went to, or the same company email domain, can sign (webmail domains: the exact
  address only). Someone else? Add them to the quote's `contract.signers`, as an address or
  `"@domain"`.
- **Admin** login is a one-time code to `ADMIN_EMAIL`, lasting 14 days per browser, with a notice
  email after every login (time, IP, place, browser). **Withdraw** on the admin page turns off a
  document's link straight away (Restore turns it back on). Signed contracts can't be withdrawn.
- **POSTs** are only accepted from pages on this site (Origin check) and as JSON.
- **Rate limits** per IP: 60 page views, 20 posts and 10 fresh PDF renders a minute, and 5 guesses
  a minute at any one code (`DOCS_RL_*` bindings). PDFs are cached by content, so a repeat download
  costs nothing.
- **Secrets** live in Cloudflare (worker) and the script's properties (bridge), never in this repo.
  Changing `DOCS_SECRET` logs everyone out and cancels any codes in flight.
- **Data** stays in Anthony's Google Drive. The bridge only answers requests carrying its key.

## Data format

Quote:

```json
{
  "type": "quote", "token": "…", "key": "SaltwaterSupply", "seq": 1, "number": "SaltwaterSupply_01",
  "client": { "name": "Saltwater Supply Co.", "legalName": "", "companyNumber": "", "address": "",
              "contact": { "name": "Sam Taylor", "email": "sam@example.com" } },
  "issued": "2026-11-11", "validUntil": "2026-12-11",
  "title": "Shopify store redesign and design system",
  "overview": { "heading": "…", "paragraphs": ["…"] },
  "scope": { "heading": "What I'll design", "items": [{ "title": "…", "body": "…", "hours": 12 }] },
  "pages": { "heading": "Mobile and desktop", "items": [{ "name": "Homepage", "note": "" }] },
  "proof": {
    "work": { "heading": "…",
              "items": [{ "client": "…", "meta": "Sector · Month Year", "claim": "…", "proof": "…",
                          "builtBy": "…", "image": "brand-folder",
                          "badge": "badge-winner-2026", "badgeAlt": "… winner: …" }] },
    "team": { "heading": "…", "image": "anthony", "imageAlt": "…", "paragraphs": ["…"],
              "stats": [{ "figure": "2×", "label": "…", "note": "…" }, { "figure": "5.0", "label": "…", "stars": true }],
              "quotes": [{ "text": "…", "cite": "Name, Role, Company · Year", "name": "Company", "logo": "logo-file", "ratio": 4.81 }],
              "brands": { "heading": "…", "logos": [{ "name": "Company", "logo": "logo-file", "ratio": 2.63 }] } }
  },
  "pricing": { "type": "scoped | fixed | hourly", "rate": 8000, "fixed": 400000 },
  "stages": [{ "label": "Deposit", "percent": 50, "due": "Before work begins" }],
  "revisions": "…", "builtBy": "Your developer", "fromClient": "…",
  "contract": { "optional": ["A"], "completionPoint": "…", "revisionRounds": "…",
                "startDate": "", "competitor": { "months": 12, "sector": "…" } },
  "state": { "status": "draft" }
}
```

Money is in pence. VAT is 20%, unless the quote sets `"noVat": true` for work outside the scope of
UK VAT (a US client, confirmed by the accountant in December 2026). Then the quote, contract,
invoices and emails charge no VAT and drop "+ VAT", and invoices drafted from the quote carry the
flag. Optional contract clauses: A third-party development, B contractor status, C competitor
restriction.

House rules for every quote:

- **Scope lines:** the design system, the page design and the prototype are always separate lines,
  each with its own hours. Never roll them into one line such as "design system, sections and page
  design".
- **Client details:** set `client.jurisdiction` only when you know where the company is registered,
  and `client.vatRequired` when the client is VAT registered, so signing asks for the number.
- **Pages:** keep "within Shopify's constraints" on account pages.
- **Proof pages:** `proof` is optional, for a new client (1 January 2027, first used on the two DOSE
  quotes). Two black pages, so the proof travels with the price to whoever signs it off: `work`,
  then `team`. They are made of the homepage's own parts, in its colours and type (his feedback on
  the first, white version: black, a grid not a list, the tiles' type to match the homepage, and
  two pages not one). Either page can be left out, and so can any part of one.
  - **Where they sit:** after the costs and before the next steps. The proof falls between the
    price and the Accept button, and the next steps close the quote (his idea: "might bookend the
    pdf nicely").
  - **Pages of a document, not of the site** (his words: "this is not a page of the website"). No
    links, no calls to action, and no keyword line over a heading unless a page is given an
    `eyebrow`.
  - **Words come from the site**, so a claim reads the same everywhere. Each case study is its card
    from the work page: `client`, `meta`, `claim` and `proof`, word for word from its record in
    `src/data/work.ts`. Headings, numbers, client quotes and brands are the homepage's
    (`src/data/home.ts`), and a client's words are in `src/data/testimonials.ts`. Only case studies
    that are listed on the live site.
  - **`work`:** the case studies, two across. Four fill an A4 page; a fifth starts another page.
    `image` is the brand's folder name: its tile is `public/track-record/<image>.jpg`, the lifestyle
    photo beside the store on a phone, made from the card's own two images by
    `python3 scripts/track-record-tiles.py <brand>`. Make a brand's tile the first time it is used,
    and again if its card images change. `badge` puts an award badge in the tile's corner, as the
    card has (`public/track-record/<badge>.png`).
  - `builtBy` only where the case study carries a "Built by" credit. Tim is named to clients as
    "Tim at Cartmasters"; the site itself credits Cartmasters.
  - **`team`:** the portrait (`image`, a file in `public/track-record/`, made by the same script with
    `--site`) beside the heading and a few lines, then `stats` (a blue `figure`, its `label`, and
    under the line a `note`, or five stars with `"stars": true`), `quotes` and `brands`. A quote's
    `text` has no quote marks: the page adds them. A `logo` is a file in `public/logos/`, and
    `ratio` is its artwork's width over its height (from the SVG's viewBox), which sizes every logo
    to the same visual weight, as the homepage does. A brand with no `logo` shows as its name.
  - **In the PDF** each proof page fills an A4 page edge to edge: those pages have no margin
    (`@page proof`), the panel is 297mm / `PDF_SCALE` tall, and any room left over is shared
    between the rows of cards or the team page's blocks. The content must fit one page, or it runs
    on to a page that is only part black. With the site's card text it does, with room to spare;
    check the PDF when a quote's proof pages carry anything longer. That is the PDF the docs system
    makes (the Download PDF button and the email attachment). Printed straight from a browser, the
    pages are black panels inside the page margins and do not fill a page each: a fallback only.
  - Client documents are served by the worker, not built by Astro, which is why the pictures are
    plain files in `public/`.
  - Proof only: nothing about what the client should do with their own store.
  - The sample (`/admin/samples/quote-proof/`) uses made-up stores, people and pictures, as all
    samples do.
- **PDF pages:** costs and payment are kept whole and full width. They share a page with what comes
  before when they fit there, and start a new one when they don't (1 January 2027; before that they
  always started a new page). The closing part (next steps, small print, company details) always
  starts the last page, with the next steps at the top and the small print and company details at
  the foot of the page.
- **The bar above a quote (agreed with Anthony from a mock-up, 2 January 2027):** on screen
  the bar above the sheet stays at the top while the page scrolls. It carries the total, the PDF
  and, while the quote can be accepted, a small Accept button that goes where the main button goes.
  With the proof pages in, the main button is nine or ten phone screens down.
  - No Accept on a review copy, an expired quote or a signed one. The total and the PDF stay.
  - On a phone it leads with the total and shortens its labels to stay on one row: "PDF", and
    "Accept" under 390px or on an hourly estimate ("Est."). The full names stay for screen readers.
  - It is 56px high on a phone and 60px on a desktop, and it lets go on a screen under 480px high
    (a phone on its side).
  - At the top, not the bottom: pressing Accept on a sent quote records it as accepted, so the
    button should not sit under a scrolling thumb.
  - It sits outside the sheet, so the sheet is the same as the PDF. It is hidden in print and it
    needs no script. Contracts and invoices keep their plain bar.
  - On the samples pages the samples' own bar stops sticking when the document has this one.
- **Length:** a quote's "Pages and sections included" list (`pages`) is optional. On the DOSE
  quotes it was folded into the scope lines, which already named every page, to bring the PDF from
  7 pages to 6.
- **Email note:** `emailNote` is optional. When set, the quote email shows that line under the key
  facts, for something this client needs to know before opening the quote (a VAT question, say).
  A blank line in it starts a new paragraph.
- **For review:** `"forReview": true` sends a quote to look over. The page, PDF and email have no
  Accept button, the contract link goes back to the quote, and signing is refused. To let the client
  accept, remove the flag (or issue the final quote).
- **Quotes in one email:** when a client asks for options, the lead quote lists the others' tokens
  in `"sendWith": ["…"]`, and each of those sets `"sendVia": "<lead quote number>"`. Sending the
  lead quote sends one email with every quote's facts, button and PDF, and marks them all sent. A
  `sendVia` quote has no Send button of its own. All must be for the same contact. Optional on each:
  `"option": { "name": "Price A", "covers": "All templates" }` for its label in the email, and
  `"emailTitle"` on the lead quote for the subject line.

Invoice (`kind` "stage" with `lines`, or "itemised" with `items` priced at `rate`):

```json
{
  "type": "invoice", "token": "…", "key": "SaltwaterSupply", "seq": 4, "number": "SaltwaterSupply_04",
  "issued": "2026-11-30", "due": "2026-12-14", "project": "Design support, November",
  "kind": "itemised", "rate": 8000,
  "items": [{ "date": "2026-11-03", "description": "Size guide page design", "hours": 6 }],
  "client": { "name": "Saltwater Supply Co.", "legalName": "…", "address": "…", "contact": { "name": "…", "email": "…" } },
  "state": { "status": "draft" }
}
```

## Changing the contract wording

Edit `terms.js` and bump `CONTRACT_VERSION`. Signed contracts are kept as a snapshot of the page at
the moment of signing, so changes never alter one already signed.

## The link-up with insights (29 December 2026)

Two optional fields on a quote's JSON, set when the quote is made from an enquiry:

- `"lead": "<lead token>"`: the lead this quote came from. Sending the quote moves that lead to Quoted and
  signing moves it to Won (never backwards, never from Not a fit). The lead's website is also where the
  client's "before" pictures are taken when the contract is signed.
- `"client": { "website": "example.co.uk" }`: the client's store, when there is no lead to take it from.

Signing, sending and Mark paid each run their link-up step after the response, and each is caught, so a
failure there never fails the action. The detail is in `worker/insights/README.md`.
