interface ParsedAddress {
  street: string;
  city: string;
  state: string;
  zip: string;
}

/** Parses "105 Custer Ave SE, Huron, SD 57350" into its parts. Returns null if the format doesn't match. */
export function parseAddress(address: string): ParsedAddress | null {
  const match = address.match(/^(.+),\s*(.+),\s*([A-Z]{2})\s+(\d{5})$/);
  if (!match) return null;
  const [, street, city, state, zip] = match;
  return { street: street.trim(), city: city.trim(), state, zip };
}

function postalAddressSchema(address: string) {
  const parsed = parseAddress(address);
  if (!parsed) return undefined;
  return {
    '@type': 'PostalAddress',
    streetAddress: parsed.street,
    addressLocality: parsed.city,
    addressRegion: parsed.state,
    postalCode: parsed.zip,
    addressCountry: 'US',
  };
}

export function buildLocalBusinessSchema(info: Record<string, string>, siteUrl: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: 'Magness Livestock',
    url: siteUrl,
    telephone: info.office_phone || undefined,
    address: info.mailing_address ? postalAddressSchema(info.mailing_address) : undefined,
    areaServed: 'Huron, South Dakota',
    additionalType: 'https://schema.org/LivestockMarket',
  };
}

interface ScheduleEntry {
  saleName: string;
  saleDate: string;
  location: string;
}

export function buildSaleEventSchemas(
  entries: ScheduleEntry[],
  info: Record<string, string>,
  siteUrl: string
) {
  return entries
    .filter((s) => s.saleDate)
    .map((s) => ({
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: s.saleName,
      startDate: s.saleDate,
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      eventStatus: 'https://schema.org/EventScheduled',
      location: {
        '@type': 'Place',
        name: s.location || 'Magness Livestock',
        address: info.mailing_address ? postalAddressSchema(info.mailing_address) : undefined,
      },
      organizer: {
        '@type': 'Organization',
        name: 'Magness Livestock',
        url: siteUrl,
      },
    }));
}
