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
