import { readdirSync } from 'node:fs';
import { rooms } from './config.js';

/** The parts of the house and the extras that need the owner's own photos. */
export const PHOTO_NAMES = [...rooms.map((r) => r.photos), 'terrace', 'kitchen', 'aperitivo', 'breakfast', 'barbecue', 'masterclass', 'car', 'sup', 'kite'];

function find(folder, name) {
  const pattern = new RegExp(`^${name}(-\\d+)?\\.(jpe?g|png|webp|avif)$`, 'i');
  const number = (f) => Number(f.match(/-(\d+)\./)?.[1] ?? 0);
  return readdirSync(new URL(`../public/${folder}/`, import.meta.url)).filter((f) => pattern.test(f))
    .sort((a, b) => number(a) - number(b)).map((f) => `/${folder}/${f}`);
}

/** The owner's photos: nettuno.jpg, nettuno-2.jpg, … in order. Empty until they are added to public/photos. */
export const photosOf = (name) => find('photos', name);

/** Stock photos that stand in until then. */
export const examplesOf = (name) => find('examples', name);

const commons = (file) => `https://commons.wikimedia.org/wiki/File:${file}`;

/** Photos whose licences require the author to be named (page /credits). `example` ones go once the owner's photo exists. */
export const sardiniaCredits = [
  { title: 'Porto pino sardegna 2', by: 'Cristiano Cani', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0', source: commons('Porto_pino_sardegna_2.jpg') },
  { title: 'Porto Pino Sardegna', by: 'Claribo', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0', source: commons('Porto_Pino_Sardegna.jpg') },
  { title: 'Dune di Porto Pino 3', by: 'Einaz80', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0', source: commons('Dune_di_Porto_Pino_3.jpg') },
  { title: 'Tratalias vecchia, 07', by: 'Sailko', license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0', source: commons('Tratalias_vecchia,_07_veduta_della_chiesa_di_santa_maria_di_monserrato.jpg') },
  { title: 'Culurgiones Ogliastra', by: 'Marica Massaro', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0', source: commons('Culurgiones_Ogliastra.jpg'), example: 'masterclass' },
];

/** Pages on unsplash.com of the photos in public/examples, shown until the owner's own photo exists. */
export const exampleSources = {
  nettuno: ['a-bedroom-with-blue-walls-and-a-white-bed-MKNbt8Tapu4', 'modern-bathroom-with-backlit-organic-mirror-6wUgXpSVUjE', 'gray-table-lamp-beside-white-bed-pillow-uocSnWMhnAs'],
  corallo: ['a-bedroom-with-a-large-bed-and-a-red-rug-q4SrQzYYoVU', 'a-white-toilet-sitting-next-to-a-walk-in-shower-dZYYr4rO3DI', 'table-lamp-on-white-wooden-nightstand-beside-bed-PhwbTwdZ3f4'],
  maestrale: ['a-clean-bright-bedroom-with-a-large-bed-L9GsIbPCXKU', 'modern-bathroom-with-marble-vanity-Clf1Y2aiLI8', 'a-glowing-lamp-sits-next-to-a-vase-and-books--Gem15xQAE4'],
  terrace: ['a-table-and-chairs-outside-6V7eOl67DM0'],
  kitchen: ['oranges-in-a-basket-with-a-kettle-on-a-stove-A9s_dQimpwU'],
  aperitivo: ['charcuterie-board-with-meats-cheese-olives-and-bread-MWIGVmMZmVU', 'clear-wine-glass-with-orange-liquid-qO0Ll8cEc8M'],
  breakfast: ['a-table-with-a-plate-of-food-and-cups-on-it-7hR8o0mhgbw'],
  barbecue: ['a-bunch-of-food-that-is-on-a-grill-C0ADkPMqhdQ'],
  car: ['car-driving-on-a-coastal-road-towards-the-ocean-rSoWgX1DsTA'],
  sup: ['a-man-on-a-surfboard-o5Hv7Sv4iPo'],
  kite: ['five-people-paragliding-at-the-sea-during-daytime-WE7qvb0nqEA'],
};
