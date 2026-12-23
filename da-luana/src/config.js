// Everything about the B&B that may change: prices, rooms, extras, legal codes.
// `null` means "not decided yet": the site leaves it out or says it is to be confirmed.
const env = process.env;

export const site = {
  name: 'Da Luana',
  town: 'San Giovanni Suergiu',
  url: (env.SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  timezone: 'Europe/Rome',
  email: env.CONTACT_EMAIL || null,
  phone: env.CONTACT_PHONE || null,
  address: null, // e.g. 'Via Roma 1, 09010 San Giovanni Suergiu (SU)'
  owner: null, // legal name shown in the privacy notice
  cin: null, // Codice Identificativo Nazionale, to be shown on the website
  iun: null, // Sardinian regional code
  checkInFrom: null, // e.g. '15:00'
  checkOutBy: null, // e.g. '10:00'
};

// Prices are in euro cents, per room per night.
export const roomTypes = {
  premium: { price: 9000, sleeps: 2 },
  standard: { price: 7000, sleeps: 2 },
};

export const rooms = [
  { id: 'premium', type: 'premium' },
  { id: 'standard-1', type: 'standard' },
  { id: 'standard-2', type: 'standard' },
];

export const extras = {
  breakfast: { price: null }, // cents, per person per morning
  barbecue: { price: null }, // cents, per person
  masterclass: { price: 7000, firstDate: '2027-01-09', everyDays: 14 }, // cents, per person
};

export const rules = {
  minNoticeDays: 1, // earliest arrival: tomorrow
  horizonDays: 365, // how far ahead guests can book
  maxNights: 28,
};

/** Things the owner still has to fill in; printed when the server starts. */
export function missingSettings() {
  return [
    ...['email', 'phone', 'address', 'owner', 'cin', 'iun', 'checkInFrom', 'checkOutBy']
      .filter((k) => !site[k]).map((k) => `site.${k}`),
    ...['breakfast', 'barbecue'].filter((k) => extras[k].price === null).map((k) => `extras.${k}.price`),
  ];
}
