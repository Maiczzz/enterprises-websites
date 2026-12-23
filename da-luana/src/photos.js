import { readdirSync } from 'node:fs';

const folder = new URL('../public/photos/', import.meta.url);

/** The parts of the house and the extras that need the owner's own photos. */
export const PHOTO_NAMES = ['premium', 'standard', 'terrace', 'kitchen', 'breakfast', 'barbecue', 'masterclass', 'car', 'sup', 'kite'];

/** URLs of premium.jpg, premium-2.jpg, … in order. Empty until the photo is added to public/photos. */
export function photosOf(name) {
  const pattern = new RegExp(`^${name}(-\\d+)?\\.(jpe?g|png|webp|avif)$`, 'i');
  const number = (f) => Number(f.match(/-(\d+)\./)?.[1] ?? 0);
  return readdirSync(folder).filter((f) => pattern.test(f))
    .sort((a, b) => number(a) - number(b)).map((f) => `/photos/${f}`);
}

const commons = (file) => `https://commons.wikimedia.org/wiki/File:${file}`;
const unsplash = (page) => `https://unsplash.com/photos/${page}`;

/** Photos whose licences require the author to be named (page /credits). `example` ones go once the owner's photo exists. */
export const sardiniaCredits = [
  { title: 'Porto pino sardegna 2', by: 'Cristiano Cani', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0', source: commons('Porto_pino_sardegna_2.jpg') },
  { title: 'Porto Pino Sardegna', by: 'Claribo', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0', source: commons('Porto_Pino_Sardegna.jpg') },
  { title: 'Dune di Porto Pino 3', by: 'Einaz80', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0', source: commons('Dune_di_Porto_Pino_3.jpg') },
  { title: 'Tratalias vecchia, 07', by: 'Sailko', license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0', source: commons('Tratalias_vecchia,_07_veduta_della_chiesa_di_santa_maria_di_monserrato.jpg') },
  { title: 'Culurgiones Ogliastra', by: 'Marica Massaro', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0', source: commons('Culurgiones_Ogliastra.jpg'), example: 'masterclass' },
];

/** Unsplash photos in public/examples, shown until the owner's own photo exists. */
export const exampleSources = {
  premium: unsplash('a-bedroom-with-a-large-bed-and-a-red-rug-q4SrQzYYoVU'),
  standard: unsplash('white-bed-linen-on-bed-_Swg04CP0bU'),
  terrace: unsplash('a-table-and-chairs-outside-6V7eOl67DM0'),
  kitchen: unsplash('oranges-in-a-basket-with-a-kettle-on-a-stove-A9s_dQimpwU'),
  breakfast: unsplash('a-table-with-a-plate-of-food-and-cups-on-it-7hR8o0mhgbw'),
  barbecue: unsplash('a-bunch-of-food-that-is-on-a-grill-C0ADkPMqhdQ'),
  car: unsplash('car-driving-on-a-coastal-road-towards-the-ocean-rSoWgX1DsTA'),
  sup: unsplash('a-man-on-a-surfboard-o5Hv7Sv4iPo'),
  kite: unsplash('five-people-paragliding-at-the-sea-during-daytime-WE7qvb0nqEA'),
};
