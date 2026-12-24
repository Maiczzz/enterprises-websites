import { extras, rentals, rooms, roomTypes, rules, site } from '../config.js';
import { addDays, recurring, today } from '../dates.js';
import { dictionaries, formatters } from '../i18n/index.js';
import { html, json } from '../html.js';
import { roomFacts } from './icons.js';
import { asset, contactLinks, layout } from './layout.js';
import { picture } from './picture.js';

/** What the calendar needs to know, on the home page and here. */
export function calendarData(lang) {
  const now = today(site.timezone);
  return {
    lang, locale: dictionaries[lang].locale, t: dictionaries[lang].book, rooms, roomTypes,
    first: addDays(now, rules.minNoticeDays), last: addDays(now, rules.horizonDays), maxNights: rules.maxNights,
  };
}

export function bookPage(lang) {
  const t = dictionaries[lang], b = t.book, f = formatters(lang);
  const calendar = calendarData(lang);
  const roomCard = ({ id, type, name, photos }) => html`
    <li class="room-card" data-room="${id}">
      ${picture(lang, photos, name)}
      <div class="about">
        <h3>${name} <small>${t.rooms[type]}</small></h3>
        ${roomFacts(lang, type)}
        <p class="price"><strong>${f.money(roomTypes[type].price)}</strong> ${b.units.room}</p>
      </div>
      <button type="button" class="button pick">${b.add}</button>
      <p class="none" hidden>${b.none}</p>
    </li>`;
  const boot = {
    ...calendar, extraNames: t.extras,
    extras: Object.fromEntries(Object.entries(extras).map(([k, { price, units, start, lunch }]) => [k, { price, units, start, lunch }])), rentals,
    classDates: recurring(extras.masterclass, calendar.first, calendar.last),
  };
  const field = (id, type, autocomplete, hint) => html`
    <div class="field">
      <label for="${id}">${b[id]}</label>
      <input id="${id}" name="${id}" type="${type}" autocomplete="${autocomplete}" required${hint ? html` aria-describedby="${id}-hint ${id}-error"` : html` aria-describedby="${id}-error"`}>
      ${hint && html`<p class="hint" id="${id}-hint">${hint}</p>`}
      <p class="error" id="${id}-error" hidden></p>
    </div>`;

  const body = html`
  <div class="booking band" id="booking">
    <h1>${b.heading}</h1>
    <nav class="steps" aria-label="${b.heading}"><ol>${['dates', 'rooms', 'extras', 'details'].map((id, i) => html`<li><a href="#${id}">${b.steps[i]}</a></li>`)}</ol></nav>
    <noscript><p class="notice">${b.noscript} ${contactLinks()}</p></noscript>
    <form id="form" novalidate>
      <section id="dates" aria-labelledby="dates-title">
        <h2 id="dates-title">${b.datesTitle}</h2>
        <p class="error" id="dates-error" role="alert" hidden></p>
        <p id="dates-status" aria-live="polite">${b.loading}</p>
        <div id="calendar"></div>
      </section>
      <section id="rooms" aria-labelledby="rooms-title">
        <h2 id="rooms-title">${b.roomsTitle}</h2>
        <p class="error" id="rooms-error" role="alert" hidden></p>
        <div id="guests"></div>
        <p class="hint" id="rooms-hint">${b.lockedRooms}</p>
        <ul class="room-cards" id="room-list">${rooms.map(roomCard)}</ul>
        <p class="notice" id="rooms-note" role="status" hidden></p>
      </section>
      <section id="extras" aria-labelledby="extras-title">
        <h2 id="extras-title">${b.extrasTitle}</h2>
        <p class="error" id="extras-error" role="alert" hidden></p>
        <div id="extra-list"></div>
      </section>
      <section id="details" aria-labelledby="details-title">
        <h2 id="details-title">${b.detailsTitle}</h2>
        <div class="fields">
          ${field('name', 'text', 'name')}
          ${field('email', 'email', 'email', b.emailHint)}
          ${field('phone', 'tel', 'tel', b.phoneHint)}
          <div class="field wide">
            <label for="notes">${b.notes} <span class="optional">${b.optional}</span></label>
            <textarea id="notes" name="notes" rows="3" maxlength="1000" aria-describedby="notes-hint"></textarea>
            <p class="hint" id="notes-hint">${b.notesHint}</p>
          </div>
          <div class="trap" aria-hidden="true"><label for="fax2">Fax</label><input id="fax2" name="fax2" tabindex="-1" autocomplete="off"></div>
        </div>
        <div id="final"></div>
        <p class="error" id="submit-error" role="alert" hidden></p>
        <button class="button" id="submit" type="submit">${b.submit}</button>
        <p class="hint">${b.payLater} ${b.privacy} <a href="/${lang}/privacy" target="_blank">${b.privacyLink}</a></p>
      </section>
    </form>
    <aside id="summary" aria-label="${b.summary}"></aside>
  </div>`;
  const head = html`<script type="application/json" id="boot">${json(boot)}</script>
  <script type="module" src="${asset('/js/gallery.js')}"></script>
  <script type="module" src="${asset('/js/book.js')}"></script>`;
  return layout({ lang, path: '/book', title: b.title, description: b.description, body, head });
}
