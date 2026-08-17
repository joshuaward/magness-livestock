# Magness Livestock Demo Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Astro site that reads Magness Livestock's data from Google Sheets and deploy it as a static demo on GitHub Pages.

**Architecture:** Astro in fully static output mode. A small data layer (`src/lib`) authenticates to the Google Sheets API v4 with a service account and fetches each of the 9 sheets at build time; page components consume typed, parsed rows from that layer. A shared layout provides mobile-first responsive nav/footer and per-page SEO tags. GitHub Actions builds and deploys to GitHub Pages on a manual trigger and a 30-minute schedule.

**Tech Stack:** Astro (static output), TypeScript, `googleapis` (Sheets API v4 client), Vitest (unit tests for the data layer), `@astrojs/sitemap`, GitHub Actions + GitHub Pages.

## Global Constraints

- Mobile-first responsive design is the top priority — every page must render correctly at 375px width with no horizontal overflow.
- Fully static output (`output: 'static'` in `astro.config.mjs`) — no server, no adapter. GitHub Pages cannot run one.
- Data comes only from the 9 Google Sheets already populated (see spreadsheet IDs in Task 2) via the Sheets API v4 with a read-only service account — never the "publish to web" CSV approach.
- Every page needs a unique `<title>` and meta description (current site has 4 of 6 pages with empty titles — do not repeat that).
- `robots.txt` and `sitemap.xml` must exist and reference each other.
- Do not touch magness.info DNS or hosting — this deploys only to GitHub Pages.
- Site will be served from a subpath (`/magness-livestock/`), not the domain root — every internal link and asset path must respect Astro's `base` config, not be hardcoded to `/`.

---

## Prerequisite (human task, not delegable to a coding agent)

Before Task 4 can be verified against live data, a Google Cloud service account must exist with read access to all 9 sheets. This requires clicking through the Google Cloud Console — hand this to the user or do it yourself outside the coding session:

1. Go to https://console.cloud.google.com/, create a new project (e.g. "magness-livestock-site").
2. Enable the "Google Sheets API" for that project (APIs & Services → Library → search "Google Sheets API" → Enable).
3. Create a service account (APIs & Services → Credentials → Create Credentials → Service Account). Name it e.g. `sheets-reader`. No project roles needed.
4. Create a JSON key for that service account (open the service account → Keys → Add Key → JSON) and download it.
5. Open the JSON key file and copy the `client_email` value (looks like `sheets-reader@magness-livestock-site.iam.gserviceaccount.com`).
6. In Google Drive, open the **Magness Livestock — Site Data** folder (https://drive.google.com/drive/folders/1Vutbz4Nq2IawSdKNFXg0HivVjrA70egI), select all 9 files, right-click → Share → paste the `client_email` → set role to **Viewer** → Share.
7. Save the full JSON key file contents somewhere safe — Task 1 needs it in a local `.env` file, and Task 9 needs it as a GitHub Actions secret. Do not commit it.

Tasks 1–8 (scaffolding, data layer, layout, pages, SEO) can be built and unit-tested without this. Tasks 9–10 (the build-time integration check and the deploy workflow) need it.

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`
- Create: `astro.config.mjs`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `src/pages/index.astro` (placeholder, replaced in Task 8)

**Interfaces:**
- Produces: an Astro project buildable with `npm run build`, dev server with `npm run dev`, tests with `npm run test`.

- [ ] **Step 1: Initialize npm and install dependencies**

```bash
cd /Users/joshuaward/Documents/dev/magness-livestock
npm init -y
npm install astro @astrojs/sitemap googleapis
npm install -D typescript vitest
```

- [ ] **Step 2: Write `package.json` scripts**

Edit `package.json` so the `"scripts"` key is exactly:

```json
{
  "scripts": {
    "dev": "astro dev",
    "build": "astro build",
    "preview": "astro preview",
    "test": "vitest run"
  }
}
```

- [ ] **Step 3: Write `astro.config.mjs`**

```js
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  output: 'static',
  site: 'https://YOUR_GITHUB_USERNAME.github.io',
  base: '/magness-livestock',
  integrations: [sitemap()],
});
```

Note the two `YOUR_GITHUB_USERNAME` placeholders in `site` — replace both with the real GitHub username or org once known (per the design doc's "Open items before build"). Leaving `base` as `/magness-livestock` matches this repo's directory name.

- [ ] **Step 4: Write `tsconfig.json`**

```json
{
  "extends": "astro/tsconfigs/strict",
  "include": [".astro/types.d.ts", "**/*"],
  "exclude": ["dist"]
}
```

- [ ] **Step 5: Write `.gitignore`**

```
node_modules/
dist/
.env
.astro/
```

- [ ] **Step 6: Write `.env.example`**

```
# Full contents of the Google service account JSON key (single line, no quotes needed if using dotenv's default parsing — wrap in single quotes if your shell mangles it)
GOOGLE_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"...","private_key":"...","client_email":"..."}
```

- [ ] **Step 7: Write a placeholder home page so the build succeeds**

```astro
---
---
<html>
  <body>
    <h1>Magness Livestock</h1>
  </body>
