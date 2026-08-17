import { google } from 'googleapis';
import { config } from 'dotenv';
import { rowsToObjects } from './parse';

// astro build populates process.env from .env automatically; astro dev does
// not, so load it explicitly here to keep both modes working the same way.
config();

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
