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
