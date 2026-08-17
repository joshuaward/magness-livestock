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
