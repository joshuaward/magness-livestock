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
