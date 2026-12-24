// Everything about the B&B that may change: prices, rooms, extras, legal codes.
// `null` means "not decided yet": the site leaves it out or says it is to be confirmed.
const env = process.env;

export const site = {
  name: 'B&B Da Luana',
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

// Prices are in euro cents, per room per night. `kitchen`: guests of this room may use the kitchen.
// `parking`: 'private' or 'street'.
export const roomTypes = {
  premium: { price: 11900, sleeps: 2, parking: 'private', kitchen: true },
  standard: { price: 8900, sleeps: 2, parking: 'street' },
};

// `name` is what guests see. `photos` is the name of its picture files in public/photos.
// Never change an `id`: existing bookings refer to it.
export const rooms = [
  { id: 'premium', type: 'premium', name: 'Stanza Nettuno', photos: 'nettuno' },
  { id: 'standard-1', type: 'standard', name: 'Stanza Corallo', photos: 'corallo' },
  { id: 'standard-2', type: 'standard', name: 'Stanza Maestrale', photos: 'maestrale' },
];
export const roomById = Object.fromEntries(rooms.map((r) => [r.id, r]));

// Prices in cents.
export const extras = {
  breakfast: { price: 1500 }, // per person per morning
  barbecue: { price: 5000 }, // per person, by reservation; guests never use it on their own
  masterclass: { price: 7000, firstDate: '2027-01-09', everyDays: 14, start: '10:00', lunch: '12:30' }, // per person
  // Rentals, per day. `units` is how many you own: the site never rents out more than that on one day.
  car: { price: 3000, units: 1 },
  transfer: { price: 10000 }, // only together with the car, once per booking: Cagliari airport to the B&B and back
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
