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
