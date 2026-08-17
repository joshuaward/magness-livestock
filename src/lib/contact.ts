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
