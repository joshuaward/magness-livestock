# Magness Livestock Site Rebuild — Design

## Background

Magness Livestock is a livestock sale barn / auction house in Huron, South Dakota, running a hay auction site on East Hwy. 14 and a cattle sale barn at 105 Custer Ave. SE. The current site (magness.info) is six pages of hand-authored, FrontPage-era static HTML: no mobile responsiveness, no SEO basics, no analytics, hosted on legacy small-town shared hosting. The content itself — weekly sale prices, hay auction results, upcoming consignments, annual production sales, contact info — is entirely hand-typed with no structure behind it.

This project rebuilds the site with the same content and workflows, on a modern, mobile-first stack, backed by Google Sheets instead of a database or CMS, and demoed cheaply before any production hosting or DNS commitment.

## Goals

- Mobile-first, responsive design (top priority — ranchers check results from a phone, often outdoors).
- Preserve all existing content and workflows: sale days/times, phone numbers, address, weekly price results, consignments, production sales, hay auction results.
- Let barn staff keep entering results into a spreadsheet (no CMS to learn) while getting structured, filterable data.
- Migrate historical sale/hay data so it's not lost, structured enough to filter/sort by date and category.
- Fix SEO basics (titles, meta descriptions, robots.txt, sitemap.xml) and add basic analytics.
- Demo cheaply on GitHub Pages before committing to paid hosting or touching the live domain.

## Non-goals (for this phase)

- DNS or hosting cutover for magness.info — explicitly deferred (see Blockers).
- A CattleUSA.com embed — the current plain outbound link is kept as-is; embedding is a possible future improvement pending research into whether CattleUSA offers an embeddable/API option.
- A general-purpose CMS — only built if the Google Sheets approach proves insufficient.

## Data layer: Google Sheets

### Why Sheets over a CMS

Barn staff already know spreadsheets. Sheets avoids a new admin UI to teach, while still giving typed columns (versus the current free-text blobs) that support filtering, sorting, and future price-trend charts. If staff need richer editing (image uploads, etc.) later, a lightweight CMS is the fallback — not built now.

### Schema