</html>
```

Save as `src/pages/index.astro`.

- [ ] **Step 8: Verify the project builds**

Run: `npm run build`
Expected: `dist/index.html` is created, command exits 0.

- [ ] **Step 9: Commit**

```bash
git add package.json package-lock.json astro.config.mjs tsconfig.json .gitignore .env.example src/pages/index.astro
git commit -m "Scaffold Astro project with static output"
```

---

### Task 2: Sheets config and pure parsing helpers

**Files:**
- Create: `src/lib/config.ts`
- Create: `src/lib/parse.ts`
- Test: `src/lib/parse.test.ts`

**Interfaces:**
- Produces: `SPREADSHEET_IDS` (object of string IDs), `toNumber(value: string | undefined): number | null`, `rowsToObjects(values: string[][]): Record<string, string>[]`.

- [ ] **Step 1: Write `src/lib/config.ts`**

```ts
export const SPREADSHEET_IDS = {
  saleReports: '1B8qubor3pn2yBlIEfSPbc8UMvfXOeI5JfK0ssNvCGgg',
  saleLots1: '1zZWrdZzQ6pwbDN9noprUTooIviom_Dzt8WgnPhu1O6I',
  saleLots2: '1yxr-SUgqZa9QMc0WMBm3pXgkHRxQowjEsZmNy2OKVcA',
  hayAuctionResults: '1_xsn36hRi-jithpp98WXcNp3nh0irJ4E-d6V-sR0gB8',
  saleSchedule: '1GBfnT-JhPYm__g5nzWR4clcAAJSbLHXqVx08wM6kHbg',
  consignmentLots: '1ssfvYCnn3WDU412wYakVBClm-WIRKUtzQmt7XIfFZAI',
  annualProductionSales: '1hRkvENKhCjtVaXE25kmTkZJ4vk25EN6npHkCTCJ5wso',
  staffContacts: '15DNtvygmF9Y_JX8vmr3KhLM5pf-HoXg6M_EGLN3tdrM',
  businessInfo: '1ItXDp06NnpsJ7dnvv0tM5RJzLYD7biaeWzJzDja01lY',
} as const;
```

- [ ] **Step 2: Write the failing test for `parse.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { toNumber, rowsToObjects } from './parse';

describe('toNumber', () => {
  it('parses a numeric string', () => {
    expect(toNumber('180.5')).toBe(180.5);
  });
  it('returns null for empty string', () => {
    expect(toNumber('')).toBeNull();
  });
  it('returns null for undefined', () => {
    expect(toNumber(undefined)).toBeNull();
  });
});

describe('rowsToObjects', () => {
  it('maps header row to keys for each data row', () => {
    const values = [
      ['sale_date', 'category', 'price_low'],
      ['2026-08-13', 'Fat Cows', '169.0'],
    ];
    expect(rowsToObjects(values)).toEqual([
      { sale_date: '2026-08-13', category: 'Fat Cows', price_low: '169.0' },
    ]);
  });
  it('returns empty array when there is only a header row', () => {
    expect(rowsToObjects([['sale_date', 'category']])).toEqual([]);
  });
  it('returns empty array for empty input', () => {
    expect(rowsToObjects([])).toEqual([]);
  });
  it('fills missing trailing cells with empty string', () => {
    const values = [
      ['sale_date', 'category', 'notes'],
      ['2026-08-13', 'Fat Cows'],
    ];
    expect(rowsToObjects(values)).toEqual([
      { sale_date: '2026-08-13', category: 'Fat Cows', notes: '' },
    ]);
  });
});
```

Save as `src/lib/parse.test.ts`.

- [ ] **Step 3: Run the test to verify it fails**

Run: `npm run test -- parse.test.ts`
Expected: FAIL — `Cannot find module './parse'` (file doesn't exist yet).

- [ ] **Step 4: Write `src/lib/parse.ts`**

```ts
export function toNumber(value: string | undefined): number | null {
  if (value === undefined || value.trim() === '') return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
}

export function rowsToObjects(values: string[][]): Record<string, string>[] {
  if (values.length < 2) return [];
  const [header, ...rows] = values;
  return rows.map((row) => {
    const obj: Record<string, string> = {};
    header.forEach((key, i) => {
      obj[key] = row[i] ?? '';
    });
    return obj;
  });
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm run test -- parse.test.ts`
Expected: PASS, 5 tests passing.

- [ ] **Step 6: Commit**

```bash
git add src/lib/config.ts src/lib/parse.ts src/lib/parse.test.ts
git commit -m "Add spreadsheet config and pure parsing helpers"
```

---

### Task 3: Google Sheets API client

**Files:**
- Create: `src/lib/sheets.ts`

**Interfaces:**
- Consumes: `rowsToObjects` from `src/lib/parse.ts`.
- Produces: `fetchSheetRows(spreadsheetId: string, range: string): Promise<Record<string, string>[]>`.

- [ ] **Step 1: Write `src/lib/sheets.ts`**

```ts
import { google } from 'googleapis';
import { rowsToObjects } from './parse';

let cachedAuth: InstanceType<typeof google.auth.JWT> | null = null;

function getAuth() {
  if (cachedAuth) return cachedAuth;
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON environment variable is not set');
  }
  const credentials = JSON.parse(raw);
  cachedAuth = new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  });
  return cachedAuth;
}

export async function fetchSheetRows(
  spreadsheetId: string,
  range: string
): Promise<Record<string, string>[]> {
  const sheets = google.sheets({ version: 'v4', auth: getAuth() });
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range });
  return rowsToObjects(res.data.values ?? []);
}
```

This function isn't unit tested directly (it requires live credentials and network access) — Task 9 verifies it end-to-end against the real sheets during the first full build. The logic that can go wrong without a network (header/row mapping, number parsing) is already covered by Task 2's tests.

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/sheets.ts
git commit -m "Add Google Sheets API v4 client"
```

---

### Task 4: SaleReports and SaleLots data fetchers

**Files:**
- Create: `src/lib/saleReports.ts`
- Test: `src/lib/saleReports.test.ts`

