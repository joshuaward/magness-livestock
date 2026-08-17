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
