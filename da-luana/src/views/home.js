import { extras, rentals, rooms, roomTypes, site } from '../config.js';
import { recurring, addDays, today } from '../dates.js';
import { dictionaries, fill, formatters } from '../i18n/index.js';
import { html, json } from '../html.js';
import { calendarData } from './book.js';
import { icon, roomFacts } from './icons.js';
import { asset, layout } from './layout.js';
import { picture } from './picture.js';

export function homePage(lang) {
  const t = dictionaries[lang], h = t.home, f = formatters(lang);

  const photo = (name) => picture(lang, name, t.photos[name]);
  const price = (cents, unit) => (cents === null
    ? html`<p class="price ask">${h.onRequest}</p>`
    : html`<p class="price"><strong>${f.money(cents)}</strong> ${unit}</p>`);
  const room = ({ id, type, name, photos }) => html`
    <article class="room ${type}" data-room="${id}">
      ${picture(lang, photos, name)}
      <div>
        <div class="line"><h3>${name} <small>${t.rooms[type]}</small></h3>${price(roomTypes[type].price, h.perNight)}</div>
        <p>${h.roomTexts[id]}</p>
        ${roomFacts(lang, type)}
        <p class="stay-price" hidden></p>
        <a class="button" href="/${lang}/book?room=${id}">${h.chooseRoom}</a>
      </div>
    </article>`;

  const extra = (name, text, more = '') => html`<article>${photo(name)}
    <div class="line"><h3>${t.extras[name]}</h3>${price(extras[name].price, t.book.units[name])}</div><p>${text}</p>${more}</article>`;
  const transfer = html`<p class="transfer">${icon('plane')}<span><strong>${t.extras.transfer}: + ${f.money(extras.transfer.price)}</strong>, ${t.book.units.transfer}. ${h.rentTexts.transfer}</span></p>`;

  const now = today(site.timezone);
  const classes = recurring(extras.masterclass, addDays(now, 1), addDays(now, 90)).slice(0, 3);

  const b = t.book;
  const prices = Object.values(roomTypes).map((r) => r.price);
  const from = fill(h.from, { price: f.money(Math.min(...prices)) });
  const dateButton = (id, label) => html`<button type="button" class="slot" id="${id}" aria-expanded="false" aria-controls="when"><span class="label">${label}</span> <span class="value">${h.searchDate}</span></button>`;
  // Without JavaScript the search is a plain link to the booking page.
  const search = html`
      <form class="search" id="search" action="/${lang}/book">
        ${dateButton('check-in', b.checkIn)}
        ${dateButton('check-out', b.checkOut)}
        <div class="slot"><span class="label">${b.guests}</span><div id="guests"></div></div>
        <button class="button" id="go">${h.searchGo}</button>
        <div class="shade" id="shade" hidden></div>
        <div class="when-panel" id="when" hidden><p id="dates-status" aria-live="polite">${b.loading}</p><div id="calendar"></div></div>
      </form>`;

  const body = html`
  <section class="hero">
    <img src="/img/porto-pino-2400.webp" srcset="/img/porto-pino-1200.webp 1200w, /img/porto-pino-2400.webp 2400w" sizes="max(100vw, 160vh)"
      alt="${h.heroAlt}" width="2400" height="1387" fetchpriority="high">
    <div class="words">
      <h1>${site.name}</h1>
      <p>${h.headline}</p>
      ${search}
    </div>
    <p class="place">${h.heroPlace}</p>
  </section>

  <section class="welcome">
    <div><p>${h.intro}</p><p><a href="/${lang}/about">${t.about.meet}</a></p></div>
    <ul>${h.perks.map((text, i) => html`<li>${icon(['drinks', 'direct', 'pay', 'mail'][i])} ${text}</li>`)}</ul>
  </section>

  <section class="band" id="rooms">
    <h2>${h.roomsTitle}</h2>
    <p class="lead">${h.roomsIntro}</p>
    <div class="rooms">${rooms.map(room)}</div>
  </section>

  <section class="band aperitivo" id="aperitivo">
    ${photo('aperitivo')}
    <div>
      <h2>${h.aperitivoTitle}</h2>
      <p class="lead">${h.aperitivoText}</p>
      <ul>${h.aperitivoPoints.map((text, i) => html`<li>${icon(['drinks', 'salumi', 'local'][i])} ${text}</li>`)}</ul>
      <p class="stay-price"><strong>${h.aperitivoIncluded}</strong></p>
    </div>
  </section>

  <section class="band tint">
    <div class="included">
      <div>
        <h2>${h.includedTitle}</h2>
        <dl>${h.included.map(([k, v], i) => html`<div>${icon(['shower', 'sheets', 'dryer', 'terrace', 'coffee', 'drinks', 'wifi', 'parking'][i])}<dt>${k}</dt><dd>${fill(v, { room: rooms.find((r) => r.type === 'premium').name })}</dd></div>`)}</dl>
      </div>
      <div class="house">${photo('terrace')}</div>
    </div>
  </section>

  <section class="class" id="extras">
    ${photo('masterclass')}
    <div>
      <h2>${h.classTitle}</h2>
      <p class="lead">${h.classText}</p>
      <ol>${h.classSteps.map((step) => html`<li>${step}</li>`)}</ol>
      <dl>
        ${h.classFacts.map(([k, v]) => html`<div><dt>${fill(k, { ...extras.masterclass, price: f.money(extras.masterclass.price) })}</dt><dd>${v}</dd></div>`)}
      </dl>
      ${classes.length > 0 && html`<p class="label">${h.nextDates}</p>
      <ul class="dates">${classes.map((d) => html`<li>${f.dayMonth(d)}</li>`)}</ul>`}
      <a class="button light" href="/${lang}/book">${h.chooseRoom}</a>
    </div>
  </section>

  <section class="band">
    <h2>${h.extrasTitle}</h2>
    <p class="lead">${h.extrasIntro}</p>
    <div class="table">${extra('breakfast', h.breakfastText)}${extra('barbecue', h.barbecueText)}</div>
  </section>

  <section class="band tint" id="area">
    <h2>${h.areaTitle}</h2>
    <p class="lead">${h.areaIntro}</p>
    <div class="sights">${Object.entries(h.sights).map(([file, [name, text, alt]]) => html`
      <article><img src="/img/${file}.webp" alt="${alt}" loading="lazy"><h3>${name}</h3><p>${text}</p></article>`)}</div>
    <dl class="places">${h.places.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
    <p class="actions"><a class="button" href="/${lang}/book">${h.cta}</a>
      <a href="https://www.openstreetmap.org/search?query=San%20Giovanni%20Suergiu" rel="noopener">${h.mapLink}</a></p>
  </section>

  <section class="band" id="rent">
    <h2>${h.rentTitle}</h2>
    <p class="lead">${h.rentIntro}</p>
    <div class="table three">${rentals.map((item) => extra(item, h.rentTexts[item], item === 'car' && transfer))}</div>
  </section>

  <div class="book-bar" id="book-bar"><strong>${from}</strong> <a class="button" href="/${lang}/book">${h.cta}</a></div>`;

  const head = html`<script type="application/ld+json">${json({
    '@context': 'https://schema.org', '@type': 'BedAndBreakfast', name: site.name, url: site.url,
    description: h.description, numberOfRooms: 3, priceRange: `€${Math.min(...prices) / 100}-€${Math.max(...prices) / 100}`,
    telephone: site.phone ?? undefined, email: site.email ?? undefined,
    address: { '@type': 'PostalAddress', streetAddress: site.address ?? undefined, addressLocality: site.town, addressRegion: 'Sardegna', addressCountry: 'IT' },
  })}</script>
  <script type="module" src="${asset('/js/gallery.js')}"></script>
  <script type="application/json" id="boot">${json({ ...calendarData(lang), searchDate: h.searchDate, bookRoom: t.nav.book })}</script>
  <script type="module" src="${asset('/js/home.js')}"></script>`;
  return layout({ lang, path: '', title: h.title, description: h.description, body, head, overlay: true });
}