**Interfaces:**
- Consumes: `fetchSheetRows` from `src/lib/sheets.ts`, `toNumber` from `src/lib/parse.ts`, `SPREADSHEET_IDS` from `src/lib/config.ts`.
- Produces: `SaleReportRow` type, `SaleLotRow` type, `parseSaleReportRow(row): SaleReportRow`, `parseSaleLotRow(row): SaleLotRow`, `getSaleReports(): Promise<SaleReportRow[]>`, `getSaleLots(): Promise<SaleLotRow[]>`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { parseSaleReportRow, parseSaleLotRow } from './saleReports';

describe('parseSaleReportRow', () => {
  it('parses a standard row', () => {
    const row = {
      sale_date: '2026-08-13',
      category: 'Fat Cows',
      price_low: '169.0',
      price_high: '180.5',
      price_display: '$169.00-$180.50',
      unit: 'cwt',
      notes: '',
    };
    expect(parseSaleReportRow(row)).toEqual({
      saleDate: '2026-08-13',
      category: 'Fat Cows',
      priceLow: 169.0,
      priceHigh: 180.5,
      priceDisplay: '$169.00-$180.50',
      unit: 'cwt',
      notes: '',
    });
  });

  it('handles a null price_low (e.g. "and lower" phrasing)', () => {
    const row = {
      sale_date: '2026-08-13',
      category: 'Low Yield/Blemish Cows',
      price_low: '',
      price_high: '146.0',
      price_display: '$146.00 and lower',
      unit: 'cwt',
      notes: '',
    };
    expect(parseSaleReportRow(row).priceLow).toBeNull();
  });
});

describe('parseSaleLotRow', () => {
  it('parses a standard lot row', () => {
    const row = {
      sale_date: '2026-06-05',
      class: 'Str',
      weight: '1184.0',
      color: 'blk',
      price: '286.5',
      notes: '',
    };
    expect(parseSaleLotRow(row)).toEqual({
      saleDate: '2026-06-05',
      lotClass: 'Str',
      weight: 1184.0,
      color: 'blk',
      price: 286.5,
      notes: '',
    });
  });

  it('handles a blank weight (pair-sale rows)', () => {
    const row = {
      sale_date: '2025-12-18',
      class: 'Bred Cows',
      weight: '',
      color: 'blk SM',
      price: '3000.0',
      notes: 'consignor: Kopriva Angus',
    };
    expect(parseSaleLotRow(row).weight).toBeNull();
  });
});
```

Save as `src/lib/saleReports.test.ts`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- saleReports.test.ts`
Expected: FAIL — `Cannot find module './saleReports'`.

- [ ] **Step 3: Write `src/lib/saleReports.ts`**

```ts
import { fetchSheetRows } from './sheets';
import { toNumber } from './parse';
import { SPREADSHEET_IDS } from './config';

export interface SaleReportRow {
  saleDate: string;
  category: string;
  priceLow: number | null;
  priceHigh: number | null;
  priceDisplay: string;
  unit: string;
  notes: string;
}

export interface SaleLotRow {
  saleDate: string;
  lotClass: string;
  weight: number | null;
  color: string;
  price: number | null;
  notes: string;
}

export function parseSaleReportRow(row: Record<string, string>): SaleReportRow {
  return {
    saleDate: row.sale_date ?? '',
    category: row.category ?? '',
    priceLow: toNumber(row.price_low),
    priceHigh: toNumber(row.price_high),
    priceDisplay: row.price_display ?? '',
    unit: row.unit ?? '',
    notes: row.notes ?? '',
  };
}

export function parseSaleLotRow(row: Record<string, string>): SaleLotRow {
  return {
    saleDate: row.sale_date ?? '',
    lotClass: row.class ?? '',
    weight: toNumber(row.weight),
    color: row.color ?? '',
    price: toNumber(row.price),
    notes: row.notes ?? '',
  };
}

export async function getSaleReports(): Promise<SaleReportRow[]> {
  const rows = await fetchSheetRows(SPREADSHEET_IDS.saleReports, 'A:Z');
  return rows.map(parseSaleReportRow);
}

export async function getSaleLots(): Promise<SaleLotRow[]> {
  const [rows1, rows2] = await Promise.all([
    fetchSheetRows(SPREADSHEET_IDS.saleLots1, 'A:Z'),
    fetchSheetRows(SPREADSHEET_IDS.saleLots2, 'A:Z'),
  ]);
  return [...rows1, ...rows2].map(parseSaleLotRow);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- saleReports.test.ts`
Expected: PASS, 4 tests passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/saleReports.ts src/lib/saleReports.test.ts
git commit -m "Add SaleReports and SaleLots data fetchers"
```

---

### Task 5: HayAuctionResults data fetcher

**Files:**
- Create: `src/lib/hayAuction.ts`
- Test: `src/lib/hayAuction.test.ts`

**Interfaces:**
- Consumes: `fetchSheetRows` from `src/lib/sheets.ts`, `toNumber` from `src/lib/parse.ts`, `SPREADSHEET_IDS` from `src/lib/config.ts`.
- Produces: `HayResultRow` type, `parseHayResultRow(row): HayResultRow`, `getHayResults(): Promise<HayResultRow[]>`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { parseHayResultRow } from './hayAuction';

describe('parseHayResultRow', () => {
  it('parses a standard row', () => {
    const row = {
      sale_date: '2026-08-13',
      quantity: '2.0',
      quantity_unit: 'load',
      hay_type: '2nd cut alfalfa',
      price_low: '160.0',
      price_high: '160.0',
      price_unit: 'ton',
      notes: '',
    };
    expect(parseHayResultRow(row)).toEqual({
      saleDate: '2026-08-13',
      quantity: 2.0,
      quantityUnit: 'load',
      hayType: '2nd cut alfalfa',
      priceLow: 160.0,
      priceHigh: 160.0,
      priceUnit: 'ton',
      notes: '',
    });
  });

  it('parses fractional bale quantities', () => {
    const row = {
      sale_date: '2024-12-19',
      quantity: '200.0',
      quantity_unit: 'bale',
      hay_type: 'grass hay',
      price_low: '3.75',
      price_high: '3.75',
      price_unit: 'bale',
      notes: '',
    };
    expect(parseHayResultRow(row).quantity).toBe(200.0);
  });
});
```

