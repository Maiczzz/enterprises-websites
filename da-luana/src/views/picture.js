import { dictionaries } from '../i18n/index.js';
import { html } from '../html.js';
import { examplesOf, photosOf } from '../photos.js';

/**
 * One photo, or a gallery with arrows underneath when there are several.
 * Shows the owner's photos if they exist, otherwise stock photos marked as examples.
 */
export function picture(lang, name, title) {
  const { gallery: g } = dictionaries[lang];
  const own = photosOf(name), isExample = own.length === 0;
  const photos = isExample ? examplesOf(name) : own;
  const alt = isExample ? '' : title; // stock photos say nothing about the house
  if (photos.length === 1) {
    return html`<div class="gallery"><figure class="photo"><img src="${photos[0]}" alt="${alt}" loading="lazy">
      ${isExample && html`<figcaption>${g.example}</figcaption>`}</figure></div>`;
  }
  return html`<div class="gallery" role="group" aria-label="${g.of} ${title}">
    <div class="photo strip" tabindex="0">${photos.map((src, i) => html`<img src="${src}" alt="${alt && `${alt}, ${i + 1}`}" loading="lazy">`)}</div>
    <div class="arrows">
      <span class="hint">${isExample && g.examples}</span>
      <button type="button" class="round" data-slide="-1" aria-label="${g.previous}: ${title}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6"/></svg></button>
      <span class="count" aria-live="polite">1 / ${photos.length}</span>
      <button type="button" class="round" data-slide="1" aria-label="${g.next}: ${title}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4 6 6-6 6"/></svg></button>
    </div></div>`;
}
