import { describe, it, expect } from 'vitest';
import { parseAddress, buildLocalBusinessSchema, buildSaleEventSchemas } from './seo';

describe('parseAddress', () => {
  it('parses a street, city, state, zip address', () => {
    expect(parseAddress('105 Custer Ave SE, Huron, SD 57350')).toEqual({
      street: '105 Custer Ave SE',
      city: 'Huron',
      state: 'SD',
      zip: '57350',
    });
  });

  it('returns null for an unrecognized format', () => {
    expect(parseAddress('not an address')).toBeNull();
  });
});

describe('buildLocalBusinessSchema', () => {
  it('builds a LocalBusiness schema from business info', () => {
    const info = { office_phone: '605-352-8759', mailing_address: '105 Custer Ave SE, Huron, SD 57350' };
    const schema = buildLocalBusinessSchema(info, 'https://joshuaward.github.io/magness-livestock/');
    expect(schema).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: 'Magness Livestock',
      telephone: '605-352-8759',
      address: {
        '@type': 'PostalAddress',
        streetAddress: '105 Custer Ave SE',
        addressLocality: 'Huron',
        addressRegion: 'SD',
        postalCode: '57350',
      },
    });
  });

  it('omits address when mailing_address is missing', () => {
    const schema = buildLocalBusinessSchema({}, 'https://example.com/');
    expect(schema.address).toBeUndefined();
  });
});

describe('buildSaleEventSchemas', () => {
  const info = { mailing_address: '105 Custer Ave SE, Huron, SD 57350' };

  it('builds one Event per dated sale', () => {
    const entries = [
      { saleName: 'Feeder Cattle Auction', saleDate: '2026-09-04', location: '105 Custer Ave SE' },
    ];
    const [event] = buildSaleEventSchemas(entries, info, 'https://joshuaward.github.io/magness-livestock/');
    expect(event).toMatchObject({
      '@type': 'Event',
      name: 'Feeder Cattle Auction',
      startDate: '2026-09-04',
      location: {
        '@type': 'Place',
        name: '105 Custer Ave SE',
        address: { '@type': 'PostalAddress', addressLocality: 'Huron' },
      },
    });
  });

  it('skips entries without a concrete date', () => {
    const entries = [{ saleName: 'Weekly Sale', saleDate: '', location: '' }];
    expect(buildSaleEventSchemas(entries, info, 'https://example.com/')).toEqual([]);
  });
});
