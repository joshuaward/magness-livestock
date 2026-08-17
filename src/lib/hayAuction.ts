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
