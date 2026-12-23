import { extras, roomTypes, site } from '../config.js';
import { recurring, addDays, today } from '../dates.js';
import { dictionaries, formatters } from '../i18n/index.js';
import { html, json } from '../html.js';
import { photosOf } from '../photos.js';
import { layout } from './layout.js';

export function homePage(lang) {
  const t = dictionaries[lang], h = t.home, f = formatters(lang);

  // The owner's photos if they exist, otherwise a stock photo marked as an example.
  const picture = (name) => {
    const photos = photosOf(name);
    if (!photos.length) return html`<figure class="photo"><img src="/examples/${name}.webp" alt="" loading="lazy">
      <figcaption>${h.example}</figcaption></figure>`;
    return html`<figure class="photo${photos.length > 1 ? ' strip' : ''}"${photos.length > 1 ? html` tabindex="0" role="group" aria-label="${t.photos[name]}"` : ''}>
      ${photos.map((src) => html`<img src="${src}" alt="${t.photos[name]}" loading="lazy">`)}</figure>`;
  };
  const price = (cents, unit) => (cents === null
    ? html`<p class="price ask">${h.onRequest}</p>`
    : html`<p class="price"><strong>${f.money(cents)}</strong> ${unit}</p>`);
  const room = (type, text) => html`
    <article class="room ${type}">
      ${picture(type)}
      <div class="line"><h3>${t.rooms[type]}</h3>${price(roomTypes[type].price, h.perNight)}</div>
      <p>${text}</p>
      <a class="button" href="/${lang}/book?room=${type}">${h.chooseRoom}</a>
    </article>`;

  const now = today(site.timezone);
  const classes = recurring(extras.masterclass, addDays(now, 1), addDays(now, 90)).slice(0, 3);

  const body = html`
  <section class="hero">
    <img src="/img/porto-pino-2400.webp" srcset="/img/porto-pino-1200.webp 1200w, /img/porto-pino-2400.webp 2400w" sizes="max(100vw, 160vh)"
      alt="${h.heroAlt}" width="2400" height="1387" fetchpriority="high">
    <div class="words">
      <h1>${h.headline}</h1>
      <p>${h.intro}</p>
      <a class="button light" href="/${lang}/book">${h.cta}</a>
    </div>
    <p class="place">${h.heroPlace}</p>
  </section>

  <section class="band" id="rooms">
    <h2>${h.roomsTitle}</h2>
    <p class="lead">${h.roomsIntro}</p>
    <div class="rooms">${room('premium', h.premiumText)}${room('standard', h.standardText)}</div>
  </section>

  <section class="band tint">
    <div class="included">
      <div>
        <h2>${h.includedTitle}</h2>
        <dl>${h.included.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
      </div>
      <div class="house">${picture('terrace')}${picture('kitchen')}</div>
    </div>
  </section>

  <section class="band" id="extras">
    <h2>${h.extrasTitle}</h2>
    <p class="lead">${h.extrasIntro}</p>
    <div class="table">
      <article class="feature">
        ${picture('masterclass')}
        <div>
          <h3>${t.extras.masterclass}</h3>
          <p>${h.masterclassText}</p>
          ${price(extras.masterclass.price, h.perPerson)}
          ${classes.length > 0 && html`<p class="label">${h.nextDates}</p>
          <ul class="dates">${classes.map((d) => html`<li>${f.dayMonth(d)}</li>`)}</ul>`}
        </div>
      </article>
      <article>${picture('breakfast')}<h3>${t.extras.breakfast}</h3><p>${h.breakfastText}</p>${price(extras.breakfast.price, h.perPerson)}</article>
      <article>${picture('barbecue')}<h3>${t.extras.barbecue}</h3><p>${h.barbecueText}</p>${price(extras.barbecue.price, h.perPerson)}</article>
    </div>
  </section>

  <section class="band sea" id="area">
    <h2>${h.areaTitle}</h2>
    <p class="lead">${h.areaIntro}</p>
    <div class="sights">${Object.entries(h.sights).map(([file, [name, text, alt]]) => html`
      <article><img src="/img/${file}.webp" alt="${alt}" loading="lazy"><h3>${name}</h3><p>${text}</p></article>`)}</div>
    <dl class="places">${h.places.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
    <p class="actions"><a class="button light" href="/${lang}/book">${h.cta}</a>
      <a href="https://www.openstreetmap.org/search?query=San%20Giovanni%20Suergiu" rel="noopener">${h.mapLink}</a></p>
  </section>`;

  const head = html`<script type="application/ld+json">${json({
    '@context': 'https://schema.org', '@type': 'BedAndBreakfast', name: site.name, url: site.url,
    description: h.description, numberOfRooms: 3, priceRange: '€70-€90',
    telephone: site.phone ?? undefined, email: site.email ?? undefined,
    address: { '@type': 'PostalAddress', streetAddress: site.address ?? undefined, addressLocality: site.town, addressRegion: 'Sardegna', addressCountry: 'IT' },
  })}</script>`;
  return layout({ lang, path: '', title: h.title, description: h.description, body, head, overlay: true });
}