Save as `src/lib/hayAuction.test.ts`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- hayAuction.test.ts`
Expected: FAIL — `Cannot find module './hayAuction'`.

- [ ] **Step 3: Write `src/lib/hayAuction.ts`**

```ts
import { fetchSheetRows } from './sheets';
import { toNumber } from './parse';
import { SPREADSHEET_IDS } from './config';

export interface HayResultRow {
  saleDate: string;
  quantity: number | null;
  quantityUnit: string;
  hayType: string;
  priceLow: number | null;
  priceHigh: number | null;
  priceUnit: string;
  notes: string;
}

export function parseHayResultRow(row: Record<string, string>): HayResultRow {
  return {
    saleDate: row.sale_date ?? '',
    quantity: toNumber(row.quantity),
    quantityUnit: row.quantity_unit ?? '',
    hayType: row.hay_type ?? '',
    priceLow: toNumber(row.price_low),
    priceHigh: toNumber(row.price_high),
    priceUnit: row.price_unit ?? '',
    notes: row.notes ?? '',
  };
}

export async function getHayResults(): Promise<HayResultRow[]> {
  const rows = await fetchSheetRows(SPREADSHEET_IDS.hayAuctionResults, 'A:Z');
  return rows.map(parseHayResultRow);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- hayAuction.test.ts`
Expected: PASS, 2 tests passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/hayAuction.ts src/lib/hayAuction.test.ts
git commit -m "Add HayAuctionResults data fetcher"
```

---

### Task 6: SaleSchedule, ConsignmentLots, AnnualProductionSales fetchers

**Files:**
- Create: `src/lib/schedule.ts`
- Test: `src/lib/schedule.test.ts`

**Interfaces:**
- Consumes: `fetchSheetRows` from `src/lib/sheets.ts`, `toNumber` from `src/lib/parse.ts`, `SPREADSHEET_IDS` from `src/lib/config.ts`.
- Produces: `SaleScheduleRow`, `ConsignmentLotRow`, `AnnualProductionSaleRow` types; `parseSaleScheduleRow`, `parseConsignmentLotRow`, `parseAnnualProductionSaleRow`; `getSaleSchedule()`, `getConsignmentLots()`, `getAnnualProductionSales()`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import {
  parseSaleScheduleRow,
  parseConsignmentLotRow,
  parseAnnualProductionSaleRow,
} from './schedule';

describe('parseSaleScheduleRow', () => {
  it('parses a recurring entry', () => {
    const row = {
      sale_name: 'Hay & Butcher Cattle',
      sale_date: '',
      recurrence: 'Every Thursday',
      time: '10:00 AM',
      location: '105 Custer Ave SE, Huron, SD (sale barn)',
      notes: '',
    };
    expect(parseSaleScheduleRow(row)).toEqual({
      saleName: 'Hay & Butcher Cattle',
      saleDate: '',
      recurrence: 'Every Thursday',
      time: '10:00 AM',
      location: '105 Custer Ave SE, Huron, SD (sale barn)',
      notes: '',
    });
  });
});

describe('parseConsignmentLotRow', () => {
  it('parses head_count as a number', () => {
    const row = {
      sale_date: '2026-09-04',
      consignor_location: 'Miller',
      head_count: '180',
      class: 'Strs',
      color: 'blk',
      weight_range: '900-1000#',
      notes: '',
    };
    expect(parseConsignmentLotRow(row).headCount).toBe(180);
  });
});

describe('parseAnnualProductionSaleRow', () => {
  it('keeps date_display as free text', () => {
    const row = {
      ranch_name: 'Triple D Cattle Company',
      offering: 'Gelbvieh & Balancer Bulls',
      date_display: '3rd Monday in February',
      time: '1:00 PM',
      notes: '',
    };
    expect(parseAnnualProductionSaleRow(row).dateDisplay).toBe('3rd Monday in February');
  });
});
```

Save as `src/lib/schedule.test.ts`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- schedule.test.ts`
Expected: FAIL — `Cannot find module './schedule'`.

- [ ] **Step 3: Write `src/lib/schedule.ts`**

```ts
import { fetchSheetRows } from './sheets';
import { toNumber } from './parse';
import { SPREADSHEET_IDS } from './config';

export interface SaleScheduleRow {
  saleName: string;
  saleDate: string;
  recurrence: string;
  time: string;
  location: string;
  notes: string;
}

export interface ConsignmentLotRow {
  saleDate: string;
  consignorLocation: string;
  headCount: number | null;
  lotClass: string;
  color: string;
  weightRange: string;
  notes: string;
}

export interface AnnualProductionSaleRow {
  ranchName: string;
  offering: string;
  dateDisplay: string;
  time: string;
  notes: string;
}

export function parseSaleScheduleRow(row: Record<string, string>): SaleScheduleRow {
  return {
    saleName: row.sale_name ?? '',
    saleDate: row.sale_date ?? '',
    recurrence: row.recurrence ?? '',
    time: row.time ?? '',
    location: row.location ?? '',
    notes: row.notes ?? '',
  };
}

export function parseConsignmentLotRow(row: Record<string, string>): ConsignmentLotRow {
  return {
    saleDate: row.sale_date ?? '',
    consignorLocation: row.consignor_location ?? '',
    headCount: toNumber(row.head_count),
    lotClass: row.class ?? '',
    color: row.color ?? '',
    weightRange: row.weight_range ?? '',
    notes: row.notes ?? '',
  };
}

export function parseAnnualProductionSaleRow(row: Record<string, string>): AnnualProductionSaleRow {
  return {
    ranchName: row.ranch_name ?? '',
    offering: row.offering ?? '',
    dateDisplay: row.date_display ?? '',
    time: row.time ?? '',
    notes: row.notes ?? '',
  };
}

export async function getSaleSchedule(): Promise<SaleScheduleRow[]> {
  const rows = await fetchSheetRows(SPREADSHEET_IDS.saleSchedule, 'A:Z');
  return rows.map(parseSaleScheduleRow);
}

export async function getConsignmentLots(): Promise<ConsignmentLotRow[]> {
  const rows = await fetchSheetRows(SPREADSHEET_IDS.consignmentLots, 'A:Z');
  return rows.map(parseConsignmentLotRow);
}

export async function getAnnualProductionSales(): Promise<AnnualProductionSaleRow[]> {
  const rows = await fetchSheetRows(SPREADSHEET_IDS.annualProductionSales, 'A:Z');
  return rows.map(parseAnnualProductionSaleRow);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- schedule.test.ts`
Expected: PASS, 3 tests passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/schedule.ts src/lib/schedule.test.ts
git commit -m "Add SaleSchedule, ConsignmentLots, AnnualProductionSales fetchers"
```

---

### Task 7: StaffContacts and BusinessInfo fetchers

**Files:**
- Create: `src/lib/contact.ts`
- Test: `src/lib/contact.test.ts`

**Interfaces:**
- Consumes: `fetchSheetRows` from `src/lib/sheets.ts`, `SPREADSHEET_IDS` from `src/lib/config.ts`.
- Produces: `StaffContactRow` type, `parseStaffContactRow`, `getStaffContacts()`, `getBusinessInfo(): Promise<Record<string, string>>`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { parseStaffContactRow, businessInfoRowsToMap } from './contact';

describe('parseStaffContactRow', () => {
  it('parses a staff row', () => {
    const row = { name: 'Matthew Magness', role: 'Auctioneer', phone: '605-695-6288', notes: '' };
    expect(parseStaffContactRow(row)).toEqual({
      name: 'Matthew Magness',
      role: 'Auctioneer',
      phone: '605-695-6288',
      notes: '',
    });
  });
});

describe('businessInfoRowsToMap', () => {
  it('turns key/value rows into a lookup object', () => {
    const rows = [
      { key: 'office_phone', value: '605-352-8759' },
      { key: 'fax', value: '605-352-8772' },
    ];
    expect(businessInfoRowsToMap(rows)).toEqual({
      office_phone: '605-352-8759',
      fax: '605-352-8772',
    });
  });
});
```

Save as `src/lib/contact.test.ts`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- contact.test.ts`
Expected: FAIL — `Cannot find module './contact'`.

- [ ] **Step 3: Write `src/lib/contact.ts`**

```ts
import { fetchSheetRows } from './sheets';
import { SPREADSHEET_IDS } from './config';

export interface StaffContactRow {
  name: string;
  role: string;
  phone: string;
  notes: string;
}

export function parseStaffContactRow(row: Record<string, string>): StaffContactRow {
  return {
    name: row.name ?? '',
    role: row.role ?? '',
    phone: row.phone ?? '',
    notes: row.notes ?? '',
  };
}

export function businessInfoRowsToMap(rows: Record<string, string>[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const row of rows) {
    if (row.key) map[row.key] = row.value ?? '';
  }
  return map;
}

export async function getStaffContacts(): Promise<StaffContactRow[]> {
  const rows = await fetchSheetRows(SPREADSHEET_IDS.staffContacts, 'A:Z');
  return rows.map(parseStaffContactRow);
}

export async function getBusinessInfo(): Promise<Record<string, string>> {
  const rows = await fetchSheetRows(SPREADSHEET_IDS.businessInfo, 'A:Z');
  return businessInfoRowsToMap(rows);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test -- contact.test.ts`
Expected: PASS, 2 tests passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/contact.ts src/lib/contact.test.ts
git commit -m "Add StaffContacts and BusinessInfo fetchers"
```

---

### Task 8: Base layout, nav, footer

**Files:**
- Create: `src/layouts/BaseLayout.astro`
- Create: `src/components/Nav.astro`
- Create: `src/components/Footer.astro`

**Interfaces:**
- Produces: `BaseLayout.astro` accepting props `title: string` and `description: string`, wrapping a `<slot />`; used by every page task from here on.

- [ ] **Step 1: Write `src/components/Nav.astro`**

```astro
---
const base = import.meta.env.BASE_URL;
const links = [
  { href: `${base}`, label: 'Home' },
  { href: `${base}sale-reports`, label: 'Sale Reports' },
  { href: `${base}hay-auction`, label: 'Hay Auction' },
  { href: `${base}consignments`, label: 'Consignments' },
  { href: `${base}annual-production-sales`, label: 'Production Sales' },
  { href: `${base}contact`, label: 'Contact' },
];
---
<nav class="site-nav">
  <a class="brand" href={base}>Magness Livestock</a>
  <ul>
    {links.map((link) => (
      <li><a href={link.href}>{link.label}</a></li>
    ))}
  </ul>
</nav>
<style>
  .site-nav {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 1rem;
    background: #1b3a1b;
    color: white;
  }
  .brand {
    color: white;
    font-weight: bold;
    font-size: 1.25rem;
    text-decoration: none;
  }
  ul {
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem 1rem;
    margin: 0;
    padding: 0;
  }
  a {
    color: white;
    text-decoration: none;
  }
  a:hover {
    text-decoration: underline;
  }
  @media (min-width: 768px) {
    .site-nav {
      flex-direction: row;
      justify-content: space-between;
      align-items: center;
    }
  }
</style>
```

- [ ] **Step 2: Write `src/components/Footer.astro`**

```astro
<footer class="site-footer">
  <p>105 Custer Ave SE, Huron, SD 57350 &middot; 605-352-8759</p>
</footer>
<style>
  .site-footer {
    padding: 1.5rem 1rem;
    text-align: center;
    color: #555;
    font-size: 0.9rem;
  }
</style>
```

- [ ] **Step 3: Write `src/layouts/BaseLayout.astro`**

```astro
---
import Nav from '../components/Nav.astro';
import Footer from '../components/Footer.astro';

interface Props {
  title: string;
  description: string;
}

const { title, description } = Astro.props;
---
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{title}</title>
    <meta name="description" content={description} />
    <link rel="canonical" href={Astro.url.href} />
  </head>
  <body>
    <Nav />
    <main>
      <slot />
    </main>
    <Footer />
    <style is:global>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        font-family: system-ui, sans-serif;
        color: #1a1a1a;
      }
      main {
        padding: 1rem;
        max-width: 900px;
        margin: 0 auto;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.9rem;
      }
      th, td {
        text-align: left;
        padding: 0.4rem 0.5rem;
        border-bottom: 1px solid #ddd;
      }
      h1, h2 { line-height: 1.2; }
    </style>
  </body>
</html>
```

- [ ] **Step 4: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/layouts/BaseLayout.astro src/components/Nav.astro src/components/Footer.astro
git commit -m "Add mobile-first base layout, nav, and footer"
```

---

### Task 9: Contact and Home pages

**Files:**
- Modify: `src/pages/index.astro` (replaces Task 1's placeholder)
- Create: `src/pages/contact.astro`

**Interfaces:**
- Consumes: `BaseLayout` from Task 8; `getSaleSchedule` from `src/lib/schedule.ts`; `getStaffContacts`, `getBusinessInfo` from `src/lib/contact.ts`.

- [ ] **Step 1: Write `src/pages/contact.astro`**

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
import { getStaffContacts, getBusinessInfo } from '../lib/contact';

const staff = await getStaffContacts();
const info = await getBusinessInfo();
---
<BaseLayout
  title="Contact Us | Magness Livestock"
  description="Phone, fax, and staff contact information for Magness Livestock sale barn in Huron, South Dakota."
>
  <h1>Contact Information</h1>
  <p><strong>Office:</strong> {info.office_phone}</p>
  <p><strong>Toll-free:</strong> {info.toll_free_phone}</p>
  <p><strong>Fax:</strong> {info.fax}</p>
  <p><strong>Mailing Address:</strong> {info.mailing_address}</p>
  <p><strong>Hay Auction Site:</strong> {info.hay_auction_address}</p>

  <h2>Staff</h2>
  <table>
    <thead>
      <tr><th>Name</th><th>Role</th><th>Phone</th></tr>
    </thead>
    <tbody>
      {staff.map((person) => (
        <tr>
          <td>{person.name}</td>
          <td>{person.role}</td>
          <td>{person.phone}</td>
        </tr>
      ))}
    </tbody>
  </table>
</BaseLayout>
```

- [ ] **Step 2: Write `src/pages/index.astro`**

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
import { getSaleSchedule } from '../lib/schedule';
import { getBusinessInfo } from '../lib/contact';

const schedule = await getSaleSchedule();
const info = await getBusinessInfo();
const base = import.meta.env.BASE_URL;
---
<BaseLayout
  title="Magness Livestock | Huron, SD Cattle & Hay Auction"
  description="Weekly cattle and hay auctions at Magness Livestock in Huron, South Dakota. Sale times, prices, and consignment listings."
>
  <h1>Magness Livestock</h1>
  <p>{info.mailing_address} &middot; {info.office_phone}</p>

  <h2>Sale Schedule</h2>
  <ul>
    {schedule.map((s) => (
      <li>
        <strong>{s.saleName}</strong>
        {s.recurrence && ` — ${s.recurrence}`}
        {s.saleDate && ` — ${s.saleDate}`}
        {s.time && `, ${s.time}`}
        {s.location && ` (${s.location})`}
      </li>
    ))}
  </ul>

  <p>
    <a href={info.cattleusa_url} target="_blank" rel="noopener">
      {info.cattleusa_cta}
    </a>
  </p>

  <p><a href={`${base}sale-reports`}>View recent sale reports &rarr;</a></p>
</BaseLayout>
```

- [ ] **Step 3: Verify the build succeeds and includes expected content**

Because this task needs live sheet data, it can only be fully verified once the Prerequisite service account exists and `.env` has `GOOGLE_SERVICE_ACCOUNT_JSON` set locally.

Run: `npm run build`
Expected: exits 0; `dist/index.html` and `dist/contact/index.html` exist.

Run: `grep -o "Sale Schedule" dist/index.html`
Expected: prints `Sale Schedule`.

Run: `grep -o "Matthew Magness" dist/contact/index.html`
Expected: prints `Matthew Magness`.

If the build fails with `GOOGLE_SERVICE_ACCOUNT_JSON environment variable is not set`, complete the Prerequisite task first, then create a local `.env` file (not committed) with that variable set, and re-run.

- [ ] **Step 4: Commit**

```bash
git add src/pages/index.astro src/pages/contact.astro
git commit -m "Add home and contact pages"
```

---

### Task 10: Sale Reports page

**Files:**
- Create: `src/pages/sale-reports.astro`

**Interfaces:**
- Consumes: `BaseLayout` from Task 8; `getSaleReports`, `getSaleLots` from `src/lib/saleReports.ts`.

- [ ] **Step 1: Write `src/pages/sale-reports.astro`**

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
import { getSaleReports, getSaleLots } from '../lib/saleReports';

const reports = await getSaleReports();
const lots = await getSaleLots();

const dates = [...new Set(reports.map((r) => r.saleDate))].sort().reverse();

const reportsByDate = new Map<string, typeof reports>();
for (const r of reports) {
  const existing = reportsByDate.get(r.saleDate) ?? [];
  existing.push(r);
  reportsByDate.set(r.saleDate, existing);
}

const lotsByDate = new Map<string, typeof lots>();
for (const l of lots) {
  const existing = lotsByDate.get(l.saleDate) ?? [];
  existing.push(l);
  lotsByDate.set(l.saleDate, existing);
}
---
<BaseLayout
  title="Sale Reports | Magness Livestock"
  description="Weekly cattle sale price results from Magness Livestock in Huron, South Dakota, by category and by lot."
>
  <h1>Sale Reports</h1>
  {dates.map((date) => (
    <section>
      <h2>{date}</h2>
      {reportsByDate.has(date) && (
        <ul>
          {reportsByDate.get(date)!.map((r) => (
            <li><strong>{r.category}:</strong> {r.priceDisplay} ({r.unit})</li>
          ))}
        </ul>
      )}
      {lotsByDate.has(date) && (
        <table>
          <thead>
            <tr><th>Class</th><th>Weight</th><th>Color</th><th>Price</th></tr>
          </thead>
          <tbody>
            {lotsByDate.get(date)!.map((l) => (
              <tr>
                <td>{l.lotClass}</td>
                <td>{l.weight ?? '—'}</td>
                <td>{l.color}</td>
                <td>{l.price ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  ))}
</BaseLayout>
```

- [ ] **Step 2: Verify the build includes expected content**

Run: `npm run build`
Expected: exits 0.

Run: `grep -o "Fat Cows" dist/sale-reports/index.html | head -1`
Expected: prints `Fat Cows`.

- [ ] **Step 3: Commit**

```bash
git add src/pages/sale-reports.astro
git commit -m "Add sale reports page"
```

---

### Task 11: Hay Auction page

**Files:**
- Create: `src/pages/hay-auction.astro`

**Interfaces:**
- Consumes: `BaseLayout` from Task 8; `getHayResults` from `src/lib/hayAuction.ts`; `getBusinessInfo` from `src/lib/contact.ts`.

- [ ] **Step 1: Write `src/pages/hay-auction.astro`**

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
import { getHayResults } from '../lib/hayAuction';
import { getBusinessInfo } from '../lib/contact';

const results = await getHayResults();
const info = await getBusinessInfo();

const dates = [...new Set(results.map((r) => r.saleDate))].sort().reverse();
const byDate = new Map<string, typeof results>();
for (const r of results) {
  const existing = byDate.get(r.saleDate) ?? [];
  existing.push(r);
  byDate.set(r.saleDate, existing);
}
---
<BaseLayout
  title="Hay Auction | Magness Livestock"
  description="Weekly hay auction results from Magness Livestock's hay auction site on East Hwy. 14, Huron, South Dakota."
>
  <h1>Hay Auction</h1>
  <p>{info.hay_auction_address}</p>
  <p>{info.hay_auction_terms}</p>
  <p>{info.hay_auction_contact_note}</p>

  {dates.map((date) => (
    <section>
      <h2>{date}</h2>
      <table>
        <thead>
          <tr><th>Qty</th><th>Type</th><th>Price</th></tr>
        </thead>
        <tbody>
          {byDate.get(date)!.map((r) => (
            <tr>
              <td>{r.quantity} {r.quantityUnit}{r.quantity !== 1 ? 's' : ''}</td>
              <td>{r.hayType}</td>
              <td>
                {r.priceLow === r.priceHigh
                  ? `$${r.priceHigh}/${r.priceUnit}`
                  : `$${r.priceLow}-$${r.priceHigh}/${r.priceUnit}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  ))}
</BaseLayout>
```

- [ ] **Step 2: Verify the build includes expected content**

Run: `npm run build`
Expected: exits 0.

Run: `grep -o "alfalfa" dist/hay-auction/index.html | head -1`
Expected: prints `alfalfa`.

- [ ] **Step 3: Commit**

```bash
git add src/pages/hay-auction.astro
git commit -m "Add hay auction page"
```

---

### Task 12: Consignments and Annual Production Sales pages

**Files:**
- Create: `src/pages/consignments.astro`
- Create: `src/pages/annual-production-sales.astro`

**Interfaces:**
- Consumes: `BaseLayout` from Task 8; `getSaleSchedule`, `getConsignmentLots`, `getAnnualProductionSales` from `src/lib/schedule.ts`.

- [ ] **Step 1: Write `src/pages/consignments.astro`**

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
import { getSaleSchedule, getConsignmentLots } from '../lib/schedule';

const schedule = await getSaleSchedule();
const lots = await getConsignmentLots();

const upcoming = schedule.filter((s) => s.saleDate);
---
<BaseLayout
  title="Consignments | Magness Livestock"
  description="Upcoming sale dates and consignor listings at Magness Livestock in Huron, South Dakota."
>
  <h1>Consignments</h1>

  <h2>Upcoming Sales</h2>
  <ul>
    {upcoming.map((s) => (
      <li><strong>{s.saleName}</strong> — {s.saleDate}</li>
    ))}
  </ul>

  {lots.length > 0 && (
    <>
      <h2>Consignor Listings</h2>
      <table>
        <thead>
          <tr><th>Sale Date</th><th>From</th><th>Head</th><th>Class</th><th>Color</th><th>Weight</th></tr>
        </thead>
        <tbody>
          {lots.map((l) => (
            <tr>
              <td>{l.saleDate}</td>
              <td>{l.consignorLocation}</td>
              <td>{l.headCount}</td>
              <td>{l.lotClass}</td>
              <td>{l.color}</td>
              <td>{l.weightRange}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )}
</BaseLayout>
```

- [ ] **Step 2: Write `src/pages/annual-production-sales.astro`**

```astro
---
import BaseLayout from '../layouts/BaseLayout.astro';
import { getAnnualProductionSales } from '../lib/schedule';

const sales = await getAnnualProductionSales();
---
<BaseLayout
  title="Annual Production Sales | Magness Livestock"
  description="Annual bull and heifer production sales hosted by outside ranches, listed by Magness Livestock in Huron, South Dakota."
>
  <h1>Annual Production Sales</h1>
  <ul>
    {sales.map((s) => (
      <li>
        <strong>{s.ranchName}</strong> — {s.offering} — {s.dateDisplay}
        {s.time && `, ${s.time}`}
      </li>
    ))}
  </ul>
</BaseLayout>
```

- [ ] **Step 3: Verify the build includes expected content**

Run: `npm run build`
Expected: exits 0.

Run: `grep -o "Miller" dist/consignments/index.html`
Expected: prints `Miller`.

Run: `grep -o "Triple D Cattle Company" dist/annual-production-sales/index.html`
Expected: prints `Triple D Cattle Company`.

- [ ] **Step 4: Commit**

```bash
git add src/pages/consignments.astro src/pages/annual-production-sales.astro
git commit -m "Add consignments and annual production sales pages"
```

---

### Task 13: robots.txt

**Files:**
- Create: `public/robots.txt`

**Interfaces:**
- None — static file served as-is by Astro from `public/`.

- [ ] **Step 1: Write `public/robots.txt`**

```
User-agent: *
Allow: /

Sitemap: https://YOUR_GITHUB_USERNAME.github.io/magness-livestock/sitemap-index.xml
```

Replace `YOUR_GITHUB_USERNAME` with the real value once known (same placeholder as Task 1's `astro.config.mjs`) — keep the two in sync.

- [ ] **Step 2: Verify it's copied into the build output**

Run: `npm run build && cat dist/robots.txt`
Expected: prints the file contents above.

- [ ] **Step 3: Verify the sitemap integration produced a sitemap**

Run: `ls dist/sitemap-index.xml`
Expected: file exists (produced automatically by the `@astrojs/sitemap` integration configured in Task 1, since `site` is set in `astro.config.mjs`).

- [ ] **Step 4: Commit**

```bash
git add public/robots.txt
git commit -m "Add robots.txt referencing the sitemap"
```

---

### Task 14: GitHub Actions build + deploy workflow

**Files:**
- Create: `.github/workflows/deploy.yml`

**Interfaces:**
- Consumes: the `GOOGLE_SERVICE_ACCOUNT_JSON` GitHub Actions secret (set up per the step below, using the key from the Prerequisite task).

- [ ] **Step 1: Write `.github/workflows/deploy.yml`**

```yaml
name: Build and deploy to GitHub Pages

on:
  workflow_dispatch: {}
  schedule:
    - cron: '*/30 * * * *'
  push:
    branches: [main]

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm ci
      - run: npm run build
        env:
          GOOGLE_SERVICE_ACCOUNT_JSON: ${{ secrets.GOOGLE_SERVICE_ACCOUNT_JSON }}
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Step 2: Set the GitHub Actions secret (manual, in the GitHub UI)**

In the repo's Settings → Secrets and variables → Actions → New repository secret:
- Name: `GOOGLE_SERVICE_ACCOUNT_JSON`
- Value: the full contents of the service account JSON key file from the Prerequisite task.

- [ ] **Step 3: Enable GitHub Pages for the repo (manual, in the GitHub UI)**

In the repo's Settings → Pages → Build and deployment → Source: select "GitHub Actions".

- [ ] **Step 4: Push and verify the workflow runs**

```bash
git push -u origin main
```

In the repo's Actions tab, confirm the "Build and deploy to GitHub Pages" workflow runs and both `build` and `deploy` jobs succeed.

- [ ] **Step 5: Verify the live site**

Visit `https://YOUR_GITHUB_USERNAME.github.io/magness-livestock/` (matching whatever `site`/`base` were set to in Task 1).
Expected: the home page loads with the nav, sale schedule, and CattleUSA link.

- [ ] **Step 6: Commit**

```bash
git add .github/workflows/deploy.yml
git commit -m "Add GitHub Actions workflow to build and deploy to GitHub Pages"
```

---

## Self-Review Notes

- **Spec coverage:** schema/data layer (Tasks 2–7), mobile-first layout (Task 8), all 6 original pages (Tasks 9–12), SEO title/description per page (every page task) and robots.txt/sitemap (Task 13), GitHub Pages demo deploy with manual + scheduled rebuild (Task 14) are all covered. Production/Vercel phase, domain cutover, and CattleUSA embed research are explicitly out of scope per the design doc and not included here.
- **Placeholder scan:** the only literal placeholders left are `YOUR_GITHUB_USERNAME` in Task 1, 13, and 14 — genuinely unknown until the user provides it, called out explicitly at each occurrence rather than glossed over, matching the design doc's "Open items before build."
- **Type consistency:** `SaleReportRow`, `SaleLotRow`, `HayResultRow`, `SaleScheduleRow`, `ConsignmentLotRow`, `AnnualProductionSaleRow`, `StaffContactRow` field names are used identically between their defining task and every consuming page task (checked `lotClass`, `saleDate`, `priceDisplay`, `headCount`, `dateDisplay` etc. against each usage).
