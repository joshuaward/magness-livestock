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
