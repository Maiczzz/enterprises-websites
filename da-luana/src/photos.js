import { readdirSync } from 'node:fs';

const folder = new URL('../public/photos/', import.meta.url);

/** URLs of premium.jpg, premium-2.jpg, … in order. Empty until the photo is added to public/photos. */
export function photosOf(name) {
  const pattern = new RegExp(`^${name}(-\\d+)?\\.(jpe?g|png|webp|avif)$`, 'i');
  const number = (f) => Number(f.match(/-(\d+)\./)?.[1] ?? 0);
  return readdirSync(folder).filter((f) => pattern.test(f))
    .sort((a, b) => number(a) - number(b)).map((f) => `/photos/${f}`);
}
