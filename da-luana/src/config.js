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

// Prices in cents.
export const extras = {
  breakfast: { price: 1500 }, // per person per morning
  barbecue: { price: 5000, perPerson: false }, // one price for the whole dinner; true = for each person
  masterclass: { price: 7000, firstDate: '2027-01-09', everyDays: 14 }, // per person
  // Rentals, per day. `units` is how many you own: the site never rents out more than that on one day.
  car: { price: 3000, units: 1 },
  sup: { price: 4000, units: 1 },
  kite: { price: 4000, units: 1 },
};
export const rentals = Object.keys(extras).filter((name) => extras[name].units);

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
    ...Object.keys(extras).filter((k) => extras[k].price === null).map((k) => `extras.${k}.price`),
  ];
}