One tab per content type, currently realized as separate Google Sheets files in a shared Drive folder — [Magness Livestock — Site Data](https://drive.google.com/drive/folders/1Vutbz4Nq2IawSdKNFXg0HivVjrA70egI) — rather than tabs of one workbook. See the tooling note under "Content migration" for why, and how to consolidate later if desired.

**`SaleReports`** — weekly category price-range results
`sale_date | category | price_low | price_high | price_display | unit | notes`
- `category` is free text (the barn's own terminology drifts week to week — no fixed enum).
- `price_low`/`price_high` are nullable numerics for filtering/sorting; `price_display` preserves the original phrasing verbatim (handles "up to $X", "$X and lower", and other non-range phrasing losslessly).
- `unit` is `cwt | head | pair`, inferred from context, defaulting to `cwt`.

**`SaleLots`** — individual Friday feeder-cattle lots
`sale_date | class | weight | color | price | notes`
- `class` is normally `Str`/`Hfr`; a small number of historical rows use a different `class` value (e.g. `Bred Cows`) for a non-standard hybrid table format — see "Known data quirks."

**`HayAuctionResults`**
`sale_date | quantity | quantity_unit | hay_type | price_low | price_high | price_unit | notes`
- `quantity_unit` is `load | bale` (bales cover both "small squares" and mixed fractional loads like "1/2 load").
- `price_unit` is `ton | bale`.

**`SaleSchedule`** — recurring and one-off announced sale events
`sale_name | sale_date | recurrence | time | location | notes`

**`ConsignmentLots`** — upcoming-sale consignor listings
`sale_date | consignor_location | head_count | class | color | weight_range | notes`
- `consignor_location` is a town name, not a person's name — that's what the source site publishes.

**`AnnualProductionSales`**
`ranch_name | offering | date_display | time | notes`
- `date_display` stays free text (e.g. "3rd Monday in February") since these are recurring phrases, not fixed calendar dates, and there are only a handful of rows — no sorting need that would justify a parsed date.

**`StaffContacts`**: `name | role | phone | notes`

**`BusinessInfo`** (key/value): office phone, fax, mailing address, hay auction address/terms, DTN note, CattleUSA URL/CTA, stock-pickup note.

### Fetch & refresh strategy

**Google Sheets API v4 with a service account**, not "publish to web" CSV export. The sheet stays private (shared only with the service account); the API returns clean structured JSON per tab, robust to formatting quirks; a public CSV export would require making the sheet public and is brittle to a renamed tab or shifted column. Staff never touch the credentials either way — this is a one-time setup cost on the build side, not something that changes how staff use the sheet.

Refresh behavior differs by hosting phase (see below):
- **Demo (GitHub Pages)**: build-time fetch only — the site is fully static. Freshness = how often it's rebuilt, not how often it's requested.
- **Production (later)**: on-request fetch with a ~5 minute server-side cache, so a staff edit shows up within minutes without needing a full rebuild.

## Tech stack

**Astro**, chosen because it ships zero JS by default — the single biggest lever for the mobile-performance requirement — and keeps the authoring model plain enough for occasional, solo maintenance. Rejected Next.js (more power than a 6-page site needs — that power is more concepts to hold in your head, not less) and 11ty + a hand-wired serverless function (more assembly required for the Sheets-fetching plumbing that Astro provides in one project).

Astro supports both fully static output and hybrid (static + on-demand) output from the same codebase — only a config/adapter change separates the two hosting phases below, not a rewrite.

## Hosting: two phases

### Phase 1 — Demo (now)

- **Astro `output: 'static'`** — every page, including data tables, prerenders at build time from the Sheets API.
- **GitHub Pages**, served from a **public** repo on your personal GitHub account (private-repo Pages requires a paid GitHub plan; a public repo costs nothing and exposes nothing sensitive — the sheet content is already public on the live site, and the service account key never enters the repo).
- **GitHub Actions** builds and deploys, with:
  - a `workflow_dispatch` manual trigger, for guaranteed-fresh data right before a client demo, and
  - a scheduled rebuild every ~30 minutes as a hands-off fallback.
  - Both are free and effectively unlimited on a public repo.
  - The service account key is stored as an encrypted GitHub Actions secret — never committed, never sent to the browser.
- Site URL: `https://<github-username>.github.io/magness-livestock/` (or an org equivalent) — exact GitHub account/org to be confirmed before the deploy step.
- No analytics in this phase (Vercel Web Analytics, below, is tied to Vercel hosting) — acceptable since this is an internal/client demo, not live traffic.

### Phase 2 — Production (later, pending client approval)

- Swap hosting to **Vercel** (Hobby tier, $0/mo for a site this size; Pro is $20/mo if ever needed).
- Flip Astro to hybrid output for the data-driven pages, restoring on-request fetch + 5-minute cache.
- Add **Vercel Web Analytics** — free on Hobby, cookieless (no consent banner needed), zero setup beyond enabling it. Gives the owner traffic visibility for the first time. GA4 remains a fallback if deeper detail (search terms, demographics) is ever wanted.
- Vercel gives free custom-domain support and automatic preview deployments for every push, which is what makes an eventual magness.info cutover straightforward once the domain/hosting access question (below) is resolved.

## SEO basics

- Unique, descriptive `<title>` and meta description on every page (4 of 6 current pages have empty titles).
- `robots.txt` and `sitemap.xml`, neither of which exist today.

## Content migration (completed for the data layer)

Historical Sale Reports and Hay Auction results were parsed directly from the live site's raw HTML (not just the rendered text) and loaded into the Sheets above:

- **Sale Reports**: the source page turned out to span 12 years (2014–2026, 747 dated entries), not "just over a year" as originally assumed, with meaningful formatting drift across that span (older entries mix category-price and lot-table formats within the same day-of-week; some embed a weight range inside the price text). Migrated the **last 2 years** (131 entries → 753 category-price rows + 2,180 individual lot rows) to keep the parser reliable and reviewable; older years can be backfilled later using the same scripts.
- **Hay Auction**: also ran back further than assumed (to 2016), so the same 2-year cutoff was applied for consistency (278 rows across 87 dates).
- **Consignments, Annual Production Sales, Contact Info**: these are current-state listings, not historical logs, so they were captured as-is (no date cutoff).

### Known data quirks (preserved, not corrected)

- A handful of `SaleReports` rows carry the source site's own typos/oddities verbatim (e.g. a literal "$2.40" entry) — kept faithfully rather than "fixed," per the instruction to match what the source data says.
- One historical date (2025-12-18) used a non-standard 3-column "consignor pair sale" table instead of the usual weight/color/price lot table; those rows are in `SaleLots` with `class` set to the pair-sale category (e.g. "Bred Cows") and the consignor name in `notes`, with `weight` left blank since that format doesn't report one.
- Three rows use an even rarer "sub-list under a bare category label" format (e.g. a "Yearlings:" heading followed by indented per-lot lines); these are pulled into `SaleLots` with a note flagging they're priced per pound rather than per hundredweight.

### Tooling note: why 9 Google Sheets files instead of 1 multi-tab workbook

The only Google Drive tool available for this build is whole-file upload (no Sheets API write/values access). That meant no way to write into named tabs of one existing spreadsheet — so each content type became its own spreadsheet file in a shared Drive folder instead, and the two largest tables (`SaleLots`, 2,180 rows) were split across two files each to stay under a safe single-upload size (`SaleLots (1 of 2)` / `(2 of 2)`). This can be consolidated into a single multi-tab workbook manually (Sheets → right-click a tab → *Copy to → existing spreadsheet*) or automated later once the production build's service account (Sheets API v4) is wired up.

## Blockers (not solved by this project — flagged for the owner)

- **Domain/hosting access for magness.info**: WHOIS doesn't expose an individual registrant name for the eNom domain registration, and the Portal Web Hosting account's current admin is unknown — likely whoever built the original site in the 2000s. Before any DNS or hosting cutover, confirm who currently has access to both accounts. This does not block the demo (GitHub Pages needs no changes to magness.info), only a future production cutover.
- **CattleUSA embed feasibility**: unresearched. The current plain outbound link is kept as-is for now.

## Open items before build

- Confirm the GitHub account/org the demo repo should live under (affects the Pages URL and Astro `base` path).
